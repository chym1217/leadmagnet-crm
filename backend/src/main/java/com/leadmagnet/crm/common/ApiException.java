package com.leadmagnet.crm.common;

import org.springframework.http.HttpStatus;

/** 화면에 그대로 표시할 문구가 있는 업무 오류 */
public class ApiException extends RuntimeException {

	private final HttpStatus status;
	private final String code;

	public ApiException(HttpStatus status, String code, String message) {
		super(message);
		this.status = status;
		this.code = code;
	}

	public HttpStatus status() {
		return status;
	}

	public String code() {
		return code;
	}

}
