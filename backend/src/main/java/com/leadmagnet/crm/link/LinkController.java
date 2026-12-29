package com.leadmagnet.crm.link;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "배포 링크")
@RestController
@RequestMapping("/api/admin/campaigns/{campaignId}/links")
public class LinkController {

	private final LinkService service;

	public record CreateRequest(@NotNull(message = "채널을 선택해 주세요.") Channel channel) {
	}

	/** @param path 신청 폼 주소의 경로. 도메인은 접속한 주소를 사용 */
	public record LinkResponse(Channel channel, String code, String path, Instant createdAt) {

		static LinkResponse of(Link link) {
			return new LinkResponse(link.getChannel(), link.getCode(), "/f/" + link.getCode(), link.getCreatedAt());
		}

	}

	public LinkController(LinkService service) {
		this.service = service;
	}

	@Operation(summary = "배포 링크 목록")
	@GetMapping
	public List<LinkResponse> list(@PathVariable Long campaignId) {
		return service.find(campaignId).stream().map(LinkResponse::of).toList();
	}

	@Operation(summary = "배포 링크 만들기", description = "채널마다 하나. 이미 있으면 있던 링크를 200으로 응답")
	@PostMapping
	public ResponseEntity<LinkResponse> create(@PathVariable Long campaignId, @Valid @RequestBody CreateRequest request) {
		LinkService.Result result = service.create(campaignId, request.channel());
		return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
			.body(LinkResponse.of(result.link()));
	}

}
