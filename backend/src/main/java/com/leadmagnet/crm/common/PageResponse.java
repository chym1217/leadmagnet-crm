package com.leadmagnet.crm.common;

import java.util.List;

/** 모든 목록 API의 응답. page는 1부터 시작 */
public record PageResponse<T>(List<T> items, int page, int size, long total) {

}
