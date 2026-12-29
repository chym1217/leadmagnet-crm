package com.leadmagnet.crm.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.leadmagnet.crm.ApiClient;
import com.leadmagnet.crm.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

@IntegrationTest
@TestPropertySource(properties = "app.demo-data=true")
class DemoDataTest {

	@LocalServerPort
	int port;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	DemoDataInitializer initializer;

	@DisplayName("처음 실행하면 예시 템플릿, 캠페인, 신청자가 있고, 다시 실행해도 늘어나지 않음")
	@Test
	void addsOnce() throws Exception {
		initializer.run(null);

		assertThat(count("SELECT COUNT(*) FROM templates WHERE name LIKE '[예시]%'")).isEqualTo(6);
		assertThat(count("SELECT COUNT(*) FROM campaigns")).isEqualTo(8);
		assertThat(count("SELECT COUNT(*) FROM leads")).isEqualTo(1041);

		ApiClient admin = new ApiClient(port, "203.0.113.60");
		admin.login("tester", "test-password");
		Long id = jdbc.sql("SELECT id FROM campaigns WHERE name LIKE '%성장 가이드%'").query(Long.class).single();
		JsonNode leads = admin.get("/api/admin/campaigns/" + id + "/leads").body();
		assertThat(leads.get("total").asLong()).isEqualTo(500);
		leads.get("channelCounts").forEach(channel -> assertThat(channel.asLong()).isPositive());
	}

	@DisplayName("예시 신청은 방문 기록이 있고, 미래의 시각이나 실제로 쓰일 수 있는 연락처가 없음")
	@Test
	void consistent() {
		assertThat(count("""
				SELECT COUNT(*) FROM leads d
				WHERE NOT EXISTS (SELECT 1 FROM visits v
				                  WHERE v.link_id = d.link_id AND v.visitor_id = d.visitor_id AND v.created_at <= d.created_at)
				""")).isZero();
		assertThat(count("SELECT COUNT(*) FROM leads d JOIN links l ON l.id = d.link_id WHERE l.form_id <> d.form_id")).isZero();
		assertThat(count("SELECT COUNT(*) FROM visits WHERE created_at > UTC_TIMESTAMP(6)")).isZero();
		assertThat(count("SELECT COUNT(*) FROM leads WHERE created_at > UTC_TIMESTAMP(6)")).isZero();
		assertThat(count("SELECT COUNT(*) FROM leads WHERE email NOT LIKE '%@example.com' OR phone NOT LIKE '0100000%'")).isZero();
		assertThat(count("SELECT COUNT(*) FROM leads WHERE email IS NULL AND phone IS NULL")).isZero();
		assertThat(count("SELECT COUNT(*) FROM forms WHERE status <> 'DRAFT' AND published_at > UTC_TIMESTAMP(6) - INTERVAL 1 DAY"))
			.isZero();
	}

	private long count(String sql) {
		return jdbc.sql(sql).query(Long.class).single();
	}

}
