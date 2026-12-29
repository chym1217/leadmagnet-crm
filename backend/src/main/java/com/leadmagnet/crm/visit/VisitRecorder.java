package com.leadmagnet.crm.visit;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** 방문 기록. 같은 방문자가 같은 링크를 30분 안에 다시 열면 같은 방문 */
@Component
public class VisitRecorder {

	static final Duration SAME_VISIT = Duration.ofMinutes(30);

	private final JdbcClient jdbc;
	private final Clock clock;

	public VisitRecorder(JdbcClient jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	@Transactional
	public void record(Long linkId, String visitorId) {
		// 동시에 열어도 한 번만 기록하도록 링크 잠금
		jdbc.sql("SELECT id FROM links WHERE id = :linkId FOR UPDATE").param("linkId", linkId).query(Long.class).single();
		LocalDateTime now = LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
		int updated = jdbc.sql("""
				UPDATE visits SET last_seen_at = :now
				WHERE link_id = :linkId AND visitor_id = :visitorId AND last_seen_at > :since
				""")
			.param("now", now)
			.param("linkId", linkId)
			.param("visitorId", visitorId)
			.param("since", now.minus(SAME_VISIT))
			.update();
		if (updated == 0) {
			jdbc.sql("""
					INSERT INTO visits (link_id, visitor_id, last_seen_at, created_at)
					VALUES (:linkId, :visitorId, :now, :now)
					""")
				.param("linkId", linkId)
				.param("visitorId", visitorId)
				.param("now", now)
				.update();
		}
	}

}
