package com.leadmagnet.crm.template;

import com.leadmagnet.crm.auth.LoginUser;
import com.leadmagnet.crm.common.PageQuery;
import com.leadmagnet.crm.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@Tag(name = "HTML 템플릿")
@RestController
@RequestMapping("/api/admin/templates")
public class TemplateController {

	private static final Set<Integer> PAGE_SIZES = Set.of(10, 20, 50);

	private final TemplateService service;
	private final TemplateListQuery listQuery;

	public record AnalyzeResponse(String fileName, String suggestedName, List<DetectedField> fields,
			DetectedTexts texts, List<String> warnings, String previewHtml) {
	}

	public record DetailResponse(Long id, String name, String fileName, boolean active, List<DetectedField> fields,
			DetectedTexts texts, Instant createdAt) {

		static DetailResponse of(Template template) {
			return new DetailResponse(template.getId(), template.getName(), template.getFileName(), template.isActive(),
					template.getDetectedFields(), template.getDetectedTexts(), template.getCreatedAt());
		}

	}

	public record ActiveRequest(@NotNull(message = "사용 여부를 선택해 주세요.") Boolean active) {
	}

	public TemplateController(TemplateService service, TemplateListQuery listQuery) {
		this.service = service;
		this.listQuery = listQuery;
	}

	@Operation(summary = "템플릿 목록")
	@GetMapping
	public PageResponse<TemplateListQuery.Item> list(@RequestParam(required = false) String q,
			@RequestParam(required = false) Boolean active, @RequestParam(defaultValue = "1") int page,
			@RequestParam(defaultValue = "10") int size) {
		return listQuery.find(PageQuery.of(q, page, size, PAGE_SIZES), active);
	}

	@Operation(summary = "HTML 검사", description = "저장하지 않고 입력칸과 문구를 찾아 미리보기와 함께 응답")
	@PostMapping(path = "/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public AnalyzeResponse analyze(@RequestPart MultipartFile file) {
		HtmlFile html = HtmlFile.read(file);
		HtmlAnalysis analysis = HtmlAnalyzer.analyze(html.html());
		return new AnalyzeResponse(html.name(), suggestedName(analysis, html), analysis.fields(), analysis.texts(),
				analysis.warnings(), IsolatedHtml.inline(html.html()));
	}

	@Operation(summary = "HTML 등록")
	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public DetailResponse register(@RequestPart MultipartFile file, @RequestParam String name,
			@AuthenticationPrincipal LoginUser user) {
		return DetailResponse.of(service.register(user.getId(), name, HtmlFile.read(file)));
	}

	@Operation(summary = "템플릿 상세")
	@GetMapping("/{id}")
	public DetailResponse detail(@PathVariable Long id) {
		return DetailResponse.of(service.get(id));
	}

	@Operation(summary = "템플릿 사용 여부 변경")
	@PatchMapping("/{id}")
	public DetailResponse changeActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest request) {
		return DetailResponse.of(service.changeActive(id, request.active()));
	}

	@Operation(summary = "템플릿 삭제", description = "사용하는 캠페인이 없을 때만 가능")
	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		service.delete(id);
	}

	@Operation(summary = "템플릿 미리보기", description = "격리한 HTML로 응답. form=true면 캠페인 설정을 표시하는 스크립트 포함")
	@GetMapping("/{id}/preview")
	public ResponseEntity<String> preview(@PathVariable Long id,
			@RequestParam(defaultValue = "false") boolean form) {
		String html = service.get(id).getHtml();
		return form ? IsolatedHtml.form(html) : IsolatedHtml.response(html);
	}

	private static String suggestedName(HtmlAnalysis analysis, HtmlFile file) {
		String name = analysis.pageTitle().isEmpty() ? file.name().replaceFirst("(?i)\\.html$", "") : analysis.pageTitle();
		return name.length() <= 100 ? name : name.substring(0, 100);
	}

}
