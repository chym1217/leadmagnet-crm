package com.leadmagnet.crm.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class LoginAttemptsTest {

	private static final String IP = "203.0.113.1";

	private final MutableClock clock = new MutableClock();
	private final LoginAttempts attempts = new LoginAttempts(clock);

	private void fail(String username, String ip, int times) {
		for (int i = 0; i < times; i++) {
			assertThat(attempts.begin(username, ip)).isEmpty();
		}
	}

	@Test
	@DisplayName("같은 아이디와 IP에서 5번 실패하면 1분 차단하고, 1분이 지나면 다시 시도 가능")
	void locksForOneMinute() {
		fail("admin", IP, 5);

		assertThat(attempts.begin("admin", IP)).contains(Duration.ofMinutes(1));
		clock.plus(Duration.ofSeconds(59));
		assertThat(attempts.begin("admin", IP)).contains(Duration.ofSeconds(1));
		clock.plus(Duration.ofSeconds(1));
		assertThat(attempts.begin("admin", IP)).isEmpty();
	}

	@Test
	@DisplayName("다른 IP에서 실패해도 운영자의 IP는 차단하지 않음")
	void otherIpDoesNotLockAdmin() {
		fail("admin", "198.51.100.9", 5);

		assertThat(attempts.begin("admin", IP)).isEmpty();
	}

	@Test
	@DisplayName("아이디를 바꿔도 한 IP에서 모두 20번 실패하면 차단")
	void locksIp() {
		for (int i = 0; i < 20; i++) {
			fail("user" + i, IP, 1);
		}

		assertThat(attempts.begin("another", IP)).isPresent();
	}

	@Test
	@DisplayName("성공하면 그 아이디의 실패 횟수 초기화")
	void successResets() {
		fail("admin", IP, 5);
		attempts.succeeded("admin", IP);

		fail("admin", IP, 5);
	}

	@Test
	@DisplayName("10분이 지난 실패는 세지 않음")
	void oldFailuresExpire() {
		fail("admin", IP, 4);
		clock.plus(Duration.ofMinutes(10));

		fail("admin", IP, 5);
	}

	private static class MutableClock extends Clock {

		private Instant now = Instant.parse("2027-01-01T00:00:00Z");

		void plus(Duration duration) {
			now = now.plus(duration);
		}

		@Override
		public Instant instant() {
			return now;
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

	}

}
