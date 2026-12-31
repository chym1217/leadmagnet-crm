package com.leadmagnet.crm;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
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

	public Response patch(String path, Object body) {
		return send(withCsrf(request(path)).header("Content-Type", "application/json")
			.method("PATCH", HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))));
	}

	public Response put(String path, Object body) {
		return send(withCsrf(request(path)).header("Content-Type", "application/json")
			.PUT(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))));
	}

	public Response delete(String path) {
		return send(withCsrf(request(path)).DELETE());
	}

	/** 브라우저의 파일 올리기와 같은 형식. name이 null이면 파일만 전송 */
	public Response upload(String path, String fileName, byte[] content, String name) {
		String boundary = "----test-boundary";
		ByteArrayOutputStream body = new ByteArrayOutputStream();
		if (name != null) {
			body.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"name\"\r\n"
					+ "Content-Type: text/plain; charset=UTF-8\r\n\r\n" + name + "\r\n")
				.getBytes(StandardCharsets.UTF_8));
		}
		body.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + fileName
				+ "\"\r\nContent-Type: text/html\r\n\r\n")
			.getBytes(StandardCharsets.UTF_8));
		body.writeBytes(content);
		body.writeBytes(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		return send(withCsrf(request(path)).header("Content-Type", "multipart/form-data; boundary=" + boundary)
			.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())));
	}

	public Response login(String username, String password) {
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
		// 화면의 api.ts처럼 토큰이 없으면 조회 요청으로 먼저 발급
		if (cookie("LEADMAGNET-XSRF-TOKEN") == null) {
			get("/api/admin/auth/me");
		}
		String token = cookie("LEADMAGNET-XSRF-TOKEN");
		return token == null ? builder : builder.header("X-XSRF-TOKEN", token);
	}

	private Response send(HttpRequest.Builder builder) {
		try {
			HttpResponse<String> response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
			boolean json = response.headers().firstValue("Content-Type").orElse("").contains("json");
			JsonNode body = json ? JSON.readTree(response.body()) : null;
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
