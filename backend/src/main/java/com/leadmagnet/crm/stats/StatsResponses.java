package com.leadmagnet.crm.stats;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.leadmagnet.crm.campaign.FormStatus;
import com.leadmagnet.crm.link.Channel;
import java.time.LocalDate;
import java.util.List;

/** 성과 조회의 응답. 지표 4개는 각 항목에 바로 펼쳐서 표시 */
public final class StatsResponses {

	private StatsResponses() {
	}

	public record CampaignItem(Long id, String name, FormStatus status, @JsonUnwrapped Metrics metrics) {
	}

	public record ChannelItem(Channel channel, @JsonUnwrapped Metrics metrics) {
	}

	/** @param total 여러 채널로 들어온 방문자를 1명으로 센 전체 값 */
	public record Channels(Metrics total, List<ChannelItem> channels) {
	}

	/** @param to 묶음의 마지막 날. 조회한 기간과 오늘을 넘지 않음 */
	public record TimelineItem(LocalDate from, LocalDate to, @JsonUnwrapped Metrics metrics) {
	}

	/** @param items 오래된 순서 */
	public record Timeline(List<TimelineItem> items) {
	}

}
