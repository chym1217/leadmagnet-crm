package com.leadmagnet.crm.publicform;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;

/** 신청 횟수 제한. 한 IP에서 1분에 10번까지. 서버가 한 대라 메모리에만 저장 */
@Component
public class SubmissionLimiter {

	static final int MAX = 10;
	static final Duration WINDOW = Duration.ofMinutes(1);
	private static final int CLEAN_UP_SIZE = 10_000;

	private final Clock clock;
	private final Map<String, Deque<Instant>> attempts = new HashMap<>();

	public SubmissionLimiter(Clock clock) {
		this.clock = clock;
	}

	/** @return 제한을 넘었으면 다시 신청할 수 있을 때까지 남은 시간 */
	public synchronized Optional<Duration> begin(String ip) {
		Instant now = clock.instant();
		if (attempts.size() > CLEAN_UP_SIZE) {
			attempts.values().removeIf(times -> !times.peekLast().plus(WINDOW).isAfter(now));
		}
		Deque<Instant> times = attempts.computeIfAbsent(ip, key -> new ArrayDeque<>());
		while (!times.isEmpty() && !times.peekFirst().plus(WINDOW).isAfter(now)) {
			times.removeFirst();
		}
		if (times.size() >= MAX) {
			return Optional.of(Duration.between(now, times.peekFirst().plus(WINDOW)));
		}
		times.addLast(now);
		return Optional.empty();
	}

}
