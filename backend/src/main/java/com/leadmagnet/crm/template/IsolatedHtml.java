package com.leadmagnet.crm.template;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

/**
 * 등록한 HTML을 내보내는 유일한 방법. 등록한 HTML은 공격자가 작성했다고 가정.
 * iframe의 sandbox와 별개로 응답에도 같은 격리를 적용해, 주소를 직접 열어도 관리자 정보에 접근할 수 없음
 */
public final class IsolatedHtml {

	/** 외부 통신 차단. 파일 안에 있는 스크립트, 스타일, 이미지만 허용 */
	private static final String CONTENT_POLICY = "default-src 'none'; script-src 'unsafe-inline'; "
			+ "style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; "
			+ "form-action 'none'; base-uri 'none'";

	/** allow-same-origin을 넣으면 관리자 쿠키와 API에 접근할 수 있으므로 추가 금지 */
	private static final String RESPONSE_POLICY = CONTENT_POLICY
			+ "; frame-ancestors 'self'; sandbox allow-scripts allow-forms";

	private static final Pattern DOCTYPE = Pattern.compile("^(?:\\s|<!--.*?-->)*<!doctype[^>]*>",
			Pattern.CASE_INSENSITIVE | Pattern.DOTALL);

	/** 표시 이름과 동의 영역을 넣는 스크립트 */
	private static final String FORM_RUNTIME = "<script>" + read("form-runtime.js") + "</script>";

	private IsolatedHtml() {
	}

	public static ResponseEntity<String> response(String html) {
		return ResponseEntity.ok()
			.contentType(new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8))
			.cacheControl(CacheControl.noStore())
			.header("Content-Security-Policy", RESPONSE_POLICY)
			.header("Referrer-Policy", "no-referrer")
			.header("X-DNS-Prefetch-Control", "off")
			.body(html);
	}

	/** 신청 폼으로 표시할 HTML. 원본은 고치지 않고 내보낼 때만 연결 스크립트 추가 */
	public static ResponseEntity<String> form(String html) {
		return response(insert(html, FORM_RUNTIME));
	}

	/** 저장하기 전에 화면에서 바로 표시할 HTML. 응답 헤더를 쓸 수 없어 meta 태그로 외부 통신 차단 */
	public static String inline(String html) {
		return insert(html, "<meta http-equiv=\"Content-Security-Policy\" content=\"" + CONTENT_POLICY + "\">");
	}

	/** 등록한 HTML의 스크립트보다 먼저 실행되도록 맨 앞에 추가 */
	private static String insert(String html, String tag) {
		Matcher doctype = DOCTYPE.matcher(html);
		int position = doctype.find() ? doctype.end() : 0;
		return html.substring(0, position) + tag + html.substring(position);
	}

	private static String read(String file) {
		try {
			return new ClassPathResource(file).getContentAsString(StandardCharsets.UTF_8);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

}
