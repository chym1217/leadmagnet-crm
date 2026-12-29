package com.leadmagnet.crm.lead;

import java.util.List;

/** 저장할 신청. 값은 모두 검사를 마친 상태 */
public record NewLead(Long formId, Long linkId, String visitorId, String name, String email, String phone,
		List<Answer> answers, String consentText, Boolean marketingAgreed) {

	/** 신청자 정보가 로그에 남지 않도록 제외 */
	@Override
	public String toString() {
		return "NewLead[formId=" + formId + "]";
	}

}
