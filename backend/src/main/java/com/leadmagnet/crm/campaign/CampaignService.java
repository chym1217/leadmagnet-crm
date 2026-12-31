package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.template.DetectedField;
import com.leadmagnet.crm.template.Template;
import com.leadmagnet.crm.template.TemplateService;
import java.time.Clock;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CampaignService {

	private final CampaignRepository campaigns;
	private final FormRepository forms;
	private final TemplateService templates;
	private final Clock clock;

	/** 화면 하나에 필요한 캠페인, 폼, 템플릿 */
	public record CampaignForm(Campaign campaign, Form form, Template template) {

		/** 입력칸의 name과 HTML에 적힌 이름 */
		public Map<String, String> originalLabels() {
			return template.getDetectedFields().stream().collect(Collectors.toMap(DetectedField::key, DetectedField::label));
		}

	}

	public CampaignService(CampaignRepository campaigns, FormRepository forms, TemplateService templates, Clock clock) {
		this.campaigns = campaigns;
		this.forms = forms;
		this.templates = templates;
		this.clock = clock;
	}

	/** 캠페인, 폼, 입력칸을 한 번에 저장 */
	@Transactional
	public CampaignForm create(String name, Long templateId) {
		Template template = templates.getActive(templateId);
		Campaign campaign = campaigns.save(new Campaign(templateId, name));
		Form form = forms.save(new Form(campaign.getId(), template.getDetectedFields()));
		return new CampaignForm(campaign, form, template);
	}

	@Transactional(readOnly = true)
	public CampaignForm get(Long id) {
		return withForm(id, forms.findByCampaignId(id).orElseThrow(CampaignService::notFound));
	}

	@Transactional(readOnly = true)
	public Optional<CampaignForm> findByFormId(Long formId) {
		return forms.findById(formId).map(form -> withForm(form.getCampaignId(), form));
	}

	public void requireExists(Long id) {
		if (!campaigns.existsById(id)) {
			throw notFound();
		}
	}

	@Transactional
	public CampaignForm rename(Long id, String name) {
		CampaignForm found = withForm(id, lock(id));
		found.campaign().rename(name);
		return found;
	}

	/** 입력칸은 새 HTML에 맞춰 다시 만들고 나머지 설정은 유지 */
	@Transactional
	public CampaignForm changeTemplate(Long id, Long templateId) {
		Form form = lock(id);
		form.requireNeverPublished();
		Template template = templates.getActive(templateId);
		form.removeFields();
		// 새 칸과 name이 겹칠 수 있어 삭제를 먼저 반영
		forms.flush();
		form.addFields(template.getDetectedFields());
		// 응답하기 전에 저장 오류 확인
		forms.flush();
		Campaign campaign = campaigns.findById(id).orElseThrow(CampaignService::notFound);
		campaign.changeTemplate(templateId);
		return new CampaignForm(campaign, form, template);
	}

	@Transactional
	public CampaignForm changeForm(Long id, FormSettings settings) {
		Form form = lock(id);
		form.change(settings);
		return withForm(id, form);
	}

	@Transactional
	public CampaignForm changeStatus(Long id, FormStatus status) {
		Form form = lock(id);
		form.changeStatus(status, clock.instant());
		return withForm(id, form);
	}

	/** 같은 폼을 바꾸는 요청은 앞의 요청이 끝난 뒤 실행 */
	@Transactional
	public Form lock(Long campaignId) {
		return forms.lockByCampaignId(campaignId).orElseThrow(CampaignService::notFound);
	}

	private CampaignForm withForm(Long id, Form form) {
		Campaign campaign = campaigns.findById(id).orElseThrow(CampaignService::notFound);
		// 트랜잭션이 끝난 뒤 응답을 만들므로 입력칸을 미리 조회
		form.getFields().size();
		return new CampaignForm(campaign, form, templates.get(campaign.getTemplateId()));
	}

	static ApiException notFound() {
		return new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "캠페인을 찾을 수 없습니다.");
	}

}
