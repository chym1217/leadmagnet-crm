package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.template.DetectedField.Option;
import jakarta.persistence.AttributeConverter;
import java.util.List;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** 선택지 JSON 변환 */
class OptionsConverter implements AttributeConverter<List<Option>, String> {

	private static final JsonMapper JSON = JsonMapper.shared();

	@Override
	public String convertToDatabaseColumn(List<Option> options) {
		return JSON.writeValueAsString(options);
	}

	@Override
	public List<Option> convertToEntityAttribute(String json) {
		return json == null ? List.of() : JSON.readValue(json, new TypeReference<>() {
		});
	}

}
