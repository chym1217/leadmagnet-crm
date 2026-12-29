package com.leadmagnet.crm.link;

import com.leadmagnet.crm.campaign.CampaignService;
import java.security.SecureRandom;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LinkService {

	/** 옮겨 적을 때 헷갈리는 0, O, 1, l, I 제외 */
	private static final String CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
	private static final int CODE_LENGTH = 10;

	private final LinkRepository links;
	private final CampaignService campaigns;
	private final SecureRandom random = new SecureRandom();

	/** @param created 새로 만들었으면 true, 이미 있던 링크면 false */
	public record Result(Link link, boolean created) {
	}

	public LinkService(LinkRepository links, CampaignService campaigns) {
		this.links = links;
		this.campaigns = campaigns;
	}

	@Transactional(readOnly = true)
	public List<Link> find(Long campaignId) {
		Long formId = campaigns.get(campaignId).form().getId();
		return links.findByFormId(formId).stream().sorted(Comparator.comparing(Link::getChannel)).toList();
	}

	/** 채널마다 하나. 이미 있으면 새로 만들지 않고 있던 링크 반환 */
	@Transactional
	public Result create(Long campaignId, Channel channel) {
		// 버튼을 연달아 눌러도 하나만 만들도록 폼 잠금
		Long formId = campaigns.lock(campaignId).getId();
		Optional<Link> existing = links.findByFormIdAndChannel(formId, channel);
		if (existing.isPresent()) {
			return new Result(existing.get(), false);
		}
		return new Result(links.saveAndFlush(new Link(formId, channel, newCode())), true);
	}

	/** 다른 캠페인의 주소를 짐작할 수 없도록 임의의 글자 사용 */
	private String newCode() {
		String code;
		do {
			StringBuilder builder = new StringBuilder(CODE_LENGTH);
			for (int i = 0; i < CODE_LENGTH; i++) {
				builder.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
			}
			code = builder.toString();
		}
		while (links.existsByCode(code));
		return code;
	}

}
