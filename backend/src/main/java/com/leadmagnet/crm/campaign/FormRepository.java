package com.leadmagnet.crm.campaign;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface FormRepository extends JpaRepository<Form, Long> {

	Optional<Form> findByCampaignId(Long campaignId);

	/** 공개와 HTML 변경, 링크 만들기가 동시에 실행되지 않도록 잠금 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select f from Form f where f.campaignId = :campaignId")
	Optional<Form> lockByCampaignId(Long campaignId);

}
