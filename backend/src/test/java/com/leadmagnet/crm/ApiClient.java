package com.leadmagnet.crm;

import java.io.IOException;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** 브라우저처럼 쿠키와 CSRF 토큰을 유지하는 테스트용 클라이언트 */
public class ApiClient {

	private static final JsonMapper JSON = JsonMapper.shared();

	private final CookieManager cookies = new CookieManager();
	private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
	private final String baseUrl;
	private final String forwardedFor;

	public record Response(int status, JsonNode body, HttpResponse<String> raw) {
	}

	public ApiClient(int port, String forwardedFor) {
		this.baseUrl = "http://127.0.0.1:" + port;
		this.forwardedFor = forwardedFor;
	}

	public Response get(String path) {
		return send(request(path).GET());
	}

	public Response post(String path, Object body) {
		return send(withCsrf(request(path)).header("Content-Type", "application/json")
			.POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))));
	}

	public Response postWithoutCsrf(String path, Object body) {
		return send(request(path).header("Content-Type", "application/json")
			.POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))));
	}

	public Response login(String username, String password) {
		get("/api/admin/auth/me");
		return post("/api/admin/auth/login", Map.of("username", username, "password", password));
	}

	public String cookie(String name) {
		return cookies.getCookieStore().getCookies().stream()
			.filter(cookie -> cookie.getName().equals(name))
			.map(HttpCookie::getValue)
			.findFirst()
			.orElse(null);
	}

	private HttpRequest.Builder request(String path) {
		return HttpRequest.newBuilder(URI.create(baseUrl + path)).header("X-Forwarded-For", forwardedFor);
	}

	private HttpRequest.Builder withCsrf(HttpRequest.Builder builder) {
		String token = cookie("LEADMAGNET-XSRF-TOKEN");
		return token == null ? builder : builder.header("X-XSRF-TOKEN", token);
	}

	private Response send(HttpRequest.Builder builder) {
		try {
			HttpResponse<String> response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
			JsonNode body = response.body().isEmpty() ? null : JSON.readTree(response.body());
			return new Response(response.statusCode(), body, response);
		}
		catch (IOException e) {
			throw new IllegalStateException(e);
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new IllegalStateException(e);
		}
	}

}
