package com.leadmagnet.crm.campaign;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.leadmagnet.crm.ApiClient;
import com.leadmagnet.crm.ApiClient.Response;
import com.leadmagnet.crm.IntegrationTest;
import com.leadmagnet.crm.template.TemplateService;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

/** 캠페인과 템플릿 삭제. 다른 요청과 겹치는 경우는 잠금으로 순서를 고정해 확인 */
@IntegrationTest
class DeletionApiTest {

	private static final String CAMPAIGNS = "/api/admin/campaigns";
	private static final String TEMPLATES = "/api/admin/templates";
	private static final AtomicInteger IP = new AtomicInteger();

	@LocalServerPort
	private int port;

	@Autowired
	private JdbcClient jdbc;

	@Autowired
	private TransactionTemplate transaction;

	@Autowired
	private CampaignRemover remover;

	@Autowired
	private CampaignService campaigns;

	@Autowired
	private TemplateService templates;

	private final ExecutorService executor = Executors.newFixedThreadPool(8);
	private ApiClient admin;
	private long templateId;
	private long campaignId;
	private long formId;
	private String campaign;
	private String template;
	private String form;

	@BeforeEach
	void prepare() {
		admin = new ApiClient(port, "203.0.113.120");
		assertThat(admin.login("tester", "test-password").status()).isEqualTo(200);
		String html = "<form><input type=\"email\" name=\"email\" required><button>받기</button></form>";
		templateId = admin.upload(TEMPLATES, "form.html", html.getBytes(StandardCharsets.UTF_8), "삭제용 양식")
			.body()
			.get("id")
			.asLong();
		template = TEMPLATES + "/" + templateId;
		newCampaign();
	}

	@AfterEach
	void stop() {
		executor.shutdownNow();
	}

	private void newCampaign() {
		campaignId = admin.post(CAMPAIGNS, Map.of("name", "삭제 테스트", "templateId", templateId)).body().get("id").asLong();
		campaign = CAMPAIGNS + "/" + campaignId;
		formId = jdbc.sql("SELECT id FROM forms WHERE campaign_id = :id").param("id", campaignId).query(Long.class).single();
		form = "/api/public/forms/" + admin.post(campaign + "/links", Map.of("channel", "X")).body().get("code").asString();
	}

	private void status(String status) {
		assertThat(admin.patch(campaign + "/form/status", Map.of("status", status)).status()).isEqualTo(200);
	}

	private ApiClient visitor() {
		return new ApiClient(port, "198.51.210." + IP.incrementAndGet());
	}

	private Callable<Response> submission(String email) {
		ApiClient visitor = visitor();
		String version = visitor.get(form).body().get("consentVersion").asString();
		return () -> visitor.postWithoutCsrf(form + "/submissions", Map.of("answers", Map.of("email", List.of(email)),
				"privacyAgreed", true, "marketingAgreed", false, "consentVersion", version));
	}

	private long count(String table, String column, long id) {
		return jdbc.sql("SELECT COUNT(*) FROM " + table + " WHERE " + column + " = :id").param("id", id).query(Long.class).single();
	}

	private static void assertError(Response response, int status, String code, String message) {
		assertThat(response.status()).isEqualTo(status);
		assertThat(response.body().get("code").asString()).isEqualTo(code);
		assertThat(response.body().get("message").asString()).contains(message);
	}

	/** 잠금을 기다리는 중인지 확인 */
	private static void assertWaiting(Future<Response> request) {
		assertThatThrownBy(() -> request.get(700, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
	}

	@Test
	@DisplayName("신청자가 없는 캠페인을 삭제하면 폼, 입력칸, 링크, 방문 기록도 삭제되고 다른 캠페인은 유지")
	void deletesCampaign() {
		long firstForm = formId;
		String first = campaign;
		String firstLink = form;
		status("OPEN");
		assertThat(visitor().postWithoutCsrf(form + "/visits", Map.of()).status()).isEqualTo(204);
		long linkId = jdbc.sql("SELECT id FROM links WHERE form_id = :id").param("id", formId).query(Long.class).single();
		assertThat(count("visits", "link_id", linkId)).isEqualTo(1);
		status("CLOSED");
		newCampaign();
		status("OPEN");
		assertThat(visitor().postWithoutCsrf(form + "/visits", Map.of()).status()).isEqualTo(204);

		assertThat(admin.delete(first).status()).isEqualTo(204);

		assertThat(admin.get(first).status()).isEqualTo(404);
		assertThat(count("forms", "id", firstForm)).isZero();
		assertThat(count("form_fields", "form_id", firstForm)).isZero();
		assertThat(count("links", "form_id", firstForm)).isZero();
		assertThat(count("visits", "link_id", linkId)).isZero();
		assertError(visitor().get(firstLink), 404, "FORM_NOT_AVAILABLE", "지금은 신청할 수 없습니다");
		assertThat(admin.get(campaign).status()).isEqualTo(200);
		assertThat(jdbc.sql("SELECT COUNT(*) FROM visits v JOIN links l ON l.id = v.link_id WHERE l.form_id = :id")
			.param("id", formId).query(Long.class).single()).isEqualTo(1);
		assertThat(admin.get(template).status()).isEqualTo(200);
	}

	@Test
	@DisplayName("공개 중이거나 신청자가 있는 캠페인은 삭제할 수 없고 데이터도 그대로 유지")
	void keepsCampaignInUse() throws Exception {
		status("OPEN");
		assertError(admin.delete(campaign), 409, "CAMPAIGN_IN_USE", "공개 중이거나 신청자가 있는");

		assertThat(submission("keep@example.com").call().status()).isEqualTo(201);
		assertThat(admin.get(campaign).body().get("leadCount").asLong()).isEqualTo(1);
		assertError(admin.delete(campaign), 409, "CAMPAIGN_IN_USE", "공개 중이거나 신청자가 있는");
		status("CLOSED");
		assertError(admin.delete(campaign), 409, "CAMPAIGN_IN_USE", "공개 중이거나 신청자가 있는");

		assertThat(count("leads", "form_id", formId)).isEqualTo(1);
		assertThat(count("links", "form_id", formId)).isEqualTo(1);
		assertThat(count("form_fields", "form_id", formId)).isEqualTo(1);
	}

	@Test
	@DisplayName("템플릿은 사용하는 캠페인이 없을 때만 삭제. 준비 중인 캠페인도 사용 중으로 셈")
	void deletesUnusedTemplate() {
		assertError(admin.delete(template), 409, "TEMPLATE_IN_USE", "사용 중인 템플릿");
		admin.patch(template, Map.of("active", false));
		assertThat(admin.delete(template).status()).isEqualTo(409);

		assertThat(admin.delete(campaign).status()).isEqualTo(204);
		assertThat(admin.delete(template).status()).isEqualTo(204);
		assertThat(admin.get(template).status()).isEqualTo(404);
	}

	@Test
	@DisplayName("없는 대상은 404, 로그인하지 않으면 401이고 삭제되지 않음")
	void missingOrAnonymous() {
		assertThat(admin.delete(CAMPAIGNS + "/999999999").status()).isEqualTo(404);
		assertThat(admin.delete(TEMPLATES + "/999999999").status()).isEqualTo(404);

		ApiClient anonymous = new ApiClient(port, "203.0.113.121");
		assertThat(anonymous.delete(campaign).status()).isEqualTo(401);
		assertThat(anonymous.delete(template).status()).isEqualTo(401);
		assertThat(admin.get(campaign).status()).isEqualTo(200);
	}

	@Test
	@DisplayName("신청이 먼저 저장되는 중이면 기다린 뒤 삭제를 거절")
	void waitsForSubmission() throws Exception {
		status("OPEN");
		status("CLOSED");
		Future<Response> deletion = transaction.execute(tx -> {
			jdbc.sql("""
					INSERT INTO leads (form_id, link_id, visitor_id, email, answers, consented_at, consent_text, created_at)
					SELECT form_id, id, UUID(), 'first@example.com', '[]', NOW(), '동의', NOW() FROM links WHERE form_id = :id
					""").param("id", formId).update();
			Future<Response> request = executor.submit(() -> admin.delete(campaign));
			assertWaiting(request);
			return request;
		});

		assertError(deletion.get(), 409, "CAMPAIGN_IN_USE", "공개 중이거나 신청자가 있는");
		assertThat(count("leads", "form_id", formId)).isEqualTo(1);
	}

	@Test
	@DisplayName("신청이나 방문을 처리하는 중에 캠페인이 삭제되면 서버 오류가 아니라 신청할 수 없다고 응답")
	void rejectsRequestsAfterDeletion() throws Exception {
		// 폼이 잠기면 신청은 저장 단계에서, 링크가 잠기면 방문 기록 단계에서 대기
		for (String lock : List.of("SELECT id FROM forms WHERE id = :id FOR UPDATE", "SELECT id FROM links WHERE form_id = :id FOR UPDATE")) {
			newCampaign();
			status("OPEN");
			Callable<Response> submission = submission("late@example.com");
			ApiClient visitor = visitor();
			boolean linkLocked = lock.contains("links");
			List<Future<Response>> requests = transaction.execute(tx -> {
				jdbc.sql(lock).param("id", formId).query(Long.class).list();
				List<Future<Response>> waiting = new ArrayList<>(List.of(executor.submit(submission)));
				if (linkLocked) {
					waiting.add(executor.submit(() -> visitor.postWithoutCsrf(form + "/visits", Map.of())));
				}
				waiting.forEach(DeletionApiTest::assertWaiting);
				jdbc.sql("UPDATE forms SET status = 'CLOSED' WHERE id = :id").param("id", formId).update();
				remover.delete(campaignId);
				return waiting;
			});

			for (Future<Response> request : requests) {
				assertError(request.get(), 404, "FORM_NOT_AVAILABLE", "지금은 신청할 수 없습니다");
			}
			assertThat(count("leads", "form_id", formId)).isZero();
			assertThat(count("forms", "id", formId)).isZero();
		}
	}

	@Test
	@DisplayName("템플릿 삭제와 캠페인 만들기가 겹치면 먼저 시작한 쪽만 성공")
	void templateDeletionAndCampaignCreation() throws Exception {
		assertThat(admin.delete(campaign).status()).isEqualTo(204);

		Future<Response> deletion = transaction.execute(tx -> {
			campaignId = campaigns.create("먼저 만든 캠페인", templateId).campaign().getId();
			Future<Response> request = executor.submit(() -> admin.delete(template));
			assertWaiting(request);
			return request;
		});
		assertError(deletion.get(), 409, "TEMPLATE_IN_USE", "사용 중인 템플릿");
		assertThat(admin.delete(CAMPAIGNS + "/" + campaignId).status()).isEqualTo(204);

		Future<Response> creation = transaction.execute(tx -> {
			templates.delete(templateId);
			Future<Response> request = executor
				.submit(() -> admin.post(CAMPAIGNS, Map.of("name", "늦은 캠페인", "templateId", templateId)));
			assertWaiting(request);
			return request;
		});
		assertError(creation.get(), 404, "TEMPLATE_NOT_FOUND", "템플릿을 찾을 수 없습니다");
	}

	@Test
	@DisplayName("동시에 여러 번 삭제하면 한 번만 성공하고 나머지는 404")
	void deletesOnceConcurrently() throws Exception {
		for (String path : List.of(campaign, template)) {
			Callable<Response> request = () -> admin.delete(path);
			List<Integer> statuses = new ArrayList<>();
			for (var response : executor.invokeAll(Collections.nCopies(6, request))) {
				statuses.add(response.get().status());
			}
			assertThat(statuses).containsOnly(204, 404).containsOnlyOnce(204);
		}
	}

	@Test
	@DisplayName("신청, 방문, 중지, 삭제가 한꺼번에 들어와도 서버 오류가 없고, 신청을 받았으면 캠페인을 유지")
	void survivesMixedRequests() throws Exception {
		for (int round = 0; round < 10; round++) {
			newCampaign();
			status("OPEN");
			String path = campaign;
			List<Callable<Response>> requests = new ArrayList<>();
			for (int i = 0; i < 3; i++) {
				ApiClient visitor = visitor();
				requests.add(submission("mixed" + i + "@example.com"));
				requests.add(() -> visitor.postWithoutCsrf(form + "/visits", Map.of()));
			}
			requests.add(round % 2, () -> {
				admin.patch(path + "/form/status", Map.of("status", "CLOSED"));
				return admin.delete(path);
			});
			List<Integer> statuses = new ArrayList<>();
			for (var response : executor.invokeAll(requests)) {
				statuses.add(response.get().status());
			}
			assertThat(statuses).allMatch(status -> status < 500);
			long saved = statuses.stream().filter(status -> status == 201).count();
			assertThat(count("leads", "form_id", formId)).isEqualTo(saved);
			assertThat(count("forms", "id", formId)).isEqualTo(saved > 0 ? 1 : 0);
		}
	}

}
