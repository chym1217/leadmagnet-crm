package com.leadmagnet.crm.template;

import jakarta.persistence.AttributeConverter;
import java.util.List;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** JSON 칸과 객체 변환 */
final class JsonConverters {

	private static final JsonMapper JSON = JsonMapper.shared();

	private JsonConverters() {
	}

	static List<DetectedField> readFields(String json) {
		return JSON.readValue(json, new TypeReference<>() {
		});
	}

	static class Fields implements AttributeConverter<List<DetectedField>, String> {

		@Override
		public String convertToDatabaseColumn(List<DetectedField> fields) {
			return JSON.writeValueAsString(fields);
		}

		@Override
		public List<DetectedField> convertToEntityAttribute(String json) {
			return readFields(json);
		}

	}

	static class Texts implements AttributeConverter<DetectedTexts, String> {

		@Override
		public String convertToDatabaseColumn(DetectedTexts texts) {
			return JSON.writeValueAsString(texts);
		}

		@Override
		public DetectedTexts convertToEntityAttribute(String json) {
			return JSON.readValue(json, DetectedTexts.class);
		}

	}

}
