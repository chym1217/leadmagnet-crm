package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.common.PageResponse;
import com.leadmagnet.crm.link.Channel;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** 캠페인 목록. 템플릿의 HTML 본문을 읽지 않도록 필요한 칸만 조회 */
@Component
public class CampaignListQuery {

	private static final String FROM = """
			FROM campaigns c
			JOIN forms f ON f.campaign_id = c.id
			JOIN templates t ON t.id = c.template_id
			WHERE (c.name LIKE :like OR t.name LIKE :like)
			  AND (:status IS NULL OR f.status = :status)
			  AND (:templateId IS NULL OR c.template_id = :templateId)
			""";

	private final JdbcClient jdbc;

	public CampaignListQuery(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** @param channels 배포 링크를 만든 채널 */
	public record Item(Long id, String name, FormStatus status, String templateName, List<Channel> channels,
			long leadCount, Instant createdAt) {
	}

	public PageResponse<Item> find(PageQuery query, FormStatus status, Long templateId) {
		String statusName = status == null ? null : status.name();
		long total = jdbc.sql("SELECT COUNT(*) " + FROM)
			.param("like", query.like())
			.param("status", statusName)
			.param("templateId", templateId)
			.query(Long.class)
			.single();
		List<Item> items = jdbc.sql("""
				SELECT c.id, c.name, f.status, t.name AS template_name, c.created_at,
				       (SELECT GROUP_CONCAT(l.channel) FROM links l WHERE l.form_id = f.id) AS channels,
				       (SELECT COUNT(*) FROM leads d WHERE d.form_id = f.id) AS lead_count
				""" + FROM + "ORDER BY c.id DESC LIMIT :size OFFSET :offset")
			.param("like", query.like())
			.param("status", statusName)
			.param("templateId", templateId)
			.param("size", query.size())
			.param("offset", query.offset())
			.query((rs, row) -> new Item(rs.getLong("id"), rs.getString("name"),
					FormStatus.valueOf(rs.getString("status")), rs.getString("template_name"),
					channels(rs.getString("channels")), rs.getLong("lead_count"),
					rs.getObject("created_at", LocalDateTime.class).toInstant(ZoneOffset.UTC)))
			.list();
		return new PageResponse<>(items, query.page(), query.size(), total);
	}

	private static List<Channel> channels(String joined) {
		return joined == null ? List.of() : Arrays.stream(joined.split(",")).map(Channel::valueOf).sorted().toList();
	}

}
