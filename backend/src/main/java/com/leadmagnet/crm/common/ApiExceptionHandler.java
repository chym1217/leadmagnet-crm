package com.leadmagnet.crm.common;

import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ApiError> business(ApiException e) {
		return ResponseEntity.status(e.status()).body(new ApiError(e.code(), e.getMessage(), e.fieldErrors()));
	}

	/** 예외 메시지에 신청자 정보가 섞일 수 있어 종류와 발생 위치만 기록 */
	@ExceptionHandler(Exception.class)
	ResponseEntity<ApiError> unexpected(Exception e) {
		StackTraceElement[] trace = e.getStackTrace();
		log.error("처리하지 못한 오류: {} at {}", e.getClass().getName(), trace.length > 0 ? trace[0] : "-");
		return ResponseEntity.internalServerError()
			.body(ApiError.of("SERVER_ERROR", "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요."));
	}

	@Override
	protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException e,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		Map<String, String> fieldErrors = new LinkedHashMap<>();
		for (FieldError error : e.getBindingResult().getFieldErrors()) {
			fieldErrors.putIfAbsent(error.getField(), error.getDefaultMessage());
		}
		return ResponseEntity.badRequest()
			.body(new ApiError("INVALID_INPUT", "입력한 내용을 확인해 주세요.", fieldErrors));
	}

	/** 스프링이 던지는 나머지 오류(잘못된 JSON, 없는 주소 등)도 같은 모양으로 응답 */
	@Override
	protected ResponseEntity<Object> handleExceptionInternal(Exception e, Object body, HttpHeaders headers,
			HttpStatusCode status, WebRequest request) {
		ApiError error = switch (HttpStatus.valueOf(status.value())) {
			case NOT_FOUND -> ApiError.of("NOT_FOUND", "요청한 내용을 찾을 수 없습니다.");
			case METHOD_NOT_ALLOWED -> ApiError.of("METHOD_NOT_ALLOWED", "지원하지 않는 요청입니다.");
			case CONTENT_TOO_LARGE -> ApiError.of("TOO_LARGE", "파일은 1MB까지 올릴 수 있습니다.");
			default -> status.is5xxServerError()
					? ApiError.of("SERVER_ERROR", "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.")
					: ApiError.of("BAD_REQUEST", "요청 형식이 올바르지 않습니다.");
		};
		return ResponseEntity.status(status).headers(headers).body(error);
	}

}
