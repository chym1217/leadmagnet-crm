package com.leadmagnet.crm.template;

import com.leadmagnet.crm.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TemplateService {

	private static final int MAX_NAME = 100;

	private final TemplateRepository templates;

	public TemplateService(TemplateRepository templates) {
		this.templates = templates;
	}

	@Transactional
	public Template register(Long userId, String name, HtmlFile file) {
		String stripped = name == null ? "" : name.strip();
		if (stripped.isEmpty() || stripped.length() > MAX_NAME) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_NAME", "템플릿 이름을 1자 이상 " + MAX_NAME + "자 이하로 입력해 주세요.");
		}
		return templates.save(new Template(userId, stripped, file, HtmlAnalyzer.analyze(file.html())));
	}

	@Transactional(readOnly = true)
	public Template get(Long id) {
		return templates.findById(id)
			.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "템플릿을 찾을 수 없습니다."));
	}

	/** 새 캠페인에서 선택할 수 있는 템플릿 */
	@Transactional(readOnly = true)
	public Template getActive(Long id) {
		Template template = get(id);
		if (!template.isActive()) {
			throw new ApiException(HttpStatus.CONFLICT, "TEMPLATE_INACTIVE", "사용을 중지한 템플릿입니다. 다른 템플릿을 선택해 주세요.");
		}
		return template;
	}

	@Transactional
	public Template changeActive(Long id, boolean active) {
		Template template = get(id);
		template.changeActive(active);
		return template;
	}

}
