package com.leadmagnet.crm.demo;

import com.leadmagnet.crm.campaign.CampaignRepository;
import com.leadmagnet.crm.campaign.CampaignService;
import com.leadmagnet.crm.campaign.Form;
import com.leadmagnet.crm.campaign.FormField;
import com.leadmagnet.crm.campaign.FormSettings;
import com.leadmagnet.crm.campaign.FormStatus;
import com.leadmagnet.crm.lead.Answer;
import com.leadmagnet.crm.link.Channel;
import com.leadmagnet.crm.link.LinkService;
import com.leadmagnet.crm.publicform.ConsentText;
import com.leadmagnet.crm.template.DetectedField.Option;
import com.leadmagnet.crm.template.FieldKind;
import com.leadmagnet.crm.template.HtmlFile;
import com.leadmagnet.crm.template.TemplateService;
import com.leadmagnet.crm.user.UserRepository;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * 캠페인이 하나도 없을 때만 예시 데이터 추가. DEMO_DATA로 켜고 끔.
 * 이름은 임의로 조합하고, 이메일은 example.com, 연락처는 010-0000으로 시작하는 가짜 값만 사용
 */
@Component
@Order(3)
@ConditionalOnProperty(name = "app.demo-data", havingValue = "true")
public class DemoDataInitializer implements ApplicationRunner {

	private static final String PREFIX = "[예시] ";

	/** 파일 이름과 템플릿 이름 */
	private static final Map<String, String> TEMPLATES = Map.of("instagram-guide.html", "인스타그램 성장 가이드", "ai-prompts.html",
			"AI 프롬프트 모음", "seminar.html", "온라인 세미나 신청", "shop-checklist.html", "쇼핑몰 운영 체크리스트", "youtube-check.html",
			"유튜브 채널 진단", "newsletter.html", "뉴스레터 구독");

	/**
	 * @param daysAgo 며칠 전에 만들었는지
	 * @param shares 채널별 유입 비율 (인스타그램, X, 유튜브, 스레드). 0이면 링크를 만들지 않음
	 * @param conversion 방문자 가운데 신청한 비율
	 */
	private record DemoCampaign(String name, String file, FormStatus status, int leads, int daysAgo, List<Integer> shares,
			double conversion, boolean marketing) {
	}

	/** 목록은 나중에 만든 캠페인부터 표시하므로 오래된 순서 */
	private static final List<DemoCampaign> CAMPAIGNS = List.of(
			new DemoCampaign("가을 뉴스레터 구독", "newsletter.html", FormStatus.CLOSED, 41, 100, List.of(2, 2, 0, 1), 0.12, true),
			new DemoCampaign("인스타그램 성장 가이드 무료 배포", "instagram-guide.html", FormStatus.OPEN, 500, 90, List.of(10, 2, 4, 5), 0.29, true),
			new DemoCampaign("숏폼 마케팅 세미나 1기", "seminar.html", FormStatus.CLOSED, 82, 62, List.of(4, 0, 3, 1), 0.27, false),
			new DemoCampaign("AI 프롬프트 50개 나눔", "ai-prompts.html", FormStatus.OPEN, 236, 45, List.of(3, 4, 1, 4), 0.31, true),
			new DemoCampaign("상세 페이지 체크리스트 배포", "shop-checklist.html", FormStatus.OPEN, 118, 30, List.of(5, 1, 1, 2), 0.24, true),
			new DemoCampaign("유튜브 채널 진단 이벤트", "youtube-check.html", FormStatus.OPEN, 64, 21, List.of(1, 0, 7, 0), 0.18, true),
			new DemoCampaign("겨울 숏폼 세미나", "seminar.html", FormStatus.DRAFT, 0, 6, List.of(0, 0, 0, 0), 1, true),
			new DemoCampaign("12월 뉴스레터 구독", "newsletter.html", FormStatus.DRAFT, 0, 4, List.of(0, 0, 0, 0), 1, true));

	private static final String FAMILY_NAMES = "김이박최정강조윤장임한오서신권황안송류홍";
	private static final List<String> GIVEN_NAMES = List.of("민준", "서연", "도윤", "지우", "하준", "서현", "시우", "지민", "수아", "예준",
			"하은", "지호", "윤서", "현우", "채원", "건우", "다은", "유진", "태현", "나연", "승민", "가은", "은지", "동현", "성민");

	/** 직접 입력하는 칸의 답변. 빈 값은 입력하지 않은 경우 */
	private static final Map<String, List<String>> TEXTS = Map.of("company", List.of("초록상점", "한빛스튜디오", "모아커머스", "하루기획", ""),
			"shop", List.of("오늘의살림", "모아옷장", "초록식탁", ""), "question",
			List.of("릴스는 얼마나 자주 올려야 하나요?", "광고비가 적어도 효과가 있을까요?", "", "", ""), "channel_name",
			List.of("매일요리", "퇴근후코딩", "작은정원", "오늘도운동", "한입여행"), "subscribers", List.of("120", "850", "2300", "5400", "12000"));

	private record Visit(Long linkId, String visitorId, Instant at) {
	}

	private record Lead(Long formId, Long linkId, String visitorId, String name, String email, String phone,
			List<Answer> answers, String consentText, Boolean marketing, Instant at) {
	}

	private final CampaignRepository campaigns;
	private final CampaignService campaignService;
	private final TemplateService templates;
	private final LinkService links;
	private final UserRepository users;
	private final EntityManager entityManager;
	private final JdbcTemplate jdbc;
	private final Clock clock;

	public DemoDataInitializer(CampaignRepository campaigns, CampaignService campaignService, TemplateService templates,
			LinkService links, UserRepository users, EntityManager entityManager, JdbcTemplate jdbc, Clock clock) {
		this.campaigns = campaigns;
		this.campaignService = campaignService;
		this.templates = templates;
		this.links = links;
		this.users = users;
		this.entityManager = entityManager;
		this.jdbc = jdbc;
		this.clock = clock;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) throws IOException {
		if (campaigns.count() > 0) {
			return;
		}
		// 실행할 때마다 같은 값이 나오도록 시작 값 고정
		Random random = new Random(20261229);
		Instant now = clock.instant();
		Map<String, Long> templateIds = registerTemplates(now);
		List<Visit> visits = new ArrayList<>();
		List<Lead> leads = new ArrayList<>();
		for (DemoCampaign demo : CAMPAIGNS) {
			create(demo, templateIds.get(demo.file()), now, random, visits, leads);
		}
		save(visits, leads);
	}

	private Map<String, Long> registerTemplates(Instant now) throws IOException {
		Long userId = users.findFirstByOrderById().orElseThrow().getId();
		Map<String, Long> ids = new HashMap<>();
		for (String file : TEMPLATES.keySet().stream().sorted().toList()) {
			String html = new ClassPathResource("demo/" + file).getContentAsString(StandardCharsets.UTF_8);
			Long id = templates.register(userId, PREFIX + TEMPLATES.get(file), new HtmlFile(file, html)).getId();
			jdbc.update("UPDATE templates SET created_at = ? WHERE id = ?", utc(now.minus(Duration.ofDays(110 - ids.size()))), id);
			ids.put(file, id);
		}
		return ids;
	}

	private void create(DemoCampaign demo, Long templateId, Instant now, Random random, List<Visit> visits, List<Lead> leads) {
		Long id = campaignService.create(PREFIX + demo.name(), templateId).campaign().getId();
		Form form = campaignService.lock(id);
		campaignService.changeForm(id, new FormSettings(form.getFields().stream()
			.map(f -> new FormSettings.Field(f.getFieldKey(), f.getLabel(), f.getKind(), f.isRequired()))
			.toList(), null, "신청해 주셔서 감사합니다.\n아래 버튼을 눌러 자료를 확인해 주세요.", "https://example.com/guide",
				TEMPLATES.get(demo.file()) + " 제공 및 안내", 12, demo.marketing()));
		Map<Channel, Long> linkIds = new EnumMap<>(Channel.class);
		if (demo.status() != FormStatus.DRAFT) {
			campaignService.changeStatus(id, FormStatus.OPEN);
			campaignService.changeStatus(id, demo.status());
			for (Channel channel : Channel.values()) {
				if (demo.shares().get(channel.ordinal()) > 0) {
					linkIds.put(channel, links.create(id, channel).link().getId());
				}
			}
		}
		// 시각을 직접 바꾸기 전에 JPA의 변경을 먼저 저장
		entityManager.flush();
		Instant start = now.minus(Duration.ofDays(demo.daysAgo()));
		jdbc.update("UPDATE campaigns SET created_at = ? WHERE id = ?", utc(start), id);
		jdbc.update("UPDATE forms SET created_at = ?, published_at = IF(published_at IS NULL, NULL, ?) WHERE id = ?", utc(start),
				utc(start.plus(Duration.ofHours(1))), form.getId());
		jdbc.update("UPDATE links SET created_at = ? WHERE form_id = ?", utc(start.plus(Duration.ofHours(2))), form.getId());

		Instant opened = start.plus(Duration.ofHours(3));
		Instant ended = demo.status() == FormStatus.CLOSED ? start.plus(Duration.ofDays(35)) : now.minus(Duration.ofHours(1));
		int visitors = (int) Math.round(demo.leads() / demo.conversion());
		for (int i = 0; i < visitors; i++) {
			Long linkId = linkIds.get(pickChannel(demo.shares(), random));
			String visitorId = new UUID(random.nextLong(), random.nextLong()).toString();
			// 처음에 많고 점점 줄어드는 유입
			long offset = (long) (Duration.between(opened, ended).toSeconds() * Math.pow(random.nextDouble(), 1.4));
			Instant first = opened.plusSeconds(offset);
			for (Instant at = first; at.isBefore(ended); at = at.plus(Duration.ofMinutes(60 + random.nextInt(3600)))) {
				visits.add(new Visit(linkId, visitorId, at));
				if (random.nextDouble() > 0.18) {
					break;
				}
			}
			if (i < demo.leads()) {
				leads.add(lead(form, linkId, visitorId, leads.size() + 1, first.plusSeconds(90), random));
			}
		}
	}

	private static Channel pickChannel(List<Integer> shares, Random random) {
		int point = random.nextInt(shares.stream().mapToInt(Integer::intValue).sum());
		for (Channel channel : Channel.values()) {
			point -= shares.get(channel.ordinal());
			if (point < 0) {
				return channel;
			}
		}
		throw new IllegalStateException("채널 비율 오류");
	}

	private static Lead lead(Form form, Long linkId, String visitorId, int number, Instant at, Random random) {
		Map<FieldKind, String> contacts = new EnumMap<>(FieldKind.class);
		List<Answer> answers = new ArrayList<>();
		for (FormField field : form.getFields()) {
			List<String> values = List.of();
			if (field.getKind() == FieldKind.ETC) {
				values = answer(field, random);
			}
			else if (field.isRequired() || random.nextDouble() < 0.7) {
				contacts.put(field.getKind(), switch (field.getKind()) {
					case NAME -> FAMILY_NAMES.charAt(random.nextInt(FAMILY_NAMES.length())) + pick(GIVEN_NAMES, random);
					case EMAIL -> "visitor%04d@example.com".formatted(number);
					default -> "0100000%04d".formatted(number);
				});
			}
			answers.add(new Answer(field.getFieldKey(), field.getLabel(), field.getKind(), values));
		}
		return new Lead(form.getId(), linkId, visitorId, contacts.get(FieldKind.NAME), contacts.get(FieldKind.EMAIL),
				contacts.get(FieldKind.PHONE), answers, ConsentText.of(form),
				form.isMarketingEnabled() ? random.nextDouble() < 0.42 : null, at);
	}

	private static List<String> answer(FormField field, Random random) {
		if (!field.isChoice()) {
			String text = pick(TEXTS.get(field.getFieldKey()), random);
			return text.isEmpty() ? List.of() : List.of(text);
		}
		List<String> labels = field.getOptions().stream().map(Option::label).toList();
		if (field.getInputType().equals("checkbox")) {
			return labels.stream().filter(label -> random.nextDouble() < 0.45).toList();
		}
		return field.isRequired() || random.nextDouble() < 0.85 ? List.of(pick(labels, random)) : List.of();
	}

	/** 명단은 번호 순서로 표시하므로 신청한 순서대로 저장 */
	private void save(List<Visit> visits, List<Lead> leads) {
		visits.sort(Comparator.comparing(Visit::at));
		leads.sort(Comparator.comparing(Lead::at));
		jdbc.batchUpdate("INSERT INTO visits (link_id, visitor_id, last_seen_at, created_at) VALUES (?, ?, ?, ?)",
				visits.stream().map(v -> new Object[] { v.linkId(), v.visitorId(), utc(v.at()), utc(v.at()) }).toList());
		jdbc.batchUpdate("""
				INSERT INTO leads (form_id, link_id, visitor_id, name, email, phone, answers,
				                   consented_at, consent_text, marketing_agreed, created_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				""",
				leads.stream()
					.map(l -> new Object[] { l.formId(), l.linkId(), l.visitorId(), l.name(), l.email(), l.phone(),
							JsonMapper.shared().writeValueAsString(l.answers()), utc(l.at()), l.consentText(), l.marketing(),
							utc(l.at()) })
					.toList());
	}

	private static String pick(List<String> values, Random random) {
		return values.get(random.nextInt(values.size()));
	}

	private static LocalDateTime utc(Instant instant) {
		return LocalDateTime.ofInstant(instant, ZoneOffset.UTC);
	}

}
