package com.leadmagnet.crm.stats;

import java.time.LocalDate;

/** 기간별 성과를 묶는 단위. 한 주는 월요일부터 시작 */
public enum TimeUnit {

	DAY, WEEK, MONTH;

	LocalDate next(LocalDate start) {
		return switch (this) {
			case DAY -> start.plusDays(1);
			case WEEK -> start.plusWeeks(1);
			case MONTH -> start.plusMonths(1);
		};
	}

}
