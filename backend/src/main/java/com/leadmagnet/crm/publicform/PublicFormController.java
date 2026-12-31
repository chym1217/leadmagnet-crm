package com.leadmagnet.crm.publicform;

import com.leadmagnet.crm.auth.LoginUser;
import com.leadmagnet.crm.campaign.Form;
import com.leadmagnet.crm.campaign.FormSettings;
import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.publicform.PublicFormService.OpenForm;
import com.leadmagnet.crm.publicform.PublicFormService.Submitted;
import com.leadmagnet.crm.template.FieldKind;
import com.leadmagnet.crm.template.IsolatedHtml;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "공개 폼")
@RestController
@RequestMapping("/api/public/forms/{code}")
public class PublicFormController {

	/** 방문자를 구분하는 임의의 번호. 개인정보 없음 */
	private static final String VISITOR_COOKIE = "LEADMAGNET-VISITOR";
	private static final Pattern UUID_FORMAT = Pattern.compile("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}");

	private final PublicFormService service;
	private final SubmissionLimiter limiter;
	private final boolean secureCookie;

	/**
	 * @param originalLabel HTML에 적힌 이름
	 * @param kind 신청하기 전에 형식을 안내할 때 사용
	 */
	public record FieldResponse(String key, String label, String originalLabel, FieldKind kind, boolean required) {
	}

	/**
	 * @param texts 이 캠페인에서 바꾼 문구. null이면 HTML의 원래 문구 표시
	 * @param consentVersion 신청할 때 그대로 전송. 그사이 동의 문구가 바뀌었는지 확인
	 */
	public record FormResponse(List<FieldResponse> fields, FormSettings.Texts texts, String purpose, String retention, boolean marketing,
			String consentVersion) {

		static FormResponse of(OpenForm found) {
			Form form = found.form();
			Map<String, String> originals = found.campaign().originalLabels();
			return new FormResponse(
					form.getFields()
						.stream()
						.map(f -> new FieldResponse(f.getFieldKey(), f.getLabel(), originals.get(f.getFieldKey()), f.getKind(), f.isRequired()))
						.toList(),
					form.getTexts(), form.getPrivacyPurpose(), ConsentText.retention(form), form.isMarketingEnabled(),
					ConsentText.version(ConsentText.of(form)));
		}

	}

	/** @param answers 입력칸의 name과 값. 여러 개를 고르는 칸이 있어 값은 목록 */
	public record SubmitRequest(@NotNull(message = "신청 내용이 필요합니다.") Map<String, List<String>> answers,
			boolean privacyAgreed, boolean marketingAgreed, String consentVersion) {

		/** 신청자 정보가 로그에 남지 않도록 제외 */
		@Override
		public String toString() {
			return "SubmitRequest[]";
		}

	}

	/** @param alreadySubmitted 같은 이메일이나 연락처로 이미 신청했는지 여부 */
	public record SubmitResponse(boolean alreadySubmitted, String completionMessage, String resourceUrl) {
	}

	public PublicFormController(PublicFormService service, SubmissionLimiter limiter,
			@Value("${server.servlet.session.cookie.secure}") boolean secureCookie) {
		this.service = service;
		this.limiter = limiter;
		this.secureCookie = secureCookie;
	}

	@Operation(summary = "공개 폼 정보")
	@GetMapping
	public FormResponse form(@PathVariable String code) {
		return FormResponse.of(service.open(code));
	}

	@Operation(summary = "공개 폼 HTML", description = "관리자 미리보기와 같은 격리")
	@GetMapping("/html")
	public ResponseEntity<String> html(@PathVariable String code) {
		return IsolatedHtml.form(service.open(code).campaign().template().getHtml());
	}

	@Operation(summary = "방문 기록", description = "로그인한 운영자가 연 것은 기록하지 않음")
	@PostMapping("/visits")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void visit(@PathVariable String code, @CookieValue(name = VISITOR_COOKIE, required = false) String cookie,
			@AuthenticationPrincipal LoginUser operator, HttpServletResponse response) {
		if (operator != null) {
			service.open(code);
			return;
		}
		service.visit(code, visitorId(cookie, response));
	}

	@Operation(summary = "신청", description = "새로 저장하면 201, 이미 신청했으면 200")
	@PostMapping("/submissions")
	public ResponseEntity<SubmitResponse> submit(@PathVariable String code, @Valid @RequestBody SubmitRequest body,
			@CookieValue(name = VISITOR_COOKIE, required = false) String cookie, HttpServletRequest request,
			HttpServletResponse response) {
		limiter.begin(request.getRemoteAddr()).ifPresent(remaining -> {
			response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(remaining.toSeconds() + 1));
			throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_SUBMISSIONS",
					"짧은 시간에 여러 번 신청했습니다. 1분 후 다시 시도해 주세요.");
		});
		Submitted submitted = service.submit(code, visitorId(cookie, response), body.answers(), body.privacyAgreed(),
				body.marketingAgreed(), body.consentVersion());
		return ResponseEntity.status(submitted.saved() ? HttpStatus.CREATED : HttpStatus.OK)
			.body(new SubmitResponse(!submitted.saved(), submitted.form().getCompletionMessage(),
					submitted.form().getResourceUrl()));
	}

	/** 처음 온 방문자에게 번호 발급. 다시 오면 유효 기간 연장 */
	private String visitorId(String cookie, HttpServletResponse response) {
		String id = cookie != null && UUID_FORMAT.matcher(cookie).matches() ? cookie : UUID.randomUUID().toString();
		response.addHeader(HttpHeaders.SET_COOKIE,
				ResponseCookie.from(VISITOR_COOKIE, id)
					.httpOnly(true)
					.secure(secureCookie)
					.sameSite("Lax")
					.path("/api/public")
					.maxAge(Duration.ofDays(365))
					.build()
					.toString());
		return id;
	}

}
