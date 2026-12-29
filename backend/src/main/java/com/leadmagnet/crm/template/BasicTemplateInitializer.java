package com.leadmagnet.crm.template;

import com.leadmagnet.crm.user.UserRepository;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/** 템플릿이 하나도 없을 때만 기본 템플릿 등록. 등록한 운영자가 필요하므로 AdminInitializer 다음에 실행 */
@Component
@Order(2)
public class BasicTemplateInitializer implements ApplicationRunner {

	private static final String FILE = "basic-template.html";

	private final TemplateRepository templates;
	private final TemplateService service;
	private final UserRepository users;

	public BasicTemplateInitializer(TemplateRepository templates, TemplateService service, UserRepository users) {
		this.templates = templates;
		this.service = service;
		this.users = users;
	}

	@Override
	public void run(ApplicationArguments args) throws IOException {
		if (templates.count() > 0) {
			return;
		}
		String html = new ClassPathResource(FILE).getContentAsString(StandardCharsets.UTF_8);
		service.register(users.findFirstByOrderById().orElseThrow().getId(), "기본 템플릿", new HtmlFile(FILE, html));
	}

}
