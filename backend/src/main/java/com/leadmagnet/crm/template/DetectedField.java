package com.leadmagnet.crm.template;

import java.util.List;

/**
 * HTML에서 찾은 입력칸
 * @param key HTML의 name
 * @param inputType 입력 형태 (text, email, textarea, select, radio, checkbox 등)
 * @param options 선택지. 직접 입력하는 칸은 빈 목록
 */
public record DetectedField(String key, String label, FieldKind kind, String inputType, List<Option> options,
		boolean required) {

	public record Option(String value, String label) {
	}

}
