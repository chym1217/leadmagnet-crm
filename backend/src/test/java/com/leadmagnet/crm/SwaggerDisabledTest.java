package com.leadmagnet.crm;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.web.server.LocalServerPort;

@IntegrationTest
class SwaggerDisabledTest {

	@LocalServerPort
	int port;

	@DisplayName("따로 켜지 않으면 API 확인 화면과 API 목록에 접근 불가")
	@ParameterizedTest
	@ValueSource(strings = { "/swagger-ui.html", "/swagger-ui/index.html", "/v3/api-docs" })
	void disabledByDefault(String path) {
		assertThat(new ApiClient(port, "203.0.113.50").get(path).status()).isEqualTo(401);
	}

}
