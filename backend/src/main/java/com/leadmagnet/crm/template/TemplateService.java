package com.leadmagnet.crm.template;

import com.leadmagnet.crm.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TemplateService {

	private static final int MAX_NAME = 100;

	private final TemplateRepository templates;
	private final TemplateListQuery listQuery;

	public TemplateService(TemplateRepository templates, TemplateListQuery listQuery) {
		this.templates = templates;
		this.listQuery = listQuery;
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
		return templates.findById(id).orElseThrow(TemplateService::notFound);
	}

	/** 캠페인에서 선택할 수 있는 템플릿. 캠페인을 저장할 때까지 삭제되지 않도록 잠금 */
	@Transactional
	public Template getActive(Long id) {
		Template template = templates.lockForUse(id).orElseThrow(TemplateService::notFound);
		if (!template.isActive()) {
			throw new ApiException(HttpStatus.CONFLICT, "TEMPLATE_INACTIVE", "사용을 중지한 템플릿입니다. 다른 템플릿을 선택해 주세요.");
		}
		return template;
	}

	@Transactional
	public Template changeActive(Long id, boolean active) {
		Template template = templates.lockForChange(id).orElseThrow(TemplateService::notFound);
		template.changeActive(active);
		return template;
	}

	/** 잠금을 기다리는 동안 만들어진 캠페인도 세도록 READ COMMITTED 사용 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void delete(Long id) {
		Template template = templates.lockForChange(id).orElseThrow(TemplateService::notFound);
		if (listQuery.campaignCount(id) > 0) {
			throw new ApiException(HttpStatus.CONFLICT, "TEMPLATE_IN_USE", "캠페인에서 사용 중인 템플릿은 삭제할 수 없습니다.");
		}
		templates.delete(template);
	}

	private static ApiException notFound() {
		return new ApiException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "템플릿을 찾을 수 없습니다.");
	}

}
