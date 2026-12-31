package com.leadmagnet.crm.publicform;

import com.leadmagnet.crm.campaign.CampaignService;
import com.leadmagnet.crm.campaign.CampaignService.CampaignForm;
import com.leadmagnet.crm.campaign.Form;
import com.leadmagnet.crm.campaign.FormStatus;
import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.lead.LeadStore;
import com.leadmagnet.crm.lead.LeadStore.SaveResult;
import com.leadmagnet.crm.lead.NewLead;
import com.leadmagnet.crm.link.Link;
import com.leadmagnet.crm.link.LinkRepository;
import com.leadmagnet.crm.template.FieldKind;
import com.leadmagnet.crm.visit.VisitRecorder;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** 배포 링크로 들어온 방문자의 요청 */
@Service
public class PublicFormService {

	/** DB의 코드 칸은 영문과 숫자만 비교할 수 있어, 한글이 섞인 주소는 조회하기 전에 제외 */
	private static final Pattern CODE = Pattern.compile("[0-9A-Za-z]{1,20}");

	private final LinkRepository links;
	private final CampaignService campaigns;
	private final VisitRecorder visits;
	private final LeadStore leads;

	/** 방문자가 들어온 링크와 공개 중인 폼 */
	public record OpenForm(Link link, CampaignForm campaign) {

		Form form() {
			return campaign.form();
		}

	}

	/** @param saved 새로 저장했으면 true, 이미 신청했으면 false */
	public record Submitted(boolean saved, Form form) {
	}

	public PublicFormService(LinkRepository links, CampaignService campaigns, VisitRecorder visits, LeadStore leads) {
		this.links = links;
		this.campaigns = campaigns;
		this.visits = visits;
		this.leads = leads;
	}

	/** 없는 링크와 공개하지 않은 폼은 구분하지 않고 같은 오류로 응답 */
	public OpenForm open(String code) {
		return Optional.of(code)
			.filter(value -> CODE.matcher(value).matches())
			.flatMap(links::findByCode)
			.flatMap(link -> campaigns.findByFormId(link.getFormId()).map(campaign -> new OpenForm(link, campaign)))
			.filter(found -> found.form().getStatus() == FormStatus.OPEN)
			.orElseThrow(PublicFormService::notAvailable);
	}

	public void visit(String code, String visitorId) {
		record(open(code), visitorId);
	}

	public Submitted submit(String code, String visitorId, Map<String, List<String>> sent, boolean privacyAgreed,
			boolean marketingAgreed, String consentVersion) {
		OpenForm found = open(code);
		Form form = found.form();
		AnswerReader.Result answers = AnswerReader.read(form.getFields(), sent);
		if (!privacyAgreed) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "PRIVACY_REQUIRED", "개인정보 수집 및 이용에 동의해 주세요.");
		}
		String consentText = ConsentText.of(form);
		// 방문자가 보지 않은 문구를 동의한 문구로 저장하지 않도록 확인
		if (!ConsentText.version(consentText).equals(consentVersion)) {
			throw new ApiException(HttpStatus.CONFLICT, "CONSENT_CHANGED", "개인정보 안내가 바뀌었습니다. 다시 확인하고 동의해 주세요.");
		}
		// 방문 기록이 실패했거나 운영자의 확인이라 빠진 경우에도 방문자 없이 신청만 남지 않도록 기록
		record(found, visitorId);
		Map<FieldKind, String> contacts = answers.contacts();
		SaveResult result = leads.save(new NewLead(form.getId(), found.link().getId(), visitorId,
				contacts.get(FieldKind.NAME), contacts.get(FieldKind.EMAIL), contacts.get(FieldKind.PHONE),
				answers.answers(), consentText, form.isMarketingEnabled() ? marketingAgreed : null));
		if (result == SaveResult.FORM_DELETED) {
			throw notAvailable();
		}
		return new Submitted(result == SaveResult.SAVED, form);
	}

	/** 폼을 확인한 직후 캠페인이 삭제되면 없는 링크와 같은 오류로 응답 */
	private void record(OpenForm found, String visitorId) {
		if (!visits.record(found.link().getId(), visitorId)) {
			throw notAvailable();
		}
	}

	private static ApiException notAvailable() {
		return new ApiException(HttpStatus.NOT_FOUND, "FORM_NOT_AVAILABLE", "지금은 신청할 수 없습니다.");
	}

}
