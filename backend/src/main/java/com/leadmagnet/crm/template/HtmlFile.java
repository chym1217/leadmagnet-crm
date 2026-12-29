package com.leadmagnet.crm.template;

import com.leadmagnet.crm.common.ApiException;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

/** 올린 파일의 이름과 내용. 형식을 확인한 뒤에만 생성 */
public record HtmlFile(String name, String html) {

	private static final int MAX_NAME = 255;

	public static HtmlFile read(MultipartFile file) {
		String name = fileName(file.getOriginalFilename());
		if (!name.toLowerCase(Locale.ROOT).endsWith(".html")) {
			throw invalid(".html 파일만 등록할 수 있습니다.");
		}
		String html;
		try {
			// 깨진 글자를 저장하지 않도록 잘못된 바이트는 오류 처리
			html = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(file.getBytes())).toString();
		}
		catch (CharacterCodingException e) {
			throw invalid("파일의 글자를 읽을 수 없습니다. UTF-8로 저장한 뒤 다시 올려 주세요.");
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		html = html.startsWith("\uFEFF") ? html.substring(1) : html;
		if (html.isBlank()) {
			throw invalid("파일이 비어 있습니다.");
		}
		return new HtmlFile(name, html);
	}

	/** 일부 브라우저는 폴더 경로까지 보내므로 파일 이름만 사용 */
	private static String fileName(String original) {
		String name = original == null ? "" : original.substring(Math.max(original.lastIndexOf('/'), original.lastIndexOf('\\')) + 1);
		return name.length() <= MAX_NAME ? name : name.substring(name.length() - MAX_NAME);
	}

	private static ApiException invalid(String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE", message);
	}

}
