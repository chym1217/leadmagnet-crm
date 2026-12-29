package com.leadmagnet.crm.template;

import static org.assertj.core.api.Assertions.assertThat;

import com.leadmagnet.crm.ApiClient;
import com.leadmagnet.crm.ApiClient.Response;
import com.leadmagnet.crm.IntegrationTest;
import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;

@IntegrationTest
class TemplateApiTest {

	private static final String TEMPLATES = "/api/admin/templates";
	private static final String HTML = """
			<!doctype html><html lang="ko"><head><title>가이드 신청</title></head>
			<body><h1 data-edit="title">무료 가이드</h1><script>window.x = 1</script>
			<form><label>이메일<input type="email" name="email" required></label><button>받기</button></form></body></html>
			""";

	@LocalServerPort
	private int port;

	private ApiClient client;

	@BeforeEach
	void login() {
		client = new ApiClient(port, "203.0.113.60");
		assertThat(client.login("tester", "test-password").status()).isEqualTo(200);
	}

	private Response register(String name) {
		return client.upload(TEMPLATES, "guide.html", bytes(HTML), name);
	}

	private static byte[] bytes(String html) {
		return html.getBytes(StandardCharsets.UTF_8);
	}

	@Test
	@DisplayName("처음 실행하면 기본 템플릿이 등록되어 있고, 다시 실행해도 늘어나지 않음")
	void hasBasicTemplate(@Autowired BasicTemplateInitializer initializer) throws IOException {
		initializer.run(null);

		var found = client.get(TEMPLATES + "?q=basic-template.html").body();
		assertThat(found.get("total").asLong()).isEqualTo(1);
		assertThat(found.get("items").get(0).get("name").asString()).isEqualTo("기본 템플릿");
		assertThat(found.get("items").get(0).get("active").asBoolean()).isTrue();
		assertThat(found.get("items").get(0).get("fieldLabels").toString()).isEqualTo("[\"이메일\",\"이름\",\"연락처\"]");
	}

	@Test
	@DisplayName("HTML을 등록하면 원본 그대로 저장하고 찾은 입력칸과 문구를 조회")
	void registers() {
		Response created = register("  가이드 신청 양식 ");
		assertThat(created.status()).isEqualTo(201);

		String path = TEMPLATES + "/" + created.body().get("id").asLong();
		Response detail = client.get(path);
		assertThat(detail.status()).isEqualTo(200);
		assertThat(detail.body().get("name").asString()).isEqualTo("가이드 신청 양식");
		assertThat(detail.body().get("fileName").asString()).isEqualTo("guide.html");
		assertThat(detail.body().get("active").asBoolean()).isTrue();
		assertThat(detail.body().get("fields").get(0).get("label").asString()).isEqualTo("이메일");
		assertThat(detail.body().get("fields").get(0).get("kind").asString()).isEqualTo("EMAIL");
		assertThat(detail.body().get("texts").get("title").asString()).isEqualTo("무료 가이드");
		assertThat(client.get(path + "/preview").raw().body()).isEqualTo(HTML);
	}

	@Test
	@DisplayName("검사는 저장하지 않고 결과와 외부 통신을 막은 미리보기로 응답")
	void analyzes() {
		long before = client.get(TEMPLATES).body().get("total").asLong();
		Response response = client.upload(TEMPLATES + "/analyze", "guide.html", bytes(HTML), null);

		assertThat(response.status()).isEqualTo(200);
		assertThat(response.body().get("suggestedName").asString()).isEqualTo("가이드 신청");
		assertThat(response.body().get("previewHtml").asString())
			.startsWith("<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';");
		assertThat(client.get(TEMPLATES).body().get("total").asLong()).isEqualTo(before);
	}

	@Test
	@DisplayName("미리보기는 응답 자체가 격리되고 외부 통신을 막음")
	void isolatesPreview() {
		long id = register("격리 확인").body().get("id").asLong();
		var headers = client.get(TEMPLATES + "/" + id + "/preview").raw().headers();

		assertThat(headers.firstValue("Content-Type")).hasValue("text/html;charset=UTF-8");
		assertThat(headers.allValues("X-Frame-Options")).containsExactly("SAMEORIGIN");
		assertThat(headers.firstValue("Cache-Control")).hasValueSatisfying(v -> assertThat(v).contains("no-store"));
		assertThat(headers.firstValue("Content-Security-Policy")).hasValueSatisfying(policy -> {
			assertThat(policy).contains("default-src 'none'", "form-action 'none'", "base-uri 'none'",
					"frame-ancestors 'self'", "sandbox allow-scripts allow-forms");
			assertThat(policy).doesNotContain("allow-same-origin", "allow-top-navigation", "allow-popups", "connect-src",
					"http");
		});
		assertThat(client.get(TEMPLATES).raw().headers().allValues("X-Frame-Options")).containsExactly("DENY");

		// 신청 폼으로 표시할 때도 격리는 같고, 연결 스크립트는 등록한 HTML보다 먼저 실행
		var form = client.get(TEMPLATES + "/" + id + "/preview?form=true").raw();
		assertThat(form.headers().firstValue("Content-Security-Policy"))
			.isEqualTo(headers.firstValue("Content-Security-Policy"));
		assertThat(form.headers().allValues("X-Frame-Options")).containsExactly("SAMEORIGIN");
		assertThat(form.body()).startsWith("<!doctype html><script>").endsWith(HTML.substring("<!doctype html>".length()));
	}

	@Test
	@DisplayName("잘못된 파일은 이유와 함께 400")
	void rejectsInvalidFile() {
		assertRejected("guide.txt", bytes(HTML), "INVALID_FILE", ".html 파일만");
		assertRejected("guide.html", bytes("  "), "INVALID_FILE", "비어 있습니다");
		assertRejected("guide.html", HTML.getBytes(Charset.forName("EUC-KR")), "INVALID_FILE", "UTF-8");
		assertRejected("guide.html", bytes("<p>폼 없음</p>"), "INVALID_HTML", "form 태그");
	}

	private void assertRejected(String fileName, byte[] content, String code, String reason) {
		for (String path : new String[] { TEMPLATES, TEMPLATES + "/analyze" }) {
			Response response = client.upload(path, fileName, content, "이름");
			assertThat(response.status()).isEqualTo(400);
			assertThat(response.body().get("code").asString()).isEqualTo(code);
			assertThat(response.body().get("message").asString()).contains(reason);
		}
	}

	@Test
	@DisplayName("1MB를 넘는 파일은 413, 이름이 비어 있으면 400")
	void rejectsTooLargeOrUnnamed() {
		Response large = client.upload(TEMPLATES, "big.html", bytes(HTML + " ".repeat(3 * 1024 * 1024)), "큰 파일");

		assertThat(large.status()).isEqualTo(413);
		assertThat(large.body().get("message").asString()).contains("1MB");
		assertThat(register("  ").status()).isEqualTo(400);
		assertThat(register("가".repeat(101)).status()).isEqualTo(400);
	}

	@Test
	@DisplayName("목록은 최근 순서로 나누어 조회하고 이름, 파일 이름, 사용 여부로 거름")
	void lists() {
		for (int i = 1; i <= 11; i++) {
			register("목록확인_" + i);
		}
		long stopped = register("목록확인100%").body().get("id").asLong();
		client.patch(TEMPLATES + "/" + stopped, Map.of("active", false));

		var first = client.get(TEMPLATES + "?q=%EB%AA%A9%EB%A1%9D%ED%99%95%EC%9D%B8&size=10").body();
		assertThat(first.get("total").asLong()).isEqualTo(12);
		assertThat(first.get("items").size()).isEqualTo(10);
		assertThat(first.get("items").get(0).get("name").asString()).isEqualTo("목록확인100%");
		assertThat(first.get("items").get(0).get("campaignCount").asLong()).isZero();
		assertThat(first.get("items").get(0).get("fieldLabels").get(0).asString()).isEqualTo("이메일");
		assertThat(client.get(TEMPLATES + "?q=%EB%AA%A9%EB%A1%9D%ED%99%95%EC%9D%B8&page=2").body().get("items").size())
			.isEqualTo(2);
		assertThat(client.get(TEMPLATES + "?q=%EB%AA%A9%EB%A1%9D%ED%99%95%EC%9D%B8&active=false").body().get("total").asLong())
			.isEqualTo(1);
		// %와 _를 특수 문자로 해석하면 12개가 나옴
		assertThat(client.get(TEMPLATES + "?q=100%25").body().get("total").asLong()).isEqualTo(1);
		assertThat(client.get(TEMPLATES + "?q=%EC%9D%B8_").body().get("total").asLong()).isEqualTo(11);
		assertThat(client.get(TEMPLATES + "?page=0").status()).isEqualTo(400);
		assertThat(client.get(TEMPLATES + "?size=1000").status()).isEqualTo(400);
	}

	@Test
	@DisplayName("사용 여부를 끄고 다시 켤 수 있음")
	void changesActive() {
		String path = TEMPLATES + "/" + register("사용 여부").body().get("id").asLong();

		assertThat(client.patch(path, Map.of("active", false)).body().get("active").asBoolean()).isFalse();
		assertThat(client.get(path).body().get("active").asBoolean()).isFalse();
		assertThat(client.patch(path, Map.of("active", true)).body().get("active").asBoolean()).isTrue();
		assertThat(client.patch(path, Map.of()).status()).isEqualTo(400);
	}

	@Test
	@DisplayName("없는 템플릿은 404, 로그인하지 않으면 401")
	void missingOrAnonymous() {
		long id = register("로그인 확인").body().get("id").asLong();
		assertThat(client.get(TEMPLATES + "/999999999").status()).isEqualTo(404);
		assertThat(client.get(TEMPLATES + "/999999999/preview").status()).isEqualTo(404);

		ApiClient anonymous = new ApiClient(port, "203.0.113.61");
		assertThat(anonymous.get(TEMPLATES).status()).isEqualTo(401);
		assertThat(anonymous.get(TEMPLATES + "/" + id + "/preview").status()).isEqualTo(401);
		assertThat(anonymous.upload(TEMPLATES, "a.html", bytes(HTML), "이름").status()).isEqualTo(401);
	}

}
