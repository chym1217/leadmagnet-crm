package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.template.FieldKind;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;

/**
 * 운영자가 저장하는 신청 폼 설정. 앞뒤 공백은 제거하고 검사
 * @param texts 이 캠페인에서 바꾼 문구. 비어 있으면 HTML의 원래 문구 사용
 */
public record FormSettings(
		@NotNull(message = "입력칸 정보가 필요합니다.") @Size(max = 100, message = "입력칸이 너무 많습니다.") List<@NotNull(message = "입력칸 정보가 필요합니다.") @Valid Field> fields,
		@Valid Texts texts,
		@NotBlank(message = "완료 문구를 입력해 주세요.") @Size(max = 300, message = "완료 문구는 300자까지 입력할 수 있습니다.") String completionMessage,
		@Size(max = 1000, message = "자료 링크는 1000자까지 입력할 수 있습니다.") @Pattern(regexp = "(?i)https?://[^\\s/?#]+\\S*",
				message = "자료 링크는 https://로 시작하는 주소로 입력해 주세요.") String resourceUrl,
		@NotBlank(message = "수집 목적을 입력해 주세요.") @Size(max = 200, message = "수집 목적은 200자까지 입력할 수 있습니다.") String privacyPurpose,
		@NotNull(message = "보유 기간을 선택해 주세요.") Integer retentionMonths,
		@NotNull(message = "광고 수신 동의를 받을지 선택해 주세요.") Boolean marketingEnabled) {

	static final Set<Integer> RETENTION_MONTHS = Set.of(6, 12, 36);

	public record Field(@NotBlank(message = "입력칸 정보가 필요합니다.") String key,
			@NotBlank(message = "표시 이름을 입력해 주세요.") @Size(max = 50, message = "표시 이름은 50자까지 입력할 수 있습니다.") String label,
			@NotNull(message = "종류를 선택해 주세요.") FieldKind kind,
			@NotNull(message = "필수 여부를 선택해 주세요.") Boolean required) {

		public Field {
			label = strip(label);
		}

	}

	/** 글자로만 표시하며 제목과 설명은 줄바꿈 허용 */
	public record Texts(@Size(max = 100, message = "제목은 100자까지 입력할 수 있습니다.") String title,
			@Size(max = 300, message = "설명은 300자까지 입력할 수 있습니다.") String description,
			@Size(max = 30, message = "버튼 문구는 30자까지 입력할 수 있습니다.") String button) {

		static final Texts ORIGINAL = new Texts(null, null, null);

		public Texts {
			title = emptyToNull(title);
			description = emptyToNull(description);
			button = emptyToNull(button == null ? null : button.replaceAll("\\s+", " "));
		}

	}

	public FormSettings {
		texts = texts == null ? Texts.ORIGINAL : texts;
		completionMessage = strip(completionMessage);
		privacyPurpose = strip(privacyPurpose);
		resourceUrl = emptyToNull(resourceUrl);
	}

	private static String emptyToNull(String value) {
		String stripped = strip(value);
		return stripped == null || stripped.isEmpty() ? null : stripped.replace("\r\n", "\n");
	}

	private static String strip(String value) {
		return value == null ? null : value.strip();
	}

}
