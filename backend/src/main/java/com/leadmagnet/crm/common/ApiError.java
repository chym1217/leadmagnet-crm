package com.leadmagnet.crm.common;

import java.util.Map;

/** 모든 API의 오류 응답 */
public record ApiError(String code, String message, Map<String, String> fieldErrors) {

	public static ApiError of(String code, String message) {
		return new ApiError(code, message, Map.of());
	}

}
