package com.leadmagnet.crm.common;

import java.util.Map;
import org.springframework.http.HttpStatus;

/** 화면에 그대로 표시할 문구가 있는 업무 오류 */
public class ApiException extends RuntimeException {

	private final HttpStatus status;
	private final String code;
	private final Map<String, String> fieldErrors;

	public ApiException(HttpStatus status, String code, String message) {
		this(status, code, message, Map.of());
	}

	/** @param fieldErrors 항목별 이유 */
	public ApiException(HttpStatus status, String code, String message, Map<String, String> fieldErrors) {
		super(message);
		this.status = status;
		this.code = code;
		this.fieldErrors = fieldErrors;
	}

	public HttpStatus status() {
		return status;
	}

	public String code() {
		return code;
	}

	public Map<String, String> fieldErrors() {
		return fieldErrors;
	}

}
