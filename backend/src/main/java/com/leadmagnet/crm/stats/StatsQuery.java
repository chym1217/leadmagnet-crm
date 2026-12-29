package com.leadmagnet.crm.stats;

import com.leadmagnet.crm.campaign.FormStatus;
import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.common.PageResponse;
import com.leadmagnet.crm.link.Channel;
import com.leadmagnet.crm.stats.StatsResponses.CampaignItem;
import com.leadmagnet.crm.stats.StatsResponses.ChannelItem;
import com.leadmagnet.crm.stats.StatsResponses.Channels;
import com.leadmagnet.crm.stats.StatsResponses.Timeline;
import com.leadmagnet.crm.stats.StatsResponses.TimelineItem;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 성과 계산. 미리 계산해 두지 않고 조회할 때마다 방문과 신청 기록에서 직접 집계.
 * 여러 번 나눠 조회해도 같은 시점의 값을 읽도록 트랜잭션으로 묶음
 */
@Component
@Transactional(readOnly = true)
public class StatsQuery {

	/** 한국 날짜. 저장한 시각은 UTC이고, 한국은 서머타임이 없어 항상 9시간 차이 */
	private static final String KOREAN_DATE = "DATE(r.created_at + INTERVAL 9 HOUR)";

	private static final String CAMPAIGNS = """
			WITH v AS (
			    SELECT l.form_id, COUNT(*) AS visits, COUNT(DISTINCT r.visitor_id) AS visitors
			    FROM visits r JOIN links l ON l.id = r.link_id
			    WHERE r.created_at >= :start AND r.created_at < :end
			    GROUP BY l.form_id
			), d AS (
			    SELECT r.form_id, COUNT(*) AS leads
			    FROM leads r
			    WHERE r.created_at >= :start AND r.created_at < :end
			    GROUP BY r.form_id
			)
			SELECT %s
			FROM campaigns c
			JOIN forms f ON f.campaign_id = c.id
			LEFT JOIN v ON v.form_id = f.id
			LEFT JOIN d ON d.form_id = f.id
			WHERE (v.form_id IS NOT NULL OR d.form_id IS NOT NULL)
			  AND c.name LIKE :like
			  AND (:status IS NULL OR f.status = :status)
			""";

	private final JdbcClient jdbc;
	private final Clock clock;

	public StatsQuery(JdbcClient jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	/** 기간 안에 방문이나 신청이 있었던 캠페인. 전환율이 높은 순서 */
	public PageResponse<CampaignItem> campaigns(Period period, PageQuery query, FormStatus status) {
		Map<String, Object> params = params(period, null);
		params.put("like", query.like());
		params.put("status", status == null ? null : status.name());
		long total = jdbc.sql(CAMPAIGNS.formatted("COUNT(*)")).params(params).query(Long.class).single();
		List<CampaignItem> items = jdbc.sql(CAMPAIGNS.formatted("""
				c.id, c.name, f.status, COALESCE(v.visits, 0) AS visits, COALESCE(v.visitors, 0) AS visitors,
				COALESCE(d.leads, 0) AS leads""") + """
				ORDER BY COALESCE(d.leads, 0) / v.visitors DESC, v.visitors DESC, c.id DESC
				LIMIT :size OFFSET :offset
				""")
			.params(params)
			.param("size", query.size())
			.param("offset", query.offset())
			.query((rs, row) -> new CampaignItem(rs.getLong("id"), rs.getString("name"),
					FormStatus.valueOf(rs.getString("status")),
					Metrics.of(rs.getLong("visits"), rs.getLong("visitors"), rs.getLong("leads"))))
			.list();
		return new PageResponse<>(items, query.page(), query.size(), total);
	}

	/** @param campaignId null이면 모든 캠페인 */
	public Channels channels(Period period, Long campaignId) {
		Map<String, Metrics> found = group("l.channel", period, campaignId);
		List<ChannelItem> items = Arrays.stream(Channel.values())
			.map(channel -> new ChannelItem(channel, found.getOrDefault(channel.name(), Metrics.NONE)))
			.toList();
		// 여러 채널로 들어온 방문자는 전체에서 1명이라 채널별 값을 더하지 않고 따로 계산
		return new Channels(group("'ALL'", period, campaignId).getOrDefault("ALL", Metrics.NONE), items);
	}

	/** 첫 기록부터 오늘까지. 그 사이에 기록이 없는 날도 0으로 포함 */
	public Timeline timeline(Period period, TimeUnit unit, Long campaignId) {
		String key = switch (unit) {
			case DAY -> KOREAN_DATE;
			case WEEK -> "DATE_SUB(%1$s, INTERVAL WEEKDAY(%1$s) DAY)".formatted(KOREAN_DATE);
			case MONTH -> "DATE_FORMAT(%s, '%%Y-%%m-01')".formatted(KOREAN_DATE);
		};
		TreeMap<LocalDate, Metrics> found = new TreeMap<>();
		group(key, period, campaignId).forEach((date, metrics) -> found.put(LocalDate.parse(date), metrics));
		List<TimelineItem> items = new ArrayList<>();
		if (!found.isEmpty()) {
			LocalDate today = LocalDate.ofInstant(clock.instant(), Period.KOREA);
			LocalDate last = period.to().isBefore(today) ? period.to() : today;
			for (LocalDate start = found.firstKey(); !start.isAfter(last); start = unit.next(start)) {
				LocalDate end = unit.next(start).minusDays(1);
				items.add(new TimelineItem(start.isBefore(period.from()) ? period.from() : start,
						end.isAfter(last) ? last : end, found.getOrDefault(start, Metrics.NONE)));
			}
		}
		return new Timeline(items);
	}

	/** @param key 묶는 기준 SQL. 이 클래스에 적힌 값만 사용하고 요청 값은 넣지 않음 */
	private Map<String, Metrics> group(String key, Period period, Long campaignId) {
		String from = """
				 r JOIN links l ON l.id = r.link_id JOIN forms f ON f.id = l.form_id
				WHERE r.created_at >= :start AND r.created_at < :end
				  AND (:campaignId IS NULL OR f.campaign_id = :campaignId)
				GROUP BY group_key
				""";
		Map<String, Object> params = params(period, campaignId);
		Map<String, long[]> visits = new HashMap<>();
		jdbc.sql("SELECT " + key + " AS group_key, COUNT(*) AS visits, COUNT(DISTINCT r.visitor_id) AS visitors FROM visits" + from)
			.params(params)
			.query(rs -> {
				visits.put(rs.getString("group_key"), new long[] { rs.getLong("visits"), rs.getLong("visitors") });
			});
		Map<String, Long> leads = new HashMap<>();
		jdbc.sql("SELECT " + key + " AS group_key, COUNT(*) AS leads FROM leads" + from).params(params).query(rs -> {
			leads.put(rs.getString("group_key"), rs.getLong("leads"));
		});
		Set<String> keys = new HashSet<>(visits.keySet());
		keys.addAll(leads.keySet());
		Map<String, Metrics> result = new HashMap<>();
		for (String value : keys) {
			long[] visit = visits.getOrDefault(value, new long[2]);
			result.put(value, Metrics.of(visit[0], visit[1], leads.getOrDefault(value, 0L)));
		}
		return result;
	}

	private static Map<String, Object> params(Period period, Long campaignId) {
		Map<String, Object> params = new HashMap<>();
		params.put("start", period.start());
		params.put("end", period.end());
		params.put("campaignId", campaignId);
		return params;
	}

}
