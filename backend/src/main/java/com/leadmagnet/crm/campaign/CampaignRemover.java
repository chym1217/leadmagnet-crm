package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** 캠페인과 폼, 입력칸, 배포 링크, 방문 기록 삭제. 신청자가 있으면 삭제하지 않음 */
@Component
public class CampaignRemover {

	private final JdbcClient jdbc;

	private record LockedForm(Long id, FormStatus status) {
	}

	public CampaignRemover(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public long leadCount(Long campaignId) {
		return jdbc.sql("SELECT COUNT(*) FROM leads d JOIN forms f ON f.id = d.form_id WHERE f.campaign_id = :id")
			.param("id", campaignId)
			.query(Long.class)
			.single();
	}

	/**
	 * 신청 저장은 외래키 확인으로 폼을 잠그므로, 폼을 먼저 잠그면 진행 중인 신청이 끝난 뒤 신청자 수를 확인.
	 * 잠금을 기다리는 동안 저장된 신청도 보이도록 READ COMMITTED 사용
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void delete(Long campaignId) {
		LockedForm form = jdbc.sql("SELECT id, status FROM forms WHERE campaign_id = :id FOR UPDATE")
			.param("id", campaignId)
			.query((rs, row) -> new LockedForm(rs.getLong("id"), FormStatus.valueOf(rs.getString("status"))))
			.optional()
			.orElseThrow(CampaignService::notFound);
		if (form.status() == FormStatus.OPEN || leadCount(campaignId) > 0) {
			throw new ApiException(HttpStatus.CONFLICT, "CAMPAIGN_IN_USE", "공개 중이거나 신청자가 있는 캠페인은 삭제할 수 없습니다.");
		}
		// 방문 기록과 같은 순서로 잠가 교착 방지
		jdbc.sql("SELECT id FROM links WHERE form_id = :id FOR UPDATE").param("id", form.id()).query(Long.class).list();
		jdbc.sql("DELETE v FROM visits v JOIN links l ON l.id = v.link_id WHERE l.form_id = :id")
			.param("id", form.id())
			.update();
		jdbc.sql("DELETE FROM links WHERE form_id = :id").param("id", form.id()).update();
		jdbc.sql("DELETE FROM form_fields WHERE form_id = :id").param("id", form.id()).update();
		jdbc.sql("DELETE FROM forms WHERE id = :id").param("id", form.id()).update();
		jdbc.sql("DELETE FROM campaigns WHERE id = :id").param("id", campaignId).update();
	}

}
