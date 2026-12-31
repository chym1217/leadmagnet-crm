package com.leadmagnet.crm.template;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface TemplateRepository extends JpaRepository<Template, Long> {

	/** 캠페인에서 선택하는 동안 삭제되지 않도록 잠금. 여러 캠페인이 동시에 선택할 수 있음 */
	@Lock(LockModeType.PESSIMISTIC_READ)
	@Query("select t from Template t where t.id = :id")
	Optional<Template> lockForUse(Long id);

	/** 삭제와 사용 여부 변경이 다른 요청과 겹치지 않도록 잠금 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select t from Template t where t.id = :id")
	Optional<Template> lockForChange(Long id);

}
