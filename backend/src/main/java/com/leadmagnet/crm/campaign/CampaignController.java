package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.campaign.CampaignService.CampaignForm;
import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.common.PageResponse;
import com.leadmagnet.crm.template.DetectedField.Option;
import com.leadmagnet.crm.template.DetectedTexts;
import com.leadmagnet.crm.template.FieldKind;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "캠페인과 신청 폼")
@RestController
@RequestMapping("/api/admin/campaigns")
public class CampaignController {

	private static final Set<Integer> PAGE_SIZES = Set.of(10, 20, 50);

	private final CampaignService service;
	private final CampaignListQuery listQuery;
	private final CampaignRemover remover;

	public record CreateRequest(
			@NotBlank(message = "캠페인 이름을 입력해 주세요.") @Size(max = 50, message = "캠페인 이름은 50자까지 입력할 수 있습니다.") String name,
			@NotNull(message = "HTML 템플릿을 선택해 주세요.") Long templateId) {

		public CreateRequest {
			name = name == null ? null : name.strip();
		}

	}

	public record NameRequest(
			@NotBlank(message = "캠페인 이름을 입력해 주세요.") @Size(max = 50, message = "캠페인 이름은 50자까지 입력할 수 있습니다.") String name) {

		public NameRequest {
			name = name == null ? null : name.strip();
		}

	}

	public record TemplateRequest(@NotNull(message = "HTML 템플릿을 선택해 주세요.") Long templateId) {
	}

	public record StatusRequest(@NotNull(message = "바꿀 상태를 선택해 주세요.") FormStatus status) {
	}

	public record DetailResponse(Long id, String name, FormStatus status, Long templateId, String templateName,
			long leadCount, Instant createdAt) {

		static DetailResponse of(CampaignForm found, long leadCount) {
			return new DetailResponse(found.campaign().getId(), found.campaign().getName(), found.form().getStatus(),
					found.template().getId(), found.template().getName(), leadCount, found.campaign().getCreatedAt());
		}

	}

	/** @param originalLabel HTML에 적힌 이름. 표시 이름을 바꿨는지 화면에서 비교 */
	public record FieldResponse(String key, String label, String originalLabel, FieldKind kind, String inputType, List<Option> options,
			boolean required) {
	}

	/**
	 * @param published 한 번이라도 공개했는지 여부. true면 HTML과 입력칸 종류 변경 불가
	 * @param texts 이 캠페인에서 바꾼 문구. 바꾸지 않았으면 null
	 * @param originalTexts HTML의 원래 문구. 바꿀 수 없는 문구는 null
	 */
	public record FormResponse(FormStatus status, boolean published, Long templateId, String templateName,
			List<FieldResponse> fields, FormSettings.Texts texts, DetectedTexts originalTexts, String completionMessage, String resourceUrl, String privacyPurpose,
			int retentionMonths, boolean marketingEnabled) {

		static FormResponse of(CampaignForm found) {
			Form form = found.form();
			Map<String, String> originals = found.originalLabels();
			return new FormResponse(form.getStatus(), form.isPublished(), found.template().getId(),
					found.template().getName(),
					form.getFields()
						.stream()
						.map(f -> new FieldResponse(f.getFieldKey(), f.getLabel(),
								originals.get(f.getFieldKey()), f.getKind(), f.getInputType(), f.getOptions(), f.isRequired()))
						.toList(),
					form.getTexts(), found.template().getDetectedTexts(), form.getCompletionMessage(), form.getResourceUrl(), form.getPrivacyPurpose(),
					form.getRetentionMonths(), form.isMarketingEnabled());
		}

	}

	public CampaignController(CampaignService service, CampaignListQuery listQuery, CampaignRemover remover) {
		this.service = service;
		this.listQuery = listQuery;
		this.remover = remover;
	}

	@Operation(summary = "캠페인 목록")
	@GetMapping
	public PageResponse<CampaignListQuery.Item> list(@RequestParam(required = false) String q,
			@RequestParam(required = false) FormStatus status, @RequestParam(required = false) Long templateId,
			@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "10") int size) {
		return listQuery.find(PageQuery.of(q, page, size, PAGE_SIZES), status, templateId);
	}

	@Operation(summary = "캠페인 만들기", description = "신청 폼과 입력칸을 함께 저장")
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public DetailResponse create(@Valid @RequestBody CreateRequest request) {
		return DetailResponse.of(service.create(request.name(), request.templateId()), 0);
	}

	@Operation(summary = "캠페인 상세")
	@GetMapping("/{id}")
	public DetailResponse detail(@PathVariable Long id) {
		return DetailResponse.of(service.get(id), remover.leadCount(id));
	}

	@Operation(summary = "캠페인 이름 수정")
	@PatchMapping("/{id}")
	public DetailResponse rename(@PathVariable Long id, @Valid @RequestBody NameRequest request) {
		return DetailResponse.of(service.rename(id, request.name()), remover.leadCount(id));
	}

	@Operation(summary = "캠페인 삭제", description = "공개 중이 아니고 신청자가 없을 때만 가능. 신청 폼, 배포 링크, 방문 기록도 함께 삭제")
	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		remover.delete(id);
	}

	@Operation(summary = "캠페인의 템플릿 변경", description = "처음 공개하기 전까지만 가능")
	@PutMapping("/{id}/template")
	public FormResponse changeTemplate(@PathVariable Long id, @Valid @RequestBody TemplateRequest request) {
		return FormResponse.of(service.changeTemplate(id, request.templateId()));
	}

	@Operation(summary = "신청 폼 설정 조회")
	@GetMapping("/{id}/form")
	public FormResponse form(@PathVariable Long id) {
		return FormResponse.of(service.get(id));
	}

	@Operation(summary = "신청 폼 설정 저장")
	@PutMapping("/{id}/form")
	public FormResponse changeForm(@PathVariable Long id, @Valid @RequestBody FormSettings request) {
		return FormResponse.of(service.changeForm(id, request));
	}

	@Operation(summary = "신청 폼 공개와 중지")
	@PatchMapping("/{id}/form/status")
	public FormResponse changeStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest request) {
		return FormResponse.of(service.changeStatus(id, request.status()));
	}

}
