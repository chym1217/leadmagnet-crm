package com.leadmagnet.crm.template;

import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.template.DetectedField.Option;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.nodes.TextNode;
import org.springframework.http.HttpStatus;

/** 등록한 HTML에서 입력칸과 바꿀 수 있는 문구를 찾음. HTML을 실행하지 않고 읽기만 함 */
public final class HtmlAnalyzer {

	static final int MAX_FIELDS = 30;
	private static final int MAX_KEY = 100;
	private static final int MAX_LABEL = 50;
	private static final String LINE_BREAK = "\u0001";
	private static final Set<String> NOT_INPUT = Set.of("submit", "button", "reset", "image", "hidden");
	private static final Set<String> CHOICE = Set.of("radio", "checkbox");

	private static final Pattern EMAIL = Pattern.compile("e-?mail|이메일|메일 ?주소", Pattern.CASE_INSENSITIVE);
	private static final Pattern PHONE = Pattern.compile("phone|mobile|^tel$|연락처|전화|휴대폰|핸드폰", Pattern.CASE_INSENSITIVE);
	private static final Pattern NAME_KEY = Pattern.compile("(user|full|your|customer)?[-_]?name", Pattern.CASE_INSENSITIVE);
	private static final Pattern NAME_LABEL = Pattern.compile("(이름|성함|성명)\\s*\\*?");
	/** 필수 여부는 따로 저장하므로 이름에서 제외 */
	private static final Pattern LABEL_MARK = Pattern
		.compile("\\s*[(\\[]\\s*(필수|선택|required|optional)\\s*[)\\]]|^\\s*\\*+|\\*+\\s*$", Pattern.CASE_INSENSITIVE);
	private static final Pattern MARK_ONLY = Pattern.compile("[(\\[]?\\s*(필수|선택|required|optional|\\*)\\s*[)\\]]?", Pattern.CASE_INSENSITIVE);
	private static final Pattern CONSENT = Pattern.compile("동의|개인정보|agree|consent|privacy", Pattern.CASE_INSENSITIVE);
	private static final Pattern STYLE_RESOURCE = Pattern
		.compile("url\\(\\s*['\"]?(?!data:|#|['\"\\s])|@import\\s+['\"]", Pattern.CASE_INSENSITIVE);

	private HtmlAnalyzer() {
	}

	public static HtmlAnalysis analyze(String html) {
		Document document = Jsoup.parse(html);
		if (!document.select("input[type=password]").isEmpty()) {
			throw invalid("비밀번호 입력칸이 있는 HTML은 등록할 수 없습니다.");
		}
		if (document.select("form").isEmpty()) {
			throw invalid("form 태그를 찾지 못했습니다. 입력칸을 form 태그 안에 넣어 주세요.");
		}
		// 검색창처럼 입력칸이 없는 form이 앞에 있어도 신청 폼을 찾도록 확인
		Element form = document.select("form").stream()
			.filter(candidate -> !inputs(candidate).isEmpty())
			.findFirst()
			.orElseThrow(() -> invalid("입력칸을 찾지 못했습니다. form 태그 안에 입력칸을 넣어 주세요."));

		List<String> warnings = new ArrayList<>();
		List<DetectedField> fields = fields(document, form, warnings);
		int external = externalResources(document);
		if (external > 0) {
			warnings.add("외부 이미지, 폰트, 스크립트 " + external + "개는 표시되지 않습니다.");
		}
		return new HtmlAnalysis(document.title().strip(), fields, texts(document), warnings);
	}

	private static List<Element> inputs(Element form) {
		return form.select("input, select, textarea").stream()
			.filter(input -> !NOT_INPUT.contains(type(input)))
			.toList();
	}

	private static List<DetectedField> fields(Document document, Element form, List<String> warnings) {
		Map<String, List<Element>> groups = new LinkedHashMap<>();
		int unnamed = 0;
		int files = 0;
		for (Element input : inputs(form)) {
			String key = input.attr("name").strip();
			if (type(input).equals("file")) {
				files++;
			}
			else if (key.isEmpty()) {
				unnamed++;
			}
			else {
				groups.computeIfAbsent(key, k -> new ArrayList<>()).add(input);
			}
		}
		if (groups.isEmpty()) {
			throw invalid("저장할 수 있는 입력칸이 없습니다. 입력칸마다 name을 붙여 주세요.");
		}
		if (groups.size() > MAX_FIELDS) {
			throw invalid("입력칸은 " + MAX_FIELDS + "개까지 사용할 수 있습니다.");
		}

		List<DetectedField> fields = new ArrayList<>();
		Set<FieldKind> used = EnumSet.noneOf(FieldKind.class);
		boolean consent = false;
		for (Map.Entry<String, List<Element>> group : groups.entrySet()) {
			String key = group.getKey();
			List<Element> elements = group.getValue();
			Element first = elements.getFirst();
			String type = type(first);
			if (key.length() > MAX_KEY) {
				throw invalid("입력칸의 name은 " + MAX_KEY + "자까지 사용할 수 있습니다.");
			}
			if (elements.size() > 1 && !elements.stream().allMatch(e -> CHOICE.contains(type) && type(e).equals(type))) {
				throw invalid("name이 같은 입력칸이 있습니다: " + shorten(key) + ". 칸마다 다른 name을 붙여 주세요.");
			}
			String label = label(document, elements, key);
			FieldKind kind = kind(key, label, type);
			// 이름, 이메일, 연락처는 신청마다 하나만 저장
			if (kind != FieldKind.ETC && !used.add(kind)) {
				kind = FieldKind.ETC;
			}
			List<Option> options = options(document, elements, type);
			if (type.equals("select") && options.isEmpty()) {
				warnings.add("선택지가 없는 드롭다운이 있습니다: " + label + ". 선택지를 넣어 다시 등록해 주세요.");
			}
			consent |= type.equals("checkbox") && CONSENT.matcher(key + " " + label).find();
			fields.add(new DetectedField(key, label, kind, type, options,
					elements.stream().anyMatch(e -> e.hasAttr("required"))));
		}
		if (consent) {
			warnings.add("동의 칸이 있습니다. 개인정보 동의는 시스템이 자동으로 표시하므로 HTML에서 빼는 것을 권장합니다.");
		}
		if (unnamed > 0) {
			warnings.add("name이 없는 입력칸 " + unnamed + "개는 저장되지 않습니다.");
		}
		if (files > 0) {
			warnings.add("파일 첨부 칸 " + files + "개는 사용할 수 없습니다.");
		}
		return fields;
	}

	private static String type(Element input) {
		if (!input.normalName().equals("input")) {
			return input.normalName();
		}
		String type = input.attr("type").strip().toLowerCase(Locale.ROOT);
		return type.isEmpty() || type.length() > 20 ? "text" : type;
	}

	private static FieldKind kind(String key, String label, String type) {
		if (CHOICE.contains(type) || type.equals("select")) {
			return FieldKind.ETC;
		}
		if (type.equals("email") || EMAIL.matcher(key).find() || EMAIL.matcher(label).find()) {
			return FieldKind.EMAIL;
		}
		if (type.equals("tel") || PHONE.matcher(key).find() || PHONE.matcher(label).find()) {
			return FieldKind.PHONE;
		}
		return NAME_KEY.matcher(key).matches() || NAME_LABEL.matcher(label).matches() ? FieldKind.NAME : FieldKind.ETC;
	}

	private static String label(Document document, List<Element> elements, String key) {
		Element first = elements.getFirst();
		if (CHOICE.contains(type(first))) {
			Element fieldset = first.closest("fieldset");
			Element legend = fieldset == null ? null : fieldset.selectFirst("legend");
			if (legend != null && !legend.text().isBlank()) {
				return cleanLabel(textWithoutMark(legend));
			}
			if (elements.size() > 1) {
				return shorten(key);
			}
		}
		for (String text : List.of(labelText(document, first), first.attr("aria-label"), first.attr("placeholder"))) {
			if (!text.isBlank()) {
				return cleanLabel(text);
			}
		}
		return shorten(key);
	}

	/** label 태그의 글자. 안에 있는 선택지의 글자는 제외 */
	private static String labelText(Document document, Element input) {
		Element label = input.closest("label");
		if (label == null && !input.id().isEmpty()) {
			label = document.select("label[for]").stream()
				.filter(candidate -> candidate.attr("for").equals(input.id()))
				.findFirst()
				.orElse(null);
		}
		if (label == null) {
			return "";
		}
		Element copy = label.clone();
		copy.select("select, textarea, input, script, style").remove();
		return textWithoutMark(copy);
	}

	/** 이메일<span>필수</span>처럼 태그로 붙인 표시 제외. 남는 글자가 없으면 원래 글자 사용 */
	private static String textWithoutMark(Element element) {
		Element copy = element.clone();
		copy.select("span, small, em, strong, b, i, sup, abbr").stream()
			.filter(child -> MARK_ONLY.matcher(child.text().strip()).matches())
			.forEach(Element::remove);
		return copy.text().isBlank() ? element.text() : copy.text();
	}

	private static List<Option> options(Document document, List<Element> elements, String type) {
		if (type.equals("select")) {
			return elements.getFirst().select("option").stream()
				.filter(option -> !option.hasAttr("disabled"))
				.map(option -> new Option(option.hasAttr("value") ? option.attr("value") : option.text(), option.text()))
				.filter(option -> !option.value().isBlank())
				.toList();
		}
		if (!CHOICE.contains(type)) {
			return List.of();
		}
		return elements.stream().map(element -> {
			// 브라우저는 value가 없으면 on을 보냄
			String value = element.hasAttr("value") ? element.attr("value") : "on";
			String text = labelText(document, element);
			return new Option(value, text.isBlank() ? value : text);
		}).toList();
	}

	private static DetectedTexts texts(Document document) {
		return new DetectedTexts(text(document, "title"), text(document, "description"), text(document, "button"));
	}

	private static String text(Document document, String name) {
		Element element = document.selectFirst("[data-edit=" + name + "]");
		// 문구를 바꾸면 안에 있는 태그가 사라지므로 입력칸이나 버튼을 감싼 표시는 제외
		if (element == null || element.select("form, input, select, textarea, button").stream().anyMatch(e -> e != element)) {
			return null;
		}
		if (element.normalName().equals("input")) {
			return element.attr("value").strip();
		}
		// 소스의 들여쓰기는 한 칸으로 줄이고 br만 줄바꿈으로 유지
		Element copy = element.clone();
		copy.select("br").forEach(br -> br.replaceWith(new TextNode(LINE_BREAK)));
		return copy.text().replaceAll("\\s*" + LINE_BREAK + "\\s*", "\n").strip();
	}

	private static int externalResources(Document document) {
		int count = 0;
		for (Element element : document.select("script[src], img[src], iframe[src], video[src], audio[src], source[src]")) {
			count += isExternal(element.attr("src")) ? 1 : 0;
		}
		for (Element element : document.select("link[rel~=(?i)stylesheet|icon][href]")) {
			count += isExternal(element.attr("href")) ? 1 : 0;
		}
		for (Element style : document.select("style")) {
			count += (int) STYLE_RESOURCE.matcher(style.data()).results().count();
		}
		return count;
	}

	/** 파일 하나만 등록하므로 상대 주소도 불러올 수 없음 */
	private static boolean isExternal(String url) {
		return !url.isBlank() && !url.strip().toLowerCase(Locale.ROOT).startsWith("data:");
	}

	private static String cleanLabel(String text) {
		String cleaned = LABEL_MARK.matcher(text).replaceAll("").strip();
		return shorten(cleaned.isEmpty() ? text : cleaned);
	}

	private static String shorten(String text) {
		String value = text.strip();
		return value.length() <= MAX_LABEL ? value : value.substring(0, MAX_LABEL);
	}

	private static ApiException invalid(String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_HTML", message);
	}

}
