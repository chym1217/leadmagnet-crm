package com.leadmagnet.crm.stats;

import com.leadmagnet.crm.common.ApiException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.http.HttpStatus;

/** 통계 기간. 한국 날짜 기준이며 종료일 포함 */
public record Period(LocalDate from, LocalDate to) {

	public static final ZoneId KOREA = ZoneId.of("Asia/Seoul");

	private static final LocalDate MIN = LocalDate.of(2000, 1, 1);
	private static final LocalDate MAX = LocalDate.of(2099, 12, 31);

	/** 비어 있는 쪽은 제한 없음 */
	public static Period of(LocalDate from, LocalDate to) {
		Period period = new Period(from == null ? MIN : from, to == null ? MAX : to);
		if (period.from.isAfter(period.to) || period.from.isBefore(MIN) || period.to.isAfter(MAX)) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PERIOD", "기간이 올바르지 않습니다. 시작일과 종료일을 확인해 주세요.");
		}
		return period;
	}

	/** 저장한 시각(UTC)과 비교할 시작 시각 */
	LocalDateTime start() {
		return utc(from);
	}

	/** 저장한 시각(UTC)과 비교할 종료 시각. 이 시각은 포함하지 않음 */
	LocalDateTime end() {
		return utc(to.plusDays(1));
	}

	private static LocalDateTime utc(LocalDate date) {
		return LocalDateTime.ofInstant(date.atStartOfDay(KOREA).toInstant(), ZoneOffset.UTC);
	}

}
