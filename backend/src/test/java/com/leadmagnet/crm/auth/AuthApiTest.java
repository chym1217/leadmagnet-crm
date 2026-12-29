package com.leadmagnet.crm.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.leadmagnet.crm.ApiClient;
import com.leadmagnet.crm.ApiClient.Response;
import com.leadmagnet.crm.IntegrationTest;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;

/** 로그인 차단이 다른 테스트에 영향을 주지 않도록 테스트마다 다른 IP 사용 */
@IntegrationTest
class AuthApiTest {

	private static final String ME = "/api/admin/auth/me";

	@LocalServerPort
	private int port;

	private ApiClient client(String ip) {
		return new ApiClient(port, ip);
	}

	@Test
	@DisplayName("로그인하면 운영자 정보를 조회하고, 로그아웃하면 예전 세션으로 접근 불가")
	void loginAndLogout() {
		ApiClient client = client("203.0.113.10");

		Response login = client.login("tester", "test-password");
		assertThat(login.status()).isEqualTo(200);
		assertThat(login.body().get("name").asString()).isEqualTo("테스트 운영자");
		assertThat(login.raw().body()).doesNotContain("password");
		assertThat(client.get(ME).status()).isEqualTo(200);

		assertThat(client.post("/api/admin/auth/logout", Map.of()).status()).isEqualTo(204);
		assertThat(client.get(ME).status()).isEqualTo(401);
	}

	@Test
	@DisplayName("로그인하면 세션 번호를 새로 발급하고, 쿠키는 스크립트에서 읽을 수 없음")
	void changesSessionId() {
		ApiClient client = client("203.0.113.11");

		client.login("tester", "test-password");
		String before = client.cookie("LEADMAGNET-SESSION");
		Response again = client.login("tester", "test-password");

		assertThat(before).isNotNull();
		assertThat(client.cookie("LEADMAGNET-SESSION")).isNotNull().isNotEqualTo(before);
		assertThat(again.raw().headers().allValues("Set-Cookie"))
			.anySatisfy(cookie -> assertThat(cookie).startsWith("LEADMAGNET-SESSION=").contains("HttpOnly", "SameSite=Lax"));
	}

	@Test
	@DisplayName("로그인하지 않으면 관리자 API는 401이고 응답을 저장하지 않음")
	void requiresLogin() {
		Response response = client("203.0.113.12").get(ME);

		assertThat(response.status()).isEqualTo(401);
		assertThat(response.body().get("code").asString()).isEqualTo("LOGIN_REQUIRED");
		assertThat(response.raw().headers().firstValue("Cache-Control")).hasValueSatisfying(
				value -> assertThat(value).contains("no-store"));
		assertThat(client("203.0.113.12").get("/api/admin/campaigns").status()).isEqualTo(401);
	}

	@Test
	@DisplayName("아이디가 없을 때와 비밀번호가 틀렸을 때 응답이 같음")
	void sameFailureMessage() {
		Response wrongPassword = client("203.0.113.13").login("tester", "wrong-password");
		Response unknownUser = client("203.0.113.13").login("nobody", "wrong-password");

		assertThat(wrongPassword.status()).isEqualTo(401);
		assertThat(unknownUser.status()).isEqualTo(401);
		assertThat(unknownUser.body()).isEqualTo(wrongPassword.body());
	}

	@Test
	@DisplayName("5번 실패하면 올바른 비밀번호도 429이고, 다른 IP에서는 로그인 가능")
	void locksAfterFiveFailures() {
		ApiClient client = client("203.0.113.14");
		for (int i = 0; i < 5; i++) {
			assertThat(client.login("tester", "wrong-password").status()).isEqualTo(401);
		}

		Response locked = client.login("tester", "test-password");
		assertThat(locked.status()).isEqualTo(429);
		assertThat(locked.raw().headers().firstValue("Retry-After")).isPresent();
		assertThat(client("203.0.113.15").login("tester", "test-password").status()).isEqualTo(200);
	}

	@Test
	@DisplayName("방문자가 IP 헤더를 꾸며 보내도 마지막 프록시가 붙인 IP로 차단")
	void ignoresForgedIp() {
		for (int i = 0; i < 5; i++) {
			client("198.51.100." + i + ", 203.0.113.16").login("tester", "wrong-password");
		}

		assertThat(client("198.51.100.99, 203.0.113.16").login("tester", "test-password").status()).isEqualTo(429);
	}

	@Test
	@DisplayName("CSRF 토큰이 없으면 403")
	void requiresCsrfToken() {
		Response response = client("203.0.113.17").postWithoutCsrf("/api/admin/auth/login",
				Map.of("username", "tester", "password", "test-password"));

		assertThat(response.status()).isEqualTo(403);
		assertThat(response.body().get("code").asString()).isEqualTo("FORBIDDEN");
	}

	@Test
	@DisplayName("비어 있는 칸은 항목별 이유와 함께 400")
	void validatesInput() {
		Response response = client("203.0.113.18").login(" ", "");

		assertThat(response.status()).isEqualTo(400);
		assertThat(response.body().get("fieldErrors").get("username").asString()).isEqualTo("아이디를 입력해 주세요.");
		assertThat(response.body().get("fieldErrors").get("password").asString()).isEqualTo("비밀번호를 입력해 주세요.");
	}

}
