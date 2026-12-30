package com.leadmagnet.crm.campaign;

import static org.assertj.core.api.Assertions.assertThat;

import com.leadmagnet.crm.ApiClient;
import com.leadmagnet.crm.ApiClient.Response;
import com.leadmagnet.crm.IntegrationTest;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;

@IntegrationTest
class CampaignApiTest {

	private static final String CAMPAIGNS = "/api/admin/campaigns";
	private static final String TEMPLATES = "/api/admin/templates";

	@LocalServerPort
	private int port;

	private ApiClient client;
	private long templateId;

	@BeforeEach
	void prepare() {
		client = new ApiClient(port, "203.0.113.70");
		assertThat(client.login("tester", "test-password").status()).isEqualTo(200);
		templateId = template("캠페인용 양식", """
				<form><label>이메일<input type="email" name="email" required></label>
				<label>이름<input name="name"></label><label>회사<input name="company"></label>
				<label>주제<select name="topic"><option>기획</option><option>편집</option></select></label>
				<button>받기</button></form>""");
	}

	private long template(String name, String html) {
		return id(client.upload(TEMPLATES, "form.html", html.getBytes(StandardCharsets.UTF_8), name));
	}

	private Response create(String name) {
		return client.post(CAMPAIGNS, Map.of("name", name, "templateId", templateId));
	}

	private String campaign(String name) {
		return CAMPAIGNS + "/" + id(create(name));
	}

	private static long id(Response response) {
		assertThat(response.status()).isEqualTo(201);
		return response.body().get("id").asLong();
	}

	private static String code(Response response) {
		return response.body().get("code").asString();
	}

	private Response status(String campaign, String status) {
		return client.patch(campaign + "/form/status", Map.of("status", status));
	}

	/** 지금 설정을 그대로 저장하는 요청. 테스트마다 필요한 값만 변경 */
	private Map<String, Object> settings(String campaign) {
		JsonNode form = client.get(campaign + "/form").body();
		List<Map<String, Object>> fields = new ArrayList<>();
		for (JsonNode field : form.get("fields")) {
			fields.add(new HashMap<>(Map.of("key", field.get("key").asString(), "label", field.get("label").asString(),
					"kind", field.get("kind").asString(), "required", field.get("required").asBoolean())));
		}
		return new HashMap<>(Map.of("fields", fields, "completionMessage", form.get("completionMessage").asString(),
				"privacyPurpose", form.get("privacyPurpose").asString(), "retentionMonths",
				form.get("retentionMonths").asInt(), "marketingEnabled", form.get("marketingEnabled").asBoolean()));
	}

	@SuppressWarnings("unchecked")
	private static Map<String, Object> field(Map<String, Object> settings, int index) {
		return ((List<Map<String, Object>>) settings.get("fields")).get(index);
	}

	@Test
	@DisplayName("캠페인을 만들면 템플릿의 입력칸으로 준비 중인 신청 폼을 함께 만듦")
	void creates() {
		Response created = create("  3월 릴스 가이드 ");
		assertThat(created.status()).isEqualTo(201);
		assertThat(created.body().get("name").asString()).isEqualTo("3월 릴스 가이드");
		assertThat(created.body().get("status").asString()).isEqualTo("DRAFT");
		assertThat(created.body().get("templateName").asString()).isEqualTo("캠페인용 양식");

		String path = CAMPAIGNS + "/" + id(created);
		assertThat(client.get(path).body().get("name").asString()).isEqualTo("3월 릴스 가이드");
		JsonNode form = client.get(path + "/form").body();
		assertThat(form.get("published").asBoolean()).isFalse();
		assertThat(form.get("fields").size()).isEqualTo(4);
		assertThat(form.get("fields").get(0).get("kind").asString()).isEqualTo("EMAIL");
		assertThat(form.get("fields").get(0).get("required").asBoolean()).isTrue();
		assertThat(form.get("fields").get(3).get("options").get(1).get("label").asString()).isEqualTo("편집");
		assertThat(form.get("retentionMonths").asInt()).isEqualTo(12);
		assertThat(form.get("marketingEnabled").asBoolean()).isTrue();
		assertThat(form.get("resourceUrl").isNull()).isTrue();
	}

	@Test
	@DisplayName("이름이 없거나 길면 400, 없는 템플릿은 404, 사용을 중지한 템플릿은 409")
	void rejectsInvalidCampaign() {
		Response blank = create("  ");
		assertThat(blank.status()).isEqualTo(400);
		assertThat(blank.body().get("fieldErrors").get("name").asString()).isEqualTo("캠페인 이름을 입력해 주세요.");
		assertThat(create("가".repeat(51)).status()).isEqualTo(400);
		assertThat(client.post(CAMPAIGNS, Map.of("name", "템플릿 없음")).status()).isEqualTo(400);
		assertThat(client.post(CAMPAIGNS, Map.of("name", "없는 템플릿", "templateId", 999999999)).status()).isEqualTo(404);

		client.patch(TEMPLATES + "/" + templateId, Map.of("active", false));
		Response inactive = create("중지한 템플릿");
		assertThat(inactive.status()).isEqualTo(409);
		assertThat(inactive.body().get("code").asString()).isEqualTo("TEMPLATE_INACTIVE");
	}

	@Test
	@DisplayName("목록은 최근 순서로 나누어 조회하고 이름, 템플릿, 상태로 거름")
	void lists() {
		String first = campaign("LISTCHECK_1");
		campaign("LISTCHECK_2");
		client.post(first + "/links", Map.of("channel", "YOUTUBE"));
		client.post(first + "/links", Map.of("channel", "INSTAGRAM"));
		status(first, "OPEN");

		JsonNode all = client.get(CAMPAIGNS + "?q=listcheck_").body();
		assertThat(all.get("total").asLong()).isEqualTo(2);
		assertThat(all.get("items").get(0).get("name").asString()).isEqualTo("LISTCHECK_2");
		assertThat(all.get("items").get(0).get("channels").size()).isZero();
		assertThat(all.get("items").get(1).get("channels").toString()).isEqualTo("[\"INSTAGRAM\",\"YOUTUBE\"]");
		JsonNode open = client.get(CAMPAIGNS + "?q=listcheck_&status=OPEN").body();
		assertThat(open.get("total").asLong()).isEqualTo(1);
		assertThat(open.get("items").get(0).get("name").asString()).isEqualTo("LISTCHECK_1");
		assertThat(client.get(CAMPAIGNS + "?templateId=" + templateId).body().get("total").asLong()).isEqualTo(2);
		assertThat(client.get(CAMPAIGNS + "?status=WRONG").status()).isEqualTo(400);
		assertThat(client.get(CAMPAIGNS + "?size=7").status()).isEqualTo(400);
	}

	@Test
	@DisplayName("캠페인 이름을 수정할 수 있음")
	void renames() {
		String path = campaign("이전 이름");

		assertThat(client.patch(path, Map.of("name", " 새 이름 ")).body().get("name").asString()).isEqualTo("새 이름");
		assertThat(client.get(path).body().get("name").asString()).isEqualTo("새 이름");
		assertThat(client.patch(path, Map.of("name", "")).status()).isEqualTo(400);
	}

	@Test
	@DisplayName("신청 폼 설정을 저장하면 그대로 조회됨")
	void savesForm() {
		String path = campaign("설정 저장");
		Map<String, Object> settings = settings(path);
		field(settings, 1).putAll(Map.of("label", " 성함 ", "required", true));
		field(settings, 1).put("kind", "ETC");
		field(settings, 2).put("kind", "NAME");
		settings.putAll(Map.of("completionMessage", "감사합니다.", "resourceUrl", " https://example.com/guide?a=1 ",
				"privacyPurpose", "가이드 제공", "retentionMonths", 6, "marketingEnabled", false));

		assertThat(client.put(path + "/form", settings).status()).isEqualTo(200);
		JsonNode form = client.get(path + "/form").body();
		assertThat(form.get("fields").get(1).get("label").asString()).isEqualTo("성함");
		assertThat(form.get("fields").get(1).get("originalLabel").asString()).isEqualTo("이름");
		assertThat(form.get("fields").get(1).get("required").asBoolean()).isTrue();
		assertThat(form.get("fields").get(2).get("kind").asString()).isEqualTo("NAME");
		assertThat(form.get("completionMessage").asString()).isEqualTo("감사합니다.");
		assertThat(form.get("resourceUrl").asString()).isEqualTo("https://example.com/guide?a=1");
		assertThat(form.get("privacyPurpose").asString()).isEqualTo("가이드 제공");
		assertThat(form.get("retentionMonths").asInt()).isEqualTo(6);
		assertThat(form.get("marketingEnabled").asBoolean()).isFalse();

		settings.put("resourceUrl", "");
		assertThat(client.put(path + "/form", settings).body().get("resourceUrl").isNull()).isTrue();
	}

	@Test
	@DisplayName("잘못된 설정은 저장하지 않고 400")
	void rejectsInvalidForm() {
		String path = campaign("잘못된 설정");

		for (String url : List.of("javascript:alert(1)", "example.com/guide", "https://", "https://a b")) {
			Map<String, Object> settings = settings(path);
			settings.put("resourceUrl", url);
			Response response = client.put(path + "/form", settings);
			assertThat(response.status()).as(url).isEqualTo(400);
			assertThat(response.body().get("fieldErrors").has("resourceUrl")).isTrue();
		}
		Map<String, Object> retention = settings(path);
		retention.put("retentionMonths", 24);
		assertThat(client.put(path + "/form", retention).status()).isEqualTo(400);

		Map<String, Object> label = settings(path);
		field(label, 1).put("label", " ");
		assertThat(client.put(path + "/form", label).body().get("fieldErrors").get("fields[1].label").asString())
			.isEqualTo("표시 이름을 입력해 주세요.");

		Map<String, Object> twoEmails = settings(path);
		field(twoEmails, 2).put("kind", "EMAIL");
		assertThat(client.put(path + "/form", twoEmails).body().get("message").asString()).contains("각각 한 칸");

		Map<String, Object> choice = settings(path);
		field(choice, 3).put("kind", "PHONE");
		assertThat(client.put(path + "/form", choice).body().get("message").asString()).contains("선택하는 칸");

		Map<String, Object> unknown = settings(path);
		field(unknown, 0).put("key", "other");
		assertThat(client.put(path + "/form", unknown).body().get("message").asString()).contains("새로고침");
		assertThat(client.get(path + "/form").body().get("fields").get(0).get("kind").asString()).isEqualTo("EMAIL");
	}

	@Test
	@DisplayName("이메일이나 연락처가 필수가 아니면 공개할 수 없고, 공개 중에는 필수를 끌 수 없음")
	void requiresContact() {
		String path = campaign("연락 수단");
		Map<String, Object> settings = settings(path);
		field(settings, 0).put("required", false);
		assertThat(client.put(path + "/form", settings).status()).isEqualTo(200);

		Response rejected = status(path, "OPEN");
		assertThat(rejected.status()).isEqualTo(409);
		assertThat(rejected.body().get("code").asString()).isEqualTo("CONTACT_REQUIRED");
		assertThat(client.get(path).body().get("status").asString()).isEqualTo("DRAFT");

		field(settings, 0).put("required", true);
		client.put(path + "/form", settings);
		assertThat(status(path, "OPEN").body().get("status").asString()).isEqualTo("OPEN");
		field(settings, 0).put("required", false);
		assertThat(client.put(path + "/form", settings).status()).isEqualTo(409);
		assertThat(client.get(path + "/form").body().get("fields").get(0).get("required").asBoolean()).isTrue();
	}

	@Test
	@DisplayName("제목, 설명, 버튼 문구는 캠페인마다 저장하고, 비우면 원래 문구로 돌아가며, 공개한 뒤에도 바꿀 수 있음")
	void changesTexts() {
		templateId = template("문구용 양식", """
				<h1 data-edit="title">원래<br>제목</h1><form><input type="email" name="email" required>
				<button data-edit="button">받기</button></form>""");
		String path = campaign("문구 변경");
		String other = campaign("문구 그대로");
		JsonNode before = client.get(path + "/form").body();
		assertThat(before.get("texts").get("title").isNull()).isTrue();
		assertThat(before.get("originalTexts").get("title").asString()).isEqualTo("원래\n제목");
		assertThat(before.get("originalTexts").get("description").isNull()).isTrue();

		Map<String, Object> settings = settings(path);
		settings.put("texts", Map.of("title", " 새 제목\r\n<b>둘째 줄</b> ", "button", " 지금\n받기 "));
		status(path, "OPEN");
		JsonNode texts = client.put(path + "/form", settings).body().get("texts");
		assertThat(texts.get("title").asString()).isEqualTo("새 제목\n<b>둘째 줄</b>");
		assertThat(texts.get("description").isNull()).isTrue();
		assertThat(texts.get("button").asString()).isEqualTo("지금 받기");

		// 방문자 화면에는 바꾼 문구를 전달하고, 원본 HTML과 다른 캠페인은 유지
		String code = client.post(path + "/links", Map.of("channel", "X")).body().get("code").asString();
		ApiClient visitor = new ApiClient(port, "198.51.200.70");
		assertThat(visitor.get("/api/public/forms/" + code).body().get("texts").get("button").asString()).isEqualTo("지금 받기");
		assertThat(visitor.get("/api/public/forms/" + code + "/html").raw().body()).contains("원래<br>제목").doesNotContain("새 제목");
		assertThat(client.get(other + "/form").body().get("texts").get("title").isNull()).isTrue();

		settings.put("texts", Map.of("title", "  "));
		JsonNode cleared = client.put(path + "/form", settings).body().get("texts");
		assertThat(cleared.get("title").isNull()).isTrue();
		assertThat(cleared.get("button").isNull()).isTrue();
	}

	@Test
	@DisplayName("문구가 길면 항목별 이유와 함께 거절하고 이전 문구를 유지")
	void rejectsLongTexts() {
		String path = campaign("긴 문구");
		Map<String, Object> settings = settings(path);
		settings.put("texts", Map.of("title", "가".repeat(100), "description", "가".repeat(300), "button", "가".repeat(30)));
		assertThat(client.put(path + "/form", settings).status()).isEqualTo(200);

		settings.put("texts", Map.of("title", "나".repeat(101), "description", "나".repeat(301), "button", "나".repeat(31)));
		Response rejected = client.put(path + "/form", settings);
		assertThat(rejected.status()).isEqualTo(400);
		assertThat(rejected.body().get("fieldErrors").get("texts.title").asString()).contains("100자");
		assertThat(rejected.body().get("fieldErrors").get("texts.description").asString()).contains("300자");
		assertThat(rejected.body().get("fieldErrors").get("texts.button").asString()).contains("30자");
		assertThat(client.get(path + "/form").body().get("texts").get("title").asString()).isEqualTo("가".repeat(100));
	}

	@Test
	@DisplayName("공개, 중지, 다시 공개할 수 있고 준비 중으로는 돌아가지 않음")
	void changesStatus() {
		String path = campaign("상태 변경");
		assertThat(status(path, "CLOSED").status()).isEqualTo(409);
		assertThat(status(path, "OPEN").body().get("published").asBoolean()).isTrue();
		assertThat(status(path, "CLOSED").body().get("status").asString()).isEqualTo("CLOSED");
		assertThat(status(path, "DRAFT").status()).isEqualTo(409);
		assertThat(status(path, "OPEN").body().get("status").asString()).isEqualTo("OPEN");
		assertThat(status(path, "WRONG").status()).isEqualTo(400);
	}

	@Test
	@DisplayName("공개하기 전에는 템플릿을 변경할 수 있고, 입력칸은 새로 만들고 다른 설정은 유지")
	void changesTemplate() {
		String path = campaign("템플릿 변경");
		Map<String, Object> settings = settings(path);
		settings.put("completionMessage", "유지할 문구");
		settings.put("texts", Map.of("title", "유지할 제목"));
		client.put(path + "/form", settings);
		long other = template("다른 양식",
				"<form><input type=\"tel\" name=\"phone\" required><input type=\"email\" name=\"email\"></form>");

		Response changed = client.put(path + "/template", Map.of("templateId", other));

		assertThat(changed.status()).isEqualTo(200);
		JsonNode form = client.get(path + "/form").body();
		assertThat(form.get("templateName").asString()).isEqualTo("다른 양식");
		assertThat(form.get("fields").size()).isEqualTo(2);
		assertThat(form.get("fields").get(0).get("key").asString()).isEqualTo("phone");
		assertThat(form.get("completionMessage").asString()).isEqualTo("유지할 문구");
		assertThat(form.get("texts").get("title").asString()).isEqualTo("유지할 제목");
	}

	@Test
	@DisplayName("한 번 공개하면 중지해도 HTML과 입력칸 종류를 바꿀 수 없고, 표시 이름은 바꿀 수 있음")
	void locksAfterPublish() {
		String path = campaign("공개 후 고정");
		status(path, "OPEN");
		status(path, "CLOSED");

		Response template = client.put(path + "/template", Map.of("templateId", templateId));
		assertThat(template.status()).isEqualTo(409);
		assertThat(template.body().get("code").asString()).isEqualTo("ALREADY_PUBLISHED");

		Map<String, Object> settings = settings(path);
		field(settings, 1).put("kind", "ETC");
		assertThat(client.put(path + "/form", settings).body().get("code").asString()).isEqualTo("KIND_LOCKED");
		field(settings, 1).putAll(Map.of("kind", "NAME", "label", "성함"));
		assertThat(client.put(path + "/form", settings).status()).isEqualTo(200);
	}

	@Test
	@DisplayName("배포 링크는 채널마다 하나이며, 다시 만들면 있던 링크로 응답")
	void createsLinks() {
		String path = campaign("링크") + "/links";
		assertThat(client.get(path).body().size()).isZero();

		Response youtube = client.post(path, Map.of("channel", "YOUTUBE"));
		Response instagram = client.post(path, Map.of("channel", "INSTAGRAM"));
		Response again = client.post(path, Map.of("channel", "YOUTUBE"));

		assertThat(youtube.status()).isEqualTo(201);
		assertThat(youtube.body().get("path").asString()).matches("/f/[0-9A-Za-z]{10}");
		assertThat(again.status()).isEqualTo(200);
		assertThat(code(again)).isEqualTo(code(youtube)).isNotEqualTo(code(instagram));
		assertThat(client.get(path).body().size()).isEqualTo(2);
		assertThat(client.get(path).body().get(0).get("channel").asString()).isEqualTo("INSTAGRAM");
		assertThat(client.post(path, Map.of("channel", "FACEBOOK")).status()).isEqualTo(400);
		assertThat(client.post(path, Map.of()).status()).isEqualTo(400);
	}

	@Test
	@DisplayName("같은 채널의 링크를 동시에 만들어도 하나만 저장")
	void createsOneLinkConcurrently() throws Exception {
		String path = campaign("동시 링크") + "/links";
		Callable<Response> request = () -> client.post(path, Map.of("channel", "X"));

		try (ExecutorService executor = Executors.newFixedThreadPool(8)) {
			var responses = executor.invokeAll(java.util.Collections.nCopies(8, request));
			List<Integer> statuses = new ArrayList<>();
			for (var response : responses) {
				statuses.add(response.get().status());
			}
			assertThat(statuses).containsOnly(200, 201).containsOnlyOnce(201);
		}
		assertThat(client.get(path).body().size()).isEqualTo(1);
	}

	@Test
	@DisplayName("없는 캠페인은 404, 로그인하지 않으면 401")
	void missingOrAnonymous() {
		String missing = CAMPAIGNS + "/999999999";
		assertThat(client.get(missing).status()).isEqualTo(404);
		assertThat(client.get(missing + "/form").status()).isEqualTo(404);
		assertThat(client.get(missing + "/links").status()).isEqualTo(404);
		assertThat(client.post(missing + "/links", Map.of("channel", "X")).status()).isEqualTo(404);
		assertThat(status(missing, "OPEN").status()).isEqualTo(404);

		String path = campaign("로그인 확인");
		ApiClient anonymous = new ApiClient(port, "203.0.113.71");
		assertThat(anonymous.get(CAMPAIGNS).status()).isEqualTo(401);
		assertThat(anonymous.get(path + "/form").status()).isEqualTo(401);
		assertThat(anonymous.post(path + "/links", Map.of("channel", "X")).status()).isEqualTo(401);
	}

}
