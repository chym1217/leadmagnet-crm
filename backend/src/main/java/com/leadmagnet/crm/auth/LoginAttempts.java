package com.leadmagnet.crm.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * 로그인 실패 제한. 같은 아이디와 IP에서 5번, 한 IP에서 모두 20번 실패하면 1분 차단.
 * 아이디만으로 차단하면 다른 사람이 일부러 틀려 운영자를 막을 수 있어 IP와 함께 계산.
 * 서버가 한 대라 메모리에만 저장
 */
@Component
public class LoginAttempts {

	static final int MAX_PER_USER = 5;
	static final int MAX_PER_IP = 20;
	static final Duration WINDOW = Duration.ofMinutes(10);
	static final Duration LOCK = Duration.ofMinutes(1);
	private static final int CLEAN_UP_SIZE = 10_000;

	private final Clock clock;
	private final Map<String, Counter> counters = new HashMap<>();

	private record Counter(int count, Instant firstAt, Instant lockedUntil) {

		boolean locked(Instant now) {
			return lockedUntil != null && lockedUntil.isAfter(now);
		}

		boolean expired(Instant now) {
			return lockedUntil != null ? !locked(now) : !firstAt.plus(WINDOW).isAfter(now);
		}

	}

	public LoginAttempts(Clock clock) {
		this.clock = clock;
	}

	/**
	 * 비밀번호를 확인하기 전에 호출. 확인한 뒤에 세면 동시에 보낸 요청이 제한을 넘을 수 있음
	 * @return 차단 중이면 남은 시간
	 */
	public synchronized Optional<Duration> begin(String username, String ip) {
		Instant now = clock.instant();
		if (counters.size() > CLEAN_UP_SIZE) {
			counters.values().removeIf(counter -> counter.expired(now));
		}
		Optional<Duration> remaining = List.of(userKey(username, ip), ipKey(ip)).stream()
			.map(counters::get)
			.filter(counter -> counter != null && counter.locked(now))
			.map(counter -> Duration.between(now, counter.lockedUntil()))
			.max(Duration::compareTo);
		if (remaining.isEmpty()) {
			count(userKey(username, ip), MAX_PER_USER, now);
			count(ipKey(ip), MAX_PER_IP, now);
		}
		return remaining;
	}

	/** 성공한 시도는 실패 횟수에서 제외. 같은 IP의 다른 실패는 유지 */
	public synchronized void succeeded(String username, String ip) {
		counters.remove(userKey(username, ip));
		counters.computeIfPresent(ipKey(ip),
				(key, counter) -> counter.count() <= 1 ? null : new Counter(counter.count() - 1, counter.firstAt(), null));
	}

	private void count(String key, int max, Instant now) {
		counters.compute(key, (k, counter) -> {
			Counter current = counter == null || counter.expired(now) ? new Counter(0, now, null) : counter;
			int next = current.count() + 1;
			return new Counter(next, current.firstAt(), next >= max ? now.plus(LOCK) : null);
		});
	}

	private static String userKey(String username, String ip) {
		return "user:" + username + "|" + ip;
	}

	private static String ipKey(String ip) {
		return "ip:" + ip;
	}

}
