package com.leadmagnet.crm.visit;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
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

	/**
	 * MySQL의 기본 격리 수준은 없는 기록을 찾을 때 옆 링크의 자리까지 잠가, 동시에 방문하면 교착 발생. 같은 링크의 중복은 아래의 링크 잠금으로 방지
	 * @return 캠페인이 삭제되어 링크가 없으면 false
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public boolean record(Long linkId, String visitorId) {
		// 동시에 열어도 한 번만 기록하도록 링크 잠금
		if (jdbc.sql("SELECT id FROM links WHERE id = :linkId FOR UPDATE").param("linkId", linkId).query(Long.class).optional().isEmpty()) {
			return false;
		}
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
		return true;
	}

}
