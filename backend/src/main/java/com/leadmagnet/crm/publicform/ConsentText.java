package com.leadmagnet.crm.publicform;

import com.leadmagnet.crm.campaign.Form;
import com.leadmagnet.crm.campaign.FormField;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.stream.Collectors;

/** 방문자에게 표시하는 동의 문구. 신청할 때 그대로 저장 */
public final class ConsentText {

	private ConsentText() {
	}

	public static String of(Form form) {
		String items = form.getFields().stream().map(FormField::getLabel).collect(Collectors.joining(", "));
		String text = """
				[필수] 개인정보 수집 및 이용 동의
				목적: %s
				항목: %s
				보유 기간: %s
				동의를 거부할 수 있으며, 거부하면 신청할 수 없습니다.""".formatted(form.getPrivacyPurpose(), items, retention(form));
		return form.isMarketingEnabled() ? text + "\n\n[선택] 광고성 정보 수신 동의" : text;
	}

	static String retention(Form form) {
		int months = form.getRetentionMonths();
		return months % 12 == 0 ? months / 12 + "년" : months + "개월";
	}

	/** 화면을 연 뒤 운영자가 문구를 바꿨는지 확인하는 값 */
	static String version(String text) {
		try {
			byte[] hash = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(hash, 0, 8);
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

}
