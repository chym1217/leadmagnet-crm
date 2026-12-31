package com.leadmagnet.crm.publicform;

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
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;

/** 배포 링크로 들어온 방문부터 신청자 명단까지 */
@IntegrationTest
@ExtendWith(OutputCaptureExtension.class)
class PublicFormApiTest {

	private static final String CAMPAIGNS = "/api/admin/campaigns";
	/** 신청 횟수 제한에 걸리지 않도록 방문자마다 다른 IP 사용 */
	private static final AtomicInteger IP = new AtomicInteger();

	@LocalServerPort
	private int port;

	@Autowired
	private JdbcClient jdbc;

	private ApiClient admin;
	private ApiClient visitor;
	private String campaign;
	private String form;

	@BeforeEach
	void prepare() {
		admin = new ApiClient(port, "203.0.113.90");
		assertThat(admin.login("tester", "test-password").status()).isEqualTo(200);
		visitor = visitor();
		String html = """
				<form><label>이메일<input type="email" name="email" required></label>
				<label>이름<input name="name"></label><label>연락처<input type="tel" name="phone"></label>
				<label>나이<input type="number" name="age"></label>
				<label>주제<select name="topic"><option value="">선택</option><option value="p">기획</option><option value="e">편집</option></select></label>
				<fieldset><legend>관심</legend><label><input type="checkbox" name="like" value="1">책</label>
				<label><input type="checkbox" name="like" value="2">영상</label></fieldset>
				<label>메모<textarea name="memo"></textarea></label><button>받기</button></form>""";
		long template = admin.upload("/api/admin/templates", "form.html", html.getBytes(StandardCharsets.UTF_8), "신청용 양식")
			.body()
			.get("id")
			.asLong();
		campaign = CAMPAIGNS + "/"
				+ admin.post(CAMPAIGNS, Map.of("name", "신청 테스트", "templateId", template)).body().get("id").asLong();
		form = link("INSTAGRAM");
		status("OPEN");
	}

	private ApiClient visitor() {
		int number = IP.incrementAndGet();
		return new ApiClient(port, "198.51." + number / 250 + "." + (number % 250 + 1));
	}

	private String link(String channel) {
		return "/api/public/forms/" + admin.post(campaign + "/links", Map.of("channel", channel)).body().get("code").asString();
	}

	private void status(String status) {
		assertThat(admin.patch(campaign + "/form/status", Map.of("status", status)).status()).isEqualTo(200);
	}

	private Map<String, Object> body(Map<String, List<String>> answers) {
		return new HashMap<>(Map.of("answers", answers, "privacyAgreed", true, "marketingAgreed", false, "consentVersion",
				visitor.get(form).body().get("consentVersion").asString()));
	}

	private Response submit(Map<String, List<String>> answers) {
		return visitor.postWithoutCsrf(form + "/submissions", body(answers));
	}

	private JsonNode leads(String query) {
		Response response = admin.get(campaign + "/leads" + query);
		assertThat(response.status()).isEqualTo(200);
		return response.body();
	}

	private long visits() {
		return jdbc.sql("""
				SELECT COUNT(*) FROM visits v JOIN links l ON l.id = v.link_id JOIN forms f ON f.id = l.form_id
				WHERE f.campaign_id = :id
				""").param("id", campaign.substring(CAMPAIGNS.length() + 1)).query(Long.class).single();
	}

	private static String error(Response response, String key) {
		assertThat(response.status()).isEqualTo(400);
		return response.body().get("fieldErrors").get(key).asString();
	}

	@Test
	@DisplayName("신청하면 답변, 채널, 동의한 문구를 저장하고 자료 링크를 응답")
	void submits() {
		JsonNode info = visitor.get(form).body();
		assertThat(info.get("retention").asString()).isEqualTo("1년");
		assertThat(info.toString()).doesNotContain("신청 테스트", "completionMessage", "resourceUrl");

		Map<String, Object> body = body(Map.of("email", List.of(" Hong@Example.com "), "name", List.of("홍길동"), "phone",
				List.of("+82 10-1234-5678"), "age", List.of("30"), "topic", List.of("e"), "like", List.of("1", "2"), "memo",
				List.of("<b>안녕</b>")));
		body.put("marketingAgreed", true);
		Response submitted = visitor.postWithoutCsrf(form + "/submissions", body);
		assertThat(submitted.status()).isEqualTo(201);
		assertThat(submitted.body().get("alreadySubmitted").asBoolean()).isFalse();
		assertThat(submitted.body().get("completionMessage").asString()).isEqualTo("신청해 주셔서 감사합니다.");

		JsonNode item = leads("").get("items").get(0);
		assertThat(item.get("email").asString()).isEqualTo("hong@example.com");
		assertThat(item.get("phone").asString()).isEqualTo("01012345678");
		assertThat(item.get("channel").asString()).isEqualTo("INSTAGRAM");
		assertThat(item.get("marketingAgreed").asBoolean()).isTrue();
		assertThat(item.get("answers").size()).isEqualTo(4);
		assertThat(item.get("answers").get(1).get("label").asString()).isEqualTo("주제");
		assertThat(item.get("answers").get(1).get("values").toString()).isEqualTo("[\"편집\"]");
		JsonNode lead = admin.get("/api/admin/leads/" + item.get("id").asLong()).body();
		assertThat(lead.get("answers").get(0).get("values").toString()).isEqualTo("[\"hong@example.com\"]");
		assertThat(lead.get("answers").get(4).get("values").toString()).isEqualTo("[\"편집\"]");
		assertThat(lead.get("answers").get(5).get("values").toString()).isEqualTo("[\"책\",\"영상\"]");
		assertThat(lead.get("answers").get(6).get("values").get(0).asString()).isEqualTo("<b>안녕</b>");
		assertThat(lead.get("consentText").asString()).contains("목적: 무료 자료 제공 및 안내", "항목: 이메일, 이름", "보유 기간: 1년", "광고성");
		assertThat(lead.get("marketingAgreed").asBoolean()).isTrue();
	}

	@Test
	@DisplayName("잘못된 값은 항목별 이유와 함께 거절하고 저장하지 않음")
	void rejectsInvalidAnswers() {
		assertThat(error(submit(Map.of("name", List.of("홍길동"))), "email")).isEqualTo("입력해 주세요.");
		Response invalid = submit(Map.of("email", List.of("hong"), "phone", List.of("전화번호"), "age", List.of("서른"), "topic",
				List.of("없는 보기"), "like", List.of("1", "3"), "memo", List.of("가".repeat(2001)), "name", List.of("가".repeat(101))));
		assertThat(error(invalid, "email")).contains("이메일 형식");
		assertThat(error(invalid, "phone")).contains("연락처 형식");
		assertThat(error(invalid, "age")).isEqualTo("숫자로 입력해 주세요.");
		assertThat(error(invalid, "topic")).isEqualTo("보기에 있는 항목을 선택해 주세요.");
		assertThat(error(invalid, "like")).isEqualTo("보기에 있는 항목을 선택해 주세요.");
		assertThat(error(invalid, "memo")).isEqualTo("2000자까지 입력할 수 있습니다.");
		assertThat(error(invalid, "name")).isEqualTo("100자까지 입력할 수 있습니다.");
		assertThat(error(submit(Map.of("email", List.of("a@example.com", "b@example.com"))), "email")).isEqualTo("하나만 입력해 주세요.");
		assertThat(submit(Map.of("email", List.of("a@example.com"), "admin", List.of("1"))).status()).isEqualTo(400);
		assertThat(visitor.postWithoutCsrf(form + "/submissions", Map.of()).status()).isEqualTo(400);
		assertThat(leads("").get("total").asLong()).isZero();
	}

	@Test
	@DisplayName("동의하지 않았거나, 화면을 연 뒤 동의 문구가 바뀌면 저장하지 않음")
	void requiresConsent() {
		Map<String, Object> body = body(Map.of("email", List.of("consent@example.com")));
		body.put("privacyAgreed", false);
		assertThat(visitor.postWithoutCsrf(form + "/submissions", body).body().get("code").asString()).isEqualTo("PRIVACY_REQUIRED");
		body.put("privacyAgreed", true);
		body.put("consentVersion", "0000000000000000");
		Response changed = visitor.postWithoutCsrf(form + "/submissions", body);
		assertThat(changed.status()).isEqualTo(409);
		assertThat(changed.body().get("code").asString()).isEqualTo("CONSENT_CHANGED");
		assertThat(leads("").get("total").asLong()).isZero();
	}

	@Test
	@DisplayName("같은 이메일이나 연락처로 다시 신청하면 저장하지 않고, 로그에 개인정보를 남기지 않음")
	void rejectsDuplicates(CapturedOutput output) {
		assertThat(submit(Map.of("email", List.of("dup@example.com"), "phone", List.of("010-9999-8888"))).status()).isEqualTo(201);
		Response sameEmail = submit(Map.of("email", List.of("DUP@example.com")));
		assertThat(sameEmail.status()).isEqualTo(200);
		assertThat(sameEmail.body().get("alreadySubmitted").asBoolean()).isTrue();
		assertThat(submit(Map.of("email", List.of("other@example.com"), "phone", List.of("01099998888"))).status()).isEqualTo(200);
		submit(Map.of("email", List.of("wrong-dup@")));
		assertThat(leads("").get("total").asLong()).isEqualTo(1);
		assertThat(output.getAll()).doesNotContainIgnoringCase("dup@example.com").doesNotContain("99998888", "wrong-dup");
	}

	@Test
	@DisplayName("같은 이메일로 동시에 신청해도 한 건만 저장")
	void savesOnceConcurrently() throws Exception {
		Map<String, Object> body = body(Map.of("email", List.of("same@example.com")));
		List<Callable<Integer>> requests = new ArrayList<>();
		for (int i = 0; i < 8; i++) {
			ApiClient client = visitor();
			requests.add(() -> client.postWithoutCsrf(form + "/submissions", body).status());
		}
		List<Integer> statuses = new ArrayList<>();
		try (ExecutorService executor = Executors.newFixedThreadPool(8)) {
			for (var result : executor.invokeAll(requests)) {
				statuses.add(result.get());
			}
		}
		assertThat(statuses).containsOnly(200, 201).containsOnlyOnce(201);
		assertThat(leads("").get("total").asLong()).isEqualTo(1);
	}

	@Test
	@DisplayName("30분 안에 다시 열면 같은 방문, 30분이 지나거나 다른 링크로 열면 새 방문. 운영자가 연 것은 제외")
	void recordsVisits() {
		for (int i = 0; i < 3; i++) {
			assertThat(visitor.postWithoutCsrf(form + "/visits", Map.of()).status()).isEqualTo(204);
		}
		assertThat(visits()).isEqualTo(1);
		assertThat(admin.post(form + "/visits", Map.of()).status()).isEqualTo(204);
		assertThat(visits()).isEqualTo(1);

		jdbc.sql("UPDATE visits SET last_seen_at = last_seen_at - INTERVAL 31 MINUTE").update();
		visitor.postWithoutCsrf(form + "/visits", Map.of());
		assertThat(visits()).isEqualTo(2);
		visitor.postWithoutCsrf(link("YOUTUBE") + "/visits", Map.of());
		assertThat(visits()).isEqualTo(3);
		visitor().postWithoutCsrf(form + "/visits", Map.of());
		assertThat(visits()).isEqualTo(4);
		// 신청은 새 방문을 만들지 않고, 방문 기록이 없던 사람만 추가
		submit(Map.of("email", List.of("visit@example.com")));
		assertThat(visits()).isEqualTo(4);
	}

	@Test
	@DisplayName("동시에 여러 번 열어도 한 번만 기록")
	void recordsOnceConcurrently() throws Exception {
		visitor.postWithoutCsrf(form + "/visits", Map.of());
		jdbc.sql("UPDATE visits SET last_seen_at = last_seen_at - INTERVAL 31 MINUTE").update();
		try (ExecutorService executor = Executors.newFixedThreadPool(8)) {
			executor.invokeAll(java.util.Collections.nCopies(8, () -> visitor.postWithoutCsrf(form + "/visits", Map.of())));
		}
		assertThat(visits()).isEqualTo(2);
	}

	@Test
	@DisplayName("여러 링크에 방문자가 동시에 들어와도 오류 없이 모두 기록")
	void recordsVisitsToManyLinksConcurrently() throws Exception {
		List<String> forms = List.of(form, link("X"), link("YOUTUBE"), link("THREADS"));
		List<Callable<Integer>> requests = new ArrayList<>();
		for (int i = 0; i < 40; i++) {
			ApiClient client = visitor();
			String path = forms.get(i % forms.size()) + "/visits";
			requests.add(() -> client.postWithoutCsrf(path, Map.of()).status());
		}
		List<Integer> statuses = new ArrayList<>();
		try (ExecutorService executor = Executors.newFixedThreadPool(16)) {
			for (var result : executor.invokeAll(requests)) {
				statuses.add(result.get());
			}
		}
		assertThat(statuses).containsOnly(204);
		assertThat(visits()).isEqualTo(40);
	}

	@Test
	@DisplayName("없는 링크, 준비 중이거나 중지한 폼은 정보, HTML, 방문, 신청을 모두 404로 거절")
	void hidesClosedForm() {
		Map<String, Object> body = body(Map.of("email", List.of("closed@example.com")));
		status("CLOSED");
		for (String path : List.of(form, "/api/public/forms/AAAAAAAAAA", "/api/public/forms/%EA%B0%80%EB%82%98", "/api/public/forms/%F0%9F%98%80",
				"/api/public/forms/" + "A".repeat(300))) {
			assertThat(visitor.get(path).body().get("code").asString()).isEqualTo("FORM_NOT_AVAILABLE");
			assertThat(visitor.get(path + "/html").status()).isEqualTo(404);
			assertThat(visitor.postWithoutCsrf(path + "/visits", Map.of()).status()).isEqualTo(404);
			assertThat(visitor.postWithoutCsrf(path + "/submissions", body).status()).isEqualTo(404);
		}
		assertThat(visits()).isZero();
	}

	@Test
	@DisplayName("공개 폼 HTML은 관리자 미리보기와 같은 격리로 응답")
	void isolatesHtml() {
		Response html = visitor.get(form + "/html");
		JsonNode detail = admin.get(campaign).body();
		Response preview = admin.get("/api/admin/templates/" + detail.get("templateId").asLong() + "/preview?form=true");
		assertThat(html.status()).isEqualTo(200);
		assertThat(html.raw().body()).isEqualTo(preview.raw().body());
		for (String header : List.of("Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy")) {
			assertThat(html.raw().headers().allValues(header)).isNotEmpty().isEqualTo(preview.raw().headers().allValues(header));
		}
		assertThat(html.raw().headers().firstValue("Content-Security-Policy").orElse("")).contains("sandbox allow-scripts")
			.doesNotContain("allow-same-origin");
	}

	@Test
	@DisplayName("같은 IP에서 1분에 10번을 넘게 신청하면 429")
	void limitsSubmissions() {
		for (int i = 0; i < 10; i++) {
			assertThat(submit(Map.of()).status()).isEqualTo(400);
		}
		Response limited = submit(Map.of("email", List.of("limit@example.com")));
		assertThat(limited.status()).isEqualTo(429);
		assertThat(limited.raw().headers().firstValue("Retry-After")).isPresent();
		assertThat(leads("").get("total").asLong()).isZero();
	}

	@Test
	@DisplayName("신청자 명단은 이름, 이메일, 연락처로 찾고 채널로 거름. 로그인하지 않으면 볼 수 없음")
	void listsLeads() {
		submit(Map.of("email", List.of("kim@example.com"), "name", List.of("김하나"), "phone", List.of("010-1111-2222")));
		form = link("X");
		submit(Map.of("email", List.of("lee@example.com"), "name", List.of("이두리")));

		assertThat(leads("").get("total").asLong()).isEqualTo(2);
		assertThat(leads("").get("items").get(0).get("name").asString()).isEqualTo("이두리");
		assertThat(leads("?q=" + java.net.URLEncoder.encode("하나", StandardCharsets.UTF_8)).get("total").asLong()).isEqualTo(1);
		assertThat(leads("?q=1111-22").get("items").get(0).get("email").asString()).isEqualTo("kim@example.com");
		assertThat(leads("?q=LEE@").get("total").asLong()).isEqualTo(1);
		assertThat(leads("?q=%25").get("total").asLong()).isZero();
		assertThat(leads("?q=example&searchBy=EMAIL").get("total").asLong()).isEqualTo(2);
		assertThat(leads("?q=example&searchBy=NAME").get("total").asLong()).isZero();
		assertThat(leads("?q=1111&searchBy=PHONE").get("total").asLong()).isEqualTo(1);
		assertThat(leads("?q=1111&searchBy=EMAIL").get("total").asLong()).isZero();
		assertThat(leads("?marketing=true").get("total").asLong()).isZero();
		assertThat(leads("?marketing=false&channel=X").get("total").asLong()).isEqualTo(1);
		assertThat(leads("?channel=INSTAGRAM,X").get("total").asLong()).isEqualTo(2);
		assertThat(leads("?channel=X,THREADS").get("total").asLong()).isEqualTo(1);
		assertThat(leads("?channel=YOUTUBE,THREADS").get("total").asLong()).isZero();
		// 채널별 인원수는 검색어를 따르고, 고른 채널과는 관계없음
		assertThat(leads("?channel=THREADS").get("channelCounts").toString())
			.isEqualTo("{\"INSTAGRAM\":1,\"X\":1,\"YOUTUBE\":0,\"THREADS\":0}");
		assertThat(leads("?q=kim").get("channelCounts").toString())
			.isEqualTo("{\"INSTAGRAM\":1,\"X\":0,\"YOUTUBE\":0,\"THREADS\":0}");
		assertThat(leads("?channel=").get("total").asLong()).isEqualTo(2);
		assertThat(admin.get(campaign + "/leads?searchBy=MEMO").status()).isEqualTo(400);
		assertThat(leads("?channel=X").get("items").get(0).get("email").asString()).isEqualTo("lee@example.com");
		assertThat(admin.get(campaign + "/leads?size=10").status()).isEqualTo(400);
		assertThat(admin.get(campaign + "/leads?channel=TIKTOK").status()).isEqualTo(400);
		assertThat(admin.get(CAMPAIGNS + "/999999999/leads").status()).isEqualTo(404);
		assertThat(admin.get("/api/admin/leads/999999999").status()).isEqualTo(404);
		long id = leads("").get("items").get(0).get("id").asLong();
		assertThat(visitor.get(campaign + "/leads").status()).isEqualTo(401);
		assertThat(visitor.get("/api/admin/leads/" + id).status()).isEqualTo(401);
	}

}
