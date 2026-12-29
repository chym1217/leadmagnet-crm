package com.leadmagnet.crm.stats;

import static org.assertj.core.api.Assertions.assertThat;

import com.leadmagnet.crm.ApiClient;
import com.leadmagnet.crm.ApiClient.Response;
import com.leadmagnet.crm.IntegrationTest;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;

/** 손으로 계산한 값과 비교하는 성과 집계. 다른 테스트의 기록과 섞이지 않도록 2001년의 기록을 직접 추가 */
@IntegrationTest
class StatsApiTest {

	private static final String CAMPAIGNS = "/api/admin/campaigns";
	private static final String STATS = "/api/admin/stats";
	private static final String MARCH = "from=2001-03-01&to=2001-03-31";

	private static final String KIM = UUID.randomUUID().toString();
	private static final String LEE = UUID.randomUUID().toString();
	private static final String PARK = UUID.randomUUID().toString();

	@LocalServerPort
	private int port;

	@Autowired
	private JdbcClient jdbc;

	private ApiClient admin;
	private long template;
	private long first;
	private long second;

	@BeforeEach
	void prepare() {
		admin = new ApiClient(port, "203.0.113.91");
		assertThat(admin.login("tester", "test-password").status()).isEqualTo(200);
		String html = "<form><label>이메일<input type=\"email\" name=\"email\" required></label><button>받기</button></form>";
		template = admin.upload("/api/admin/templates", "form.html", html.getBytes(StandardCharsets.UTF_8), "통계용 양식")
			.body()
			.get("id")
			.asLong();
		first = campaign("통계 첫째");
		second = campaign("통계 둘째");
	}

	@AfterEach
	void clean() {
		jdbc.sql("DELETE FROM visits WHERE created_at < '2002-01-01'").update();
		jdbc.sql("DELETE FROM leads WHERE created_at < '2002-01-01'").update();
	}

	private long campaign(String name) {
		return admin.post(CAMPAIGNS, Map.of("name", name, "templateId", template)).body().get("id").asLong();
	}

	/** 채널의 링크. 이미 만든 채널이면 그대로 사용 */
	private long link(long campaign, String channel) {
		admin.post(CAMPAIGNS + "/" + campaign + "/links", Map.of("channel", channel));
		return jdbc.sql("SELECT l.id FROM links l JOIN forms f ON f.id = l.form_id WHERE f.campaign_id = ? AND l.channel = ?")
			.params(campaign, channel)
			.query(Long.class)
			.single();
	}

	/** @param koreanTime 예: 2001-03-05T10:00 */
	private static LocalDateTime utc(String koreanTime) {
		return OffsetDateTime.parse(koreanTime + ":00+09:00").withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime();
	}

	private void visit(long campaign, String channel, String visitor, String koreanTime) {
		jdbc.sql("INSERT INTO visits (link_id, visitor_id, last_seen_at, created_at) VALUES (?, ?, ?, ?)")
			.params(link(campaign, channel), visitor, utc(koreanTime), utc(koreanTime))
			.update();
	}

	private void lead(long campaign, String channel, String visitor, String koreanTime) {
		long link = link(campaign, channel);
		jdbc.sql("""
				INSERT INTO leads (form_id, link_id, visitor_id, email, answers, consented_at, consent_text, created_at)
				SELECT form_id, id, ?, ?, '[]', ?, '동의', ? FROM links WHERE id = ?
				""")
			.params(visitor, UUID.randomUUID() + "@example.com", utc(koreanTime), utc(koreanTime), link)
			.update();
	}

	private JsonNode get(String path) {
		Response response = admin.get(path);
		assertThat(response.status()).as(path).isEqualTo(200);
		return response.body();
	}

	/** 방문/방문자/신청/전환율 */
	private static String metrics(JsonNode node) {
		JsonNode rate = node.get("conversionRate");
		return node.get("visits").asLong() + "/" + node.get("visitors").asLong() + "/" + node.get("leads").asLong() + "/"
				+ (rate.isNull() ? "-" : rate.decimalValue().toPlainString());
	}

	private static List<String> metrics(JsonNode items, String name) {
		return StreamSupport.stream(items.spliterator(), false).map(item -> item.get(name).asString() + " " + metrics(item)).toList();
	}

	@Test
	@DisplayName("여러 채널로 들어온 방문자는 채널마다 1명, 전체에서는 1명으로 계산")
	void countsVisitorOncePerChannelAndOnceInTotal() {
		visit(first, "INSTAGRAM", KIM, "2001-03-05T10:00");
		visit(first, "INSTAGRAM", KIM, "2001-03-05T15:00");
		visit(first, "YOUTUBE", KIM, "2001-03-06T10:00");
		visit(first, "INSTAGRAM", LEE, "2001-03-06T11:00");
		visit(first, "INSTAGRAM", PARK, "2001-03-06T12:00");
		lead(first, "YOUTUBE", KIM, "2001-03-06T10:05");
		// 다른 캠페인의 기록은 섞이지 않음
		visit(second, "INSTAGRAM", KIM, "2001-03-06T10:00");

		JsonNode one = get(CAMPAIGNS + "/" + first + "/stats");
		assertThat(metrics(one.get("total"))).isEqualTo("5/3/1/33.3");
		assertThat(metrics(one.get("channels"), "channel")).containsExactly("INSTAGRAM 4/3/0/0.0", "X 0/0/0/-", "YOUTUBE 1/1/1/100.0",
				"THREADS 0/0/0/-");

		JsonNode all = get(STATS + "/channels?" + MARCH);
		assertThat(metrics(all.get("total"))).isEqualTo("6/3/1/33.3");
		assertThat(metrics(all.get("channels"), "channel")).contains("INSTAGRAM 5/3/0/0.0", "YOUTUBE 1/1/1/100.0");
	}

	@Test
	@DisplayName("기간은 한국 시간 자정에 바뀌고 종료일을 포함")
	void splitsDaysAtKoreanMidnight() {
		visit(first, "X", KIM, "2001-03-04T23:59");
		visit(first, "X", LEE, "2001-03-05T00:00");
		visit(first, "X", PARK, "2001-03-05T23:59");
		lead(first, "X", KIM, "2001-03-05T00:01");
		visit(first, "X", KIM, "2001-03-06T00:00");

		String path = CAMPAIGNS + "/" + first + "/stats?";
		assertThat(metrics(get(path + "from=2001-03-05&to=2001-03-05").get("total"))).isEqualTo("2/2/1/50.0");
		assertThat(metrics(get(path + "from=2001-03-06").get("total"))).isEqualTo("1/1/0/0.0");
		assertThat(metrics(get(path + "to=2001-03-04").get("total"))).isEqualTo("1/1/0/0.0");
	}

	@Test
	@DisplayName("기간별 성과는 일, 주, 월로 묶고 기록이 없는 날도 0으로 포함")
	void groupsByUnit() {
		visit(first, "THREADS", KIM, "2001-03-01T09:00");
		visit(first, "THREADS", KIM, "2001-03-04T23:59");
		visit(first, "THREADS", KIM, "2001-03-05T00:00");
		lead(first, "THREADS", KIM, "2001-03-05T00:01");
		visit(second, "THREADS", LEE, "2001-04-01T00:00");

		String path = STATS + "/timeline?from=2001-03-01&to=2001-04-02&unit=";
		JsonNode days = get(path + "DAY").get("items");
		assertThat(days.size()).isEqualTo(33);
		assertThat(metrics(days, "from")).startsWith("2001-03-01 1/1/0/0.0", "2001-03-02 0/0/0/-")
			.contains("2001-03-04 1/1/0/0.0", "2001-03-05 1/1/1/100.0", "2001-04-01 1/1/0/0.0")
			.endsWith("2001-04-02 0/0/0/-");
		// 3월 1일은 목요일. 첫 주는 조회한 기간의 첫날부터 일요일까지
		JsonNode weeks = get(path + "WEEK").get("items");
		assertThat(metrics(weeks, "from")).startsWith("2001-03-01 2/1/0/0.0", "2001-03-05 1/1/1/100.0");
		assertThat(weeks.get(0).get("to").asString()).isEqualTo("2001-03-04");
		assertThat(weeks.get(weeks.size() - 1).get("to").asString()).isEqualTo("2001-04-02");
		assertThat(metrics(get(path + "MONTH").get("items"), "from")).containsExactly("2001-03-01 3/1/1/100.0", "2001-04-01 1/1/0/0.0");
		assertThat(metrics(get(path + "MONTH&campaignId=" + second).get("items"), "from")).containsExactly("2001-04-01 1/1/0/0.0");
		assertThat(get(STATS + "/timeline?from=2001-05-01&to=2001-05-31").get("items").size()).isZero();
	}

	@Test
	@DisplayName("캠페인별 성과는 기간 안에 기록이 있는 캠페인만 전환율이 높은 순서로 응답")
	void listsCampaigns() {
		long third = campaign("통계 셋째");
		campaign("통계 기록 없음");
		visit(first, "X", KIM, "2001-03-05T10:00");
		visit(first, "X", LEE, "2001-03-05T10:00");
		lead(first, "X", KIM, "2001-03-05T10:01");
		visit(second, "X", KIM, "2001-03-05T10:00");
		lead(second, "X", KIM, "2001-03-05T10:01");
		// 방문은 전날이고 신청만 기간 안에 있는 경우
		lead(third, "X", PARK, "2001-03-05T00:01");
		visit(third, "X", PARK, "2001-02-28T23:59");

		JsonNode all = get(STATS + "/campaigns?" + MARCH);
		assertThat(metrics(all.get("items"), "name")).containsExactly("통계 둘째 1/1/1/100.0", "통계 첫째 2/2/1/50.0", "통계 셋째 0/0/1/-");
		assertThat(all.get("total").asLong()).isEqualTo(3);
		assertThat(get(STATS + "/campaigns?" + MARCH + "&q=%EB%91%98%EC%A7%B8").get("total").asLong()).isEqualTo(1);
		assertThat(get(STATS + "/campaigns?" + MARCH + "&status=OPEN").get("total").asLong()).isZero();
		assertThat(get(STATS + "/campaigns?" + MARCH + "&page=2").get("items").size()).isZero();
	}

	@Test
	@DisplayName("링크를 다시 열거나 신청하면 성과와 캠페인 목록의 신청자 수에 바로 반영")
	void reflectsRealVisits() {
		link(first, "INSTAGRAM");
		String code = get(CAMPAIGNS + "/" + first + "/links").get(0).get("code").asString();
		assertThat(admin.patch(CAMPAIGNS + "/" + first + "/form/status", Map.of("status", "OPEN")).status()).isEqualTo(200);
		assertThat(metrics(get(CAMPAIGNS + "/" + first + "/stats").get("total"))).isEqualTo("0/0/0/-");

		String form = "/api/public/forms/" + code;
		ApiClient visitor = new ApiClient(port, "198.51.200.1");
		String version = visitor.get(form).body().get("consentVersion").asString();
		// 30분 안에 다시 열면 1회. 로그인한 운영자는 제외
		visitor.postWithoutCsrf(form + "/visits", Map.of());
		visitor.postWithoutCsrf(form + "/visits", Map.of());
		admin.post(form + "/visits", Map.of());
		assertThat(metrics(get(CAMPAIGNS + "/" + first + "/stats").get("total"))).isEqualTo("1/1/0/0.0");
		Map<String, Object> body = Map.of("answers", Map.of("email", List.of("stats@example.com")), "privacyAgreed", true,
				"marketingAgreed", false, "consentVersion", version);
		assertThat(visitor.postWithoutCsrf(form + "/submissions", body).status()).isEqualTo(201);

		assertThat(metrics(get(CAMPAIGNS + "/" + first + "/stats").get("total"))).isEqualTo("1/1/1/100.0");
		JsonNode items = get(CAMPAIGNS + "?templateId=" + template).get("items");
		assertThat(items.get(1).get("leadCount").asLong()).isEqualTo(1);
		assertThat(items.get(0).get("leadCount").asLong()).isZero();
	}

	@Test
	@DisplayName("로그인하지 않았거나, 기간과 단위가 잘못됐거나, 없는 캠페인이면 거절")
	void rejectsInvalidRequests() {
		ApiClient guest = new ApiClient(port, "198.51.200.2");
		for (String path : List.of(STATS + "/campaigns", STATS + "/channels", STATS + "/timeline", CAMPAIGNS + "/" + first + "/stats")) {
			assertThat(guest.get(path).status()).as(path).isEqualTo(401);
			Response reversed = admin.get(path + "?from=2001-03-02&to=2001-03-01");
			assertThat(reversed.status()).as(path).isEqualTo(400);
			assertThat(reversed.body().get("code").asString()).isEqualTo("INVALID_PERIOD");
			assertThat(admin.get(path + "?from=2001-02-30").status()).as(path).isEqualTo(400);
			assertThat(admin.get(path + "?from=1999-12-31").status()).as(path).isEqualTo(400);
		}
		assertThat(admin.get(STATS + "/timeline?unit=YEAR").status()).isEqualTo(400);
		assertThat(admin.get(STATS + "/campaigns?size=15").body().get("code").asString()).isEqualTo("INVALID_PAGE");
		assertThat(admin.get(CAMPAIGNS + "/999999/stats").status()).isEqualTo(404);
		assertThat(admin.get(STATS + "/timeline?campaignId=999999").status()).isEqualTo(404);
	}

}
