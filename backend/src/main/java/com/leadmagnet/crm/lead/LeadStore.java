package com.leadmagnet.crm.lead;

import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.link.Channel;
import com.leadmagnet.crm.template.FieldKind;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * 신청자 저장과 조회.
 * Hibernate는 중복 키 오류를 이메일과 함께 로그에 남기므로 JDBC로 직접 저장
 */
@Component
public class LeadStore {

	private static final JsonMapper JSON = JsonMapper.shared();
	/** MySQL 오류 번호: 외래키가 가리키는 행이 없음 */
	private static final int NO_REFERENCED_ROW = 1452;

	private static final String FROM = """
			FROM leads d
			JOIN links l ON l.id = d.link_id
			JOIN forms f ON f.id = d.form_id
			WHERE f.campaign_id = :campaignId
			  AND (:marketing IS NULL OR d.marketing_agreed = :marketing)
			  AND (:q = ''
			       OR (COALESCE(:searchBy, 'NAME') = 'NAME' AND d.name LIKE :like)
			       OR (COALESCE(:searchBy, 'EMAIL') = 'EMAIL' AND d.email LIKE :like)
			       OR (COALESCE(:searchBy, 'PHONE') = 'PHONE' AND :phone IS NOT NULL AND d.phone LIKE :phone))
			""";

	private final JdbcClient jdbc;
	private final Clock clock;

	/**
	 * @param answers 이름, 이메일, 연락처를 뺀 나머지 답변
	 * @param marketingAgreed null이면 동의를 받지 않은 폼. 개인정보 동의는 신청의 조건이라 항상 동의한 상태
	 */
	public record Item(Long id, String name, String email, String phone, List<Answer> answers, Boolean marketingAgreed,
			Channel channel, Instant createdAt) {
	}

	/** @param channelCounts 채널별 인원수. 검색어와 동의 여부는 적용하고, 고른 채널은 적용하지 않음 */
	public record LeadPage(List<Item> items, int page, int size, long total, Map<Channel, Long> channelCounts) {
	}

	public enum SearchBy {

		NAME, EMAIL, PHONE

	}

	/** 목록 조건. null이면 전체. channels는 하나라도 해당하면 포함. searchBy가 null이면 이름, 이메일, 연락처에서 모두 검색 */
	public record Filter(List<Channel> channels, Boolean marketing, SearchBy searchBy) {
	}

	/** @param marketingAgreed null이면 동의를 받지 않은 폼 */
	public record Detail(Long id, Long campaignId, Channel channel, List<Answer> answers, Instant consentedAt,
			String consentText, Boolean marketingAgreed, Instant createdAt) {
	}

	public LeadStore(JdbcClient jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public enum SaveResult {

		SAVED, DUPLICATE, FORM_DELETED

	}

	/** 같은 이메일이나 연락처의 동시 신청도 DB의 유일 제약으로 확인 */
	public SaveResult save(NewLead lead) {
		LocalDateTime now = LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
		try {
			jdbc.sql("""
					INSERT INTO leads (form_id, link_id, visitor_id, name, email, phone, answers,
					                   consented_at, consent_text, marketing_agreed, created_at)
					VALUES (:formId, :linkId, :visitorId, :name, :email, :phone, :answers,
					        :now, :consentText, :marketingAgreed, :now)
					""")
				.param("formId", lead.formId())
				.param("linkId", lead.linkId())
				.param("visitorId", lead.visitorId())
				.param("name", lead.name())
				.param("email", lead.email())
				.param("phone", lead.phone())
				.param("answers", JSON.writeValueAsString(lead.answers()))
				.param("now", now)
				.param("consentText", lead.consentText())
				.param("marketingAgreed", lead.marketingAgreed())
				.update();
			return SaveResult.SAVED;
		}
		catch (DuplicateKeyException e) {
			return SaveResult.DUPLICATE;
		}
		catch (DataIntegrityViolationException e) {
			if (e.getMostSpecificCause() instanceof SQLException cause && cause.getErrorCode() == NO_REFERENCED_ROW) {
				return SaveResult.FORM_DELETED;
			}
			throw e;
		}
	}

	public LeadPage find(Long campaignId, PageQuery query, Filter filter) {
		// 010-1234-5678로 검색해도 숫자만 저장한 연락처와 비교
		String digits = query.q().matches("[0-9 -]+") ? query.q().replaceAll("\\D", "") : "";
		Map<String, Object> params = new HashMap<>();
		params.put("campaignId", campaignId);
		List<Channel> channels = filter.channels() == null || filter.channels().isEmpty() ? List.of(Channel.values())
				: filter.channels();
		params.put("channels", channels.stream().map(Channel::name).toList());
		params.put("marketing", filter.marketing());
		params.put("searchBy", filter.searchBy() == null ? null : filter.searchBy().name());
		params.put("q", query.q());
		params.put("like", query.like());
		params.put("phone", digits.isEmpty() ? null : "%" + digits + "%");
		Map<Channel, Long> counts = new EnumMap<>(Channel.class);
		for (Channel channel : Channel.values()) {
			counts.put(channel, 0L);
		}
		jdbc.sql("SELECT l.channel, COUNT(*) AS leads " + FROM + "GROUP BY l.channel").params(params).query(rs -> {
			counts.put(Channel.valueOf(rs.getString("channel")), rs.getLong("leads"));
		});
		long total = channels.stream().distinct().mapToLong(counts::get).sum();
		List<Item> items = jdbc.sql("SELECT d.id, d.name, d.email, d.phone, d.answers, d.marketing_agreed, l.channel, d.created_at "
				+ FROM + "AND l.channel IN (:channels) ORDER BY d.id DESC LIMIT :size OFFSET :offset")
			.params(params)
			.param("size", query.size())
			.param("offset", query.offset())
			.query((rs, row) -> new Item(rs.getLong("id"), rs.getString("name"), rs.getString("email"),
					rs.getString("phone"),
					answers(rs).stream().filter(answer -> answer.kind() == FieldKind.ETC).toList(),
					rs.getObject("marketing_agreed", Boolean.class), Channel.valueOf(rs.getString("channel")),
					instant(rs, "created_at")))
			.list();
		return new LeadPage(items, query.page(), query.size(), total, counts);
	}

	public Detail get(Long id) {
		return jdbc.sql("""
				SELECT d.*, l.channel, f.campaign_id
				FROM leads d
				JOIN links l ON l.id = d.link_id
				JOIN forms f ON f.id = d.form_id
				WHERE d.id = :id
				""")
			.param("id", id)
			.query((rs, row) -> new Detail(rs.getLong("id"), rs.getLong("campaign_id"),
					Channel.valueOf(rs.getString("channel")), answers(rs), instant(rs, "consented_at"),
					rs.getString("consent_text"), rs.getObject("marketing_agreed", Boolean.class),
					instant(rs, "created_at")))
			.optional()
			.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LEAD_NOT_FOUND", "신청자를 찾을 수 없습니다."));
	}

	/** 별도 칸에 저장한 이름, 이메일, 연락처를 신청 폼의 순서대로 합침 */
	private static List<Answer> answers(ResultSet rs) throws SQLException {
		String name = rs.getString("name");
		String email = rs.getString("email");
		String phone = rs.getString("phone");
		List<Answer> saved = JSON.readValue(rs.getString("answers"), new TypeReference<>() {
		});
		return saved.stream().map(answer -> {
			String value = switch (answer.kind()) {
				case NAME -> name;
				case EMAIL -> email;
				case PHONE -> phone;
				case ETC -> null;
			};
			return answer.kind() == FieldKind.ETC ? answer
					: new Answer(answer.key(), answer.label(), answer.kind(), value == null ? List.of() : List.of(value));
		}).toList();
	}

	private static Instant instant(ResultSet rs, String column) throws SQLException {
		return rs.getObject(column, LocalDateTime.class).toInstant(ZoneOffset.UTC);
	}

}
