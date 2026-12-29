package com.leadmagnet.crm.stats;

import com.leadmagnet.crm.campaign.CampaignService;
import com.leadmagnet.crm.campaign.FormStatus;
import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import java.util.Set;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "성과 조회", description = "from과 to는 한국 날짜이며 종료일 포함. 비우면 전체 기간")
@RestController
@RequestMapping("/api/admin")
public class StatsController {

	private static final Set<Integer> PAGE_SIZES = Set.of(10, 20, 50);

	private final StatsQuery stats;
	private final CampaignService campaigns;

	public StatsController(StatsQuery stats, CampaignService campaigns) {
		this.stats = stats;
		this.campaigns = campaigns;
	}

	@Operation(summary = "캠페인별 성과")
	@GetMapping("/stats/campaigns")
	public PageResponse<StatsResponses.CampaignItem> campaigns(
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate to,
			@RequestParam(required = false) String q, @RequestParam(required = false) FormStatus status,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "10") int size) {
		return stats.campaigns(Period.of(from, to), PageQuery.of(q, page, size, PAGE_SIZES), status);
	}

	@Operation(summary = "전체와 채널별 성과")
	@GetMapping("/stats/channels")
	public StatsResponses.Channels channels(
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate to) {
		return stats.channels(Period.of(from, to), null);
	}

	@Operation(summary = "기간별 성과", description = "campaignId를 넣으면 캠페인 하나만 계산")
	@GetMapping("/stats/timeline")
	public StatsResponses.Timeline timeline(
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate to,
			@RequestParam(defaultValue = "DAY") TimeUnit unit, @RequestParam(required = false) Long campaignId) {
		Period period = Period.of(from, to);
		if (campaignId != null) {
			campaigns.requireExists(campaignId);
		}
		return stats.timeline(period, unit, campaignId);
	}

	@Operation(summary = "캠페인 하나의 전체와 채널별 성과")
	@GetMapping("/campaigns/{campaignId}/stats")
	public StatsResponses.Channels campaign(@PathVariable Long campaignId,
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate to) {
		Period period = Period.of(from, to);
		campaigns.requireExists(campaignId);
		return stats.channels(period, campaignId);
	}

}
