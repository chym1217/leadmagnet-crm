package com.leadmagnet.crm.lead;

import com.leadmagnet.crm.campaign.CampaignService;
import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.link.Channel;
import java.util.List;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "신청자")
@RestController
@RequestMapping("/api/admin")
public class LeadController {

	private static final Set<Integer> PAGE_SIZES = Set.of(20, 50, 100);

	private final LeadStore leads;
	private final CampaignService campaigns;

	public LeadController(LeadStore leads, CampaignService campaigns) {
		this.leads = leads;
		this.campaigns = campaigns;
	}

	@Operation(summary = "신청자 목록", description = "searchBy를 비우면 이름, 이메일, 연락처에서 모두 검색")
	@GetMapping("/campaigns/{campaignId}/leads")
	public LeadStore.LeadPage list(@PathVariable Long campaignId, @RequestParam(required = false) String q,
			@RequestParam(required = false) LeadStore.SearchBy searchBy, @RequestParam(required = false) List<Channel> channel,
			@RequestParam(required = false) Boolean marketing, @RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "20") int size) {
		PageQuery query = PageQuery.of(q, page, size, PAGE_SIZES);
		campaigns.requireExists(campaignId);
		return leads.find(campaignId, query, new LeadStore.Filter(channel, marketing, searchBy));
	}

	@Operation(summary = "신청자 상세", description = "답변과 동의한 내용")
	@GetMapping("/leads/{id}")
	public LeadStore.Detail detail(@PathVariable Long id) {
		return leads.get(id);
	}

}
