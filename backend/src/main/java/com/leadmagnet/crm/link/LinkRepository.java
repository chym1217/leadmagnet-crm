package com.leadmagnet.crm.link;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LinkRepository extends JpaRepository<Link, Long> {

	List<Link> findByFormId(Long formId);

	Optional<Link> findByFormIdAndChannel(Long formId, Channel channel);

	Optional<Link> findByCode(String code);

	boolean existsByCode(String code);

}
