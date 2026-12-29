package com.leadmagnet.crm.publicform;

import com.leadmagnet.crm.campaign.FormField;
import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.lead.Answer;
import com.leadmagnet.crm.template.DetectedField.Option;
import com.leadmagnet.crm.template.FieldKind;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;

/** 방문자가 보낸 값 검사. 등록한 HTML의 검사는 우회할 수 있으므로 신청 폼 설정을 기준으로 다시 확인 */
final class AnswerReader {

	private static final int MAX_NAME = 100;
	private static final int MAX_EMAIL = 254;
	private static final int MAX_TEXT = 500;
	private static final int MAX_TEXTAREA = 2000;

	private static final Pattern EMAIL = Pattern.compile("[^\\s@<>(),;:\"]+@[^\\s@.<>(),;:\"]+(\\.[^\\s@.<>(),;:\"]+)+");
	private static final Pattern PHONE = Pattern.compile("\\+?[0-9() .-]+");
	private static final Pattern NUMBER = Pattern.compile("-?\\d+(\\.\\d+)?");

	/** @param contacts 별도 칸에 저장하는 이름, 이메일, 연락처. 비운 항목은 없음 */
	record Result(Map<FieldKind, String> contacts, List<Answer> answers) {
	}

	/** 화면에 표시할 이유 */
	private static final class InvalidAnswer extends RuntimeException {

		InvalidAnswer(String message) {
			super(message, null, false, false);
		}

	}

	private AnswerReader() {
	}

	static Result read(List<FormField> fields, Map<String, List<String>> sent) {
		Set<String> keys = fields.stream().map(FormField::getFieldKey).collect(Collectors.toSet());
		if (!keys.containsAll(sent.keySet())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "신청 폼에 없는 항목이 있습니다. 화면을 새로고침한 뒤 다시 신청해 주세요.");
		}
		Map<FieldKind, String> contacts = new EnumMap<>(FieldKind.class);
		List<Answer> answers = new ArrayList<>();
		Map<String, String> errors = new LinkedHashMap<>();
		for (FormField field : fields) {
			try {
				List<String> values = values(field, sent.get(field.getFieldKey()));
				boolean etc = field.getKind() == FieldKind.ETC;
				if (!etc && !values.isEmpty()) {
					contacts.put(field.getKind(), values.getFirst());
				}
				answers.add(new Answer(field.getFieldKey(), field.getLabel(), field.getKind(), etc ? values : List.of()));
			}
			catch (InvalidAnswer e) {
				errors.put(field.getFieldKey(), e.getMessage());
			}
		}
		if (!errors.isEmpty()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "입력한 내용을 확인해 주세요.", errors);
		}
		return new Result(contacts, answers);
	}

	private static List<String> values(FormField field, List<String> sent) {
		List<String> values = sent == null ? List.of()
				: sent.stream().filter(Objects::nonNull).map(String::strip).filter(value -> !value.isEmpty()).distinct().toList();
		if (values.isEmpty()) {
			if (field.isRequired()) {
				throw new InvalidAnswer(field.isChoice() ? "선택해 주세요." : "입력해 주세요.");
			}
			return values;
		}
		boolean multiple = field.getInputType().equals("checkbox") || field.getInputType().equals("select");
		if (values.size() > 1 && !multiple) {
			throw new InvalidAnswer("하나만 입력해 주세요.");
		}
		if (field.isChoice()) {
			return values.stream().map(value -> optionLabel(field.getOptions(), value)).toList();
		}
		return List.of(text(field, values.getFirst()));
	}

	/** 명단에서 읽을 수 있도록 값 대신 화면에 표시된 글자를 저장 */
	private static String optionLabel(List<Option> options, String value) {
		return options.stream()
			.filter(option -> option.value().strip().equals(value))
			.map(Option::label)
			.findFirst()
			.orElseThrow(() -> new InvalidAnswer("보기에 있는 항목을 선택해 주세요."));
	}

	private static String text(FormField field, String value) {
		return switch (field.getKind()) {
			case EMAIL -> email(value);
			case PHONE -> phone(value);
			case NAME -> limited(value, MAX_NAME);
			case ETC -> switch (field.getInputType()) {
				case "email" -> email(value);
				case "number", "range" -> {
					if (!NUMBER.matcher(limited(value, MAX_TEXT)).matches()) {
						throw new InvalidAnswer("숫자로 입력해 주세요.");
					}
					yield value;
				}
				case "date" -> date(value);
				case "textarea" -> limited(value, MAX_TEXTAREA);
				default -> limited(value, MAX_TEXT);
			};
		};
	}

	private static String limited(String value, int max) {
		if (value.length() > max) {
			throw new InvalidAnswer(max + "자까지 입력할 수 있습니다.");
		}
		return value;
	}

	private static String email(String value) {
		if (value.length() > MAX_EMAIL || !EMAIL.matcher(value).matches()) {
			throw new InvalidAnswer("이메일 형식이 올바르지 않습니다. 예: name@example.com");
		}
		return value.toLowerCase(Locale.ROOT);
	}

	/** 같은 번호를 다르게 적어도 중복을 찾도록 숫자만 저장. +82는 0으로 변경 */
	private static String phone(String value) {
		String digits = value.replaceAll("\\D", "");
		if (value.startsWith("+82")) {
			digits = "0" + digits.substring(2).replaceFirst("^0+", "");
		}
		if (!PHONE.matcher(value).matches() || digits.length() < 8 || digits.length() > 15) {
			throw new InvalidAnswer("연락처 형식이 올바르지 않습니다. 예: 010-1234-5678");
		}
		return digits;
	}

	private static String date(String value) {
		try {
			return LocalDate.parse(value).toString();
		}
		catch (DateTimeException e) {
			throw new InvalidAnswer("날짜 형식이 올바르지 않습니다. 예: 2026-12-31");
		}
	}

}
