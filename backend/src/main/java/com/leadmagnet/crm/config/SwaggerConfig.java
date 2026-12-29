package com.leadmagnet.crm.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Info;
import org.springframework.context.annotation.Configuration;

@Configuration
@OpenAPIDefinition(info = @Info(title = "리드마그넷 CRM API", version = "1.0",
		description = "개발 확인용 화면. 자세한 설명은 저장소의 docs/api.md 참고"))
public class SwaggerConfig {

}
