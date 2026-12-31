package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.template.DetectedField;
import com.leadmagnet.crm.template.FieldKind;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.springframework.http.HttpStatus;

/** 신청 폼 설정과 공개 규칙 */
@Entity
@Table(name = "forms")
public class Form {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long campaignId;

	@Enumerated(EnumType.STRING)
	@Column(columnDefinition = "varchar(10)")
	private FormStatus status = FormStatus.DRAFT;

	private Instant publishedAt;

	private String title;

	private String description;

	private String buttonText;

	private String completionMessage = "신청해 주셔서 감사합니다.";

	private String resourceUrl;

	private String privacyPurpose = "무료 자료 제공 및 안내";

	private int retentionMonths = 12;

	private boolean marketingEnabled = true;

	@OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
	@JoinColumn(name = "form_id", nullable = false, updatable = false)
	@OrderBy("sortOrder")
	private List<FormField> fields = new ArrayList<>();

	@CreationTimestamp
	private Instant createdAt;

	@UpdateTimestamp
	private Instant updatedAt;

	protected Form() {
	}

	public Form(Long campaignId, List<DetectedField> detected) {
		this.campaignId = campaignId;
		addFields(detected);
	}

	void addFields(List<DetectedField> detected) {
		for (DetectedField field : detected) {
			fields.add(new FormField(field, fields.size() + 1));
		}
	}

	void removeFields() {
		fields.clear();
	}

	void requireNeverPublished() {
		if (isPublished()) {
			throw conflict("ALREADY_PUBLISHED", "공개한 뒤에는 템플릿을 변경할 수 없습니다. 새 캠페인을 만들어 주세요.");
		}
	}

	void change(FormSettings settings) {
		if (!FormSettings.RETENTION_MONTHS.contains(settings.retentionMonths())) {
			throw badRequest("보유 기간은 6개월, 1년, 3년 중에서 선택해 주세요.");
		}
		changeFields(settings.fields());
		if (status == FormStatus.OPEN) {
			requireContact();
		}
		title = settings.texts().title();
		description = settings.texts().description();
		buttonText = settings.texts().button();
		completionMessage = settings.completionMessage();
		resourceUrl = settings.resourceUrl();
		privacyPurpose = settings.privacyPurpose();
		retentionMonths = settings.retentionMonths();
		marketingEnabled = settings.marketingEnabled();
	}

	private void changeFields(List<FormSettings.Field> changes) {
		Map<String, FormField> byKey = fields.stream()
			.collect(Collectors.toMap(FormField::getFieldKey, Function.identity()));
		// HTML에 있는 칸만 받음. 화면을 연 뒤 HTML이 바뀐 경우도 여기서 거절
		Set<String> keys = changes.stream().map(FormSettings.Field::key).collect(Collectors.toSet());
		if (keys.size() != changes.size() || !keys.equals(byKey.keySet())) {
			throw badRequest("입력칸이 지금의 HTML과 다릅니다. 화면을 새로고침한 뒤 다시 저장해 주세요.");
		}
		Set<FieldKind> used = EnumSet.noneOf(FieldKind.class);
		for (FormSettings.Field change : changes) {
			FormField field = byKey.get(change.key());
			FieldKind kind = change.kind();
			if (kind != field.getKind() && isPublished()) {
				throw conflict("KIND_LOCKED", "공개한 뒤에는 입력칸의 종류를 변경할 수 없습니다.");
			}
			if (kind != FieldKind.ETC) {
				if (field.isChoice()) {
					throw badRequest("선택하는 칸의 종류는 기타만 사용할 수 있습니다.");
				}
				// 신청자마다 이름, 이메일, 연락처를 하나씩만 저장
				if (!used.add(kind)) {
					throw badRequest("이름, 이메일, 연락처는 각각 한 칸에만 지정할 수 있습니다.");
				}
			}
			field.change(change.label(), kind, change.required());
		}
	}

	void changeStatus(FormStatus next, Instant now) {
		if (next == status) {
			return;
		}
		if (next == FormStatus.DRAFT || (next == FormStatus.CLOSED && status == FormStatus.DRAFT)) {
			throw conflict("INVALID_STATUS", "지금 상태에서는 변경할 수 없습니다.");
		}
		if (next == FormStatus.OPEN) {
			requireContact();
			if (publishedAt == null) {
				publishedAt = now;
			}
		}
		status = next;
	}

	/** 이메일이나 연락처가 없으면 신청자를 구분하거나 연락할 수 없음 */
	private void requireContact() {
		boolean hasContact = fields.stream()
			.anyMatch(f -> f.isRequired() && (f.getKind() == FieldKind.EMAIL || f.getKind() == FieldKind.PHONE));
		if (!hasContact) {
			throw conflict("CONTACT_REQUIRED", "이메일이나 연락처 중 하나를 필수로 선택해야 신청을 받을 수 있습니다.");
		}
	}

	private static ApiException badRequest(String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FORM", message);
	}

	private static ApiException conflict(String code, String message) {
		return new ApiException(HttpStatus.CONFLICT, code, message);
	}

	public Long getId() {
		return id;
	}

	public Long getCampaignId() {
		return campaignId;
	}

	public FormStatus getStatus() {
		return status;
	}

	public boolean isPublished() {
		return publishedAt != null;
	}

	/** 이 캠페인에서 바꾼 문구. 바꾸지 않은 문구는 null */
	public FormSettings.Texts getTexts() {
		return new FormSettings.Texts(title, description, buttonText);
	}

	public String getCompletionMessage() {
		return completionMessage;
	}

	public String getResourceUrl() {
		return resourceUrl;
	}

	public String getPrivacyPurpose() {
		return privacyPurpose;
	}

	public int getRetentionMonths() {
		return retentionMonths;
	}

	public boolean isMarketingEnabled() {
		return marketingEnabled;
	}

	public List<FormField> getFields() {
		return fields;
	}

}
