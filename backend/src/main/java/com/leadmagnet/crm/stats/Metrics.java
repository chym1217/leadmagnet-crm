package com.leadmagnet.crm.stats;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** @param conversionRate 신청 ÷ 방문자 (%, 소수 첫째 자리). 방문자가 0명이면 null */
public record Metrics(long visits, long visitors, long leads, BigDecimal conversionRate) {

	static final Metrics NONE = of(0, 0, 0);

	static Metrics of(long visits, long visitors, long leads) {
		return new Metrics(visits, visitors, leads, visitors == 0 ? null
				: BigDecimal.valueOf(leads * 100).divide(BigDecimal.valueOf(visitors), 1, RoundingMode.HALF_UP));
	}

}
