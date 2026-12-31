package com.leadmagnet.crm.template;

import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.common.PageResponse;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** 템플릿 목록. 1MB까지 저장되는 HTML 본문을 읽지 않도록 필요한 칸만 조회 */
@Component
public class TemplateListQuery {

	private static final String WHERE = """
			WHERE (t.name LIKE :like OR t.file_name LIKE :like)
			  AND (:active IS NULL OR t.active = :active)
			""";

	private final JdbcClient jdbc;

	public TemplateListQuery(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public record Item(Long id, String name, String fileName, boolean active, List<String> fieldLabels,
			long campaignCount, Instant createdAt) {
	}

	/** 준비 중이거나 중지한 캠페인도 포함 */
	long campaignCount(Long id) {
		return jdbc.sql("SELECT COUNT(*) FROM campaigns WHERE template_id = :id").param("id", id).query(Long.class).single();
	}

	public PageResponse<Item> find(PageQuery query, Boolean active) {
		long total = jdbc.sql("SELECT COUNT(*) FROM templates t " + WHERE)
			.param("like", query.like())
			.param("active", active)
			.query(Long.class)
			.single();
		List<Item> items = jdbc.sql("""
				SELECT t.id, t.name, t.file_name, t.active, t.detected_fields, t.created_at,
				       (SELECT COUNT(*) FROM campaigns c WHERE c.template_id = t.id) AS campaign_count
				FROM templates t
				""" + WHERE + "ORDER BY t.id DESC LIMIT :size OFFSET :offset")
			.param("like", query.like())
			.param("active", active)
			.param("size", query.size())
			.param("offset", query.offset())
			.query((rs, row) -> new Item(rs.getLong("id"), rs.getString("name"), rs.getString("file_name"),
					rs.getBoolean("active"),
					JsonConverters.readFields(rs.getString("detected_fields")).stream().map(DetectedField::label).toList(),
					rs.getLong("campaign_count"),
					rs.getObject("created_at", LocalDateTime.class).toInstant(ZoneOffset.UTC)))
			.list();
		return new PageResponse<>(items, query.page(), query.size(), total);
	}

}
