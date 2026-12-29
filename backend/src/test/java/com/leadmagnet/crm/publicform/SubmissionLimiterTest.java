package com.leadmagnet.crm.publicform;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SubmissionLimiterTest {

	private Instant now = Instant.parse("2026-12-29T00:00:00Z");
	private final SubmissionLimiter limiter = new SubmissionLimiter(new Clock() {
		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return now;
		}
	});

	@Test
	@DisplayName("한 IP에서 1분에 10번까지 받고, 가장 오래된 신청이 1분을 넘기면 다시 받음")
	void limitsPerMinute() {
		for (int i = 0; i < SubmissionLimiter.MAX; i++) {
			assertThat(limiter.begin("203.0.113.1")).isEmpty();
			now = now.plusSeconds(1);
		}
		assertThat(limiter.begin("203.0.113.1")).contains(Duration.ofSeconds(50));
		assertThat(limiter.begin("203.0.113.2")).isEmpty();
		now = now.plusSeconds(50);
		assertThat(limiter.begin("203.0.113.1")).isEmpty();
		assertThat(limiter.begin("203.0.113.1")).contains(Duration.ofSeconds(1));
	}

}
