package com.leadmagnet.crm.common;

import java.util.Set;
import org.springframework.http.HttpStatus;

/** 모든 목록 API의 검색어와 페이지 */
public record PageQuery(String q, int page, int size) {

	private static final int MAX_PAGE = 100_000;

	public static PageQuery of(String q, int page, int size, Set<Integer> allowedSizes) {
		if (page < 1 || page > MAX_PAGE || !allowedSizes.contains(size)) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAGE", "페이지 정보가 올바르지 않습니다.");
		}
		return new PageQuery(q == null ? "" : q.strip(), page, size);
	}

	public int offset() {
		return (page - 1) * size;
	}

	/** LIKE 검색어. %와 _는 글자 그대로 검색 */
	public String like() {
		return "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
	}

}
