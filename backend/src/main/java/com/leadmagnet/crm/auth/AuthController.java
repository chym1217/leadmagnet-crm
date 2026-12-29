package com.leadmagnet.crm.auth;

import com.leadmagnet.crm.common.ApiException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.CompositeLogoutHandler;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.security.web.authentication.logout.LogoutHandler;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "인증")
@RestController
@RequestMapping("/api/admin/auth")
public class AuthController {

	private final AuthenticationManager authenticationManager;
	private final SessionAuthenticationStrategy sessionStrategy;
	private final SecurityContextRepository contextRepository;
	private final LoginAttempts attempts;
	private final LogoutHandler logoutHandler = new CompositeLogoutHandler(new SecurityContextLogoutHandler(),
			new CookieClearingLogoutHandler("LEADMAGNET-SESSION"));

	public record LoginRequest(
			@NotBlank(message = "아이디를 입력해 주세요.") @Size(max = 50, message = "아이디는 50자까지 입력할 수 있습니다.") String username,
			@NotBlank(message = "비밀번호를 입력해 주세요.") @Size(max = 100, message = "비밀번호는 100자까지 입력할 수 있습니다.") String password) {

		/** 비밀번호가 로그에 남지 않도록 제외 */
		@Override
		public String toString() {
			return "LoginRequest[]";
		}

	}

	public record MeResponse(Long id, String username, String name) {

		static MeResponse of(LoginUser user) {
			return new MeResponse(user.getId(), user.getUsername(), user.getName());
		}

	}

	public AuthController(AuthenticationManager authenticationManager, SessionAuthenticationStrategy sessionStrategy,
			SecurityContextRepository contextRepository, LoginAttempts attempts) {
		this.authenticationManager = authenticationManager;
		this.sessionStrategy = sessionStrategy;
		this.contextRepository = contextRepository;
		this.attempts = attempts;
	}

	@Operation(summary = "로그인", description = "실패가 반복되면 1분 동안 429로 응답")
	@PostMapping("/login")
	public MeResponse login(@Valid @RequestBody LoginRequest body, HttpServletRequest request,
			HttpServletResponse response) {
		String username = Usernames.normalize(body.username());
		String ip = request.getRemoteAddr();
		attempts.begin(username, ip).ifPresent(remaining -> {
			response.setHeader("Retry-After", String.valueOf(remaining.toSeconds() + 1));
			throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "LOGIN_LOCKED",
					"로그인을 여러 번 실패했습니다. 1분 후 다시 시도해 주세요.");
		});

		Authentication authentication;
		try {
			authentication = authenticationManager
				.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(username, body.password()));
		}
		catch (BadCredentialsException e) {
			// 아이디가 있는지 알 수 없도록 같은 문구 사용
			throw new ApiException(HttpStatus.UNAUTHORIZED, "LOGIN_FAILED", "아이디 또는 비밀번호가 올바르지 않습니다.");
		}
		attempts.succeeded(username, ip);

		// 세션 번호와 CSRF 토큰을 새로 발급한 뒤 로그인 정보 저장
		sessionStrategy.onAuthentication(authentication, request, response);
		SecurityContext context = SecurityContextHolder.createEmptyContext();
		context.setAuthentication(authentication);
		SecurityContextHolder.setContext(context);
		contextRepository.saveContext(context, request, response);
		return MeResponse.of((LoginUser) authentication.getPrincipal());
	}

	@Operation(summary = "로그아웃")
	@PostMapping("/logout")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void logout(Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
		logoutHandler.logout(request, response, authentication);
	}

	@Operation(summary = "내 정보")
	@GetMapping("/me")
	public MeResponse me(@AuthenticationPrincipal LoginUser user) {
		return MeResponse.of(user);
	}

}
