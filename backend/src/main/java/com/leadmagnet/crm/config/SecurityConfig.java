package com.leadmagnet.crm.config;

import com.leadmagnet.crm.auth.LoginUser;
import com.leadmagnet.crm.common.ApiError;
import com.leadmagnet.crm.user.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer.FrameOptionsConfig;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter;
import org.springframework.security.web.header.writers.frameoptions.XFrameOptionsHeaderWriter;
import org.springframework.security.web.header.writers.frameoptions.XFrameOptionsHeaderWriter.XFrameOptionsMode;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.NegatedRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import tools.jackson.databind.json.JsonMapper;

@Configuration
public class SecurityConfig {

	private static final String[] SWAGGER_PATHS = { "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**" };

	/** 우리 화면의 iframe에 표시하는 등록 HTML. 관리자 미리보기와 공개 폼 */
	private static final RequestMatcher ISOLATED_HTML = new OrRequestMatcher(
			PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.GET, "/api/admin/templates/*/preview"),
			PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.GET, "/api/public/forms/*/html"));

	@Bean
	public SecurityFilterChain securityFilterChain(HttpSecurity http, CsrfTokenRepository csrfTokenRepository,
			SecurityContextRepository contextRepository, JsonMapper jsonMapper,
			@Value("${springdoc.api-docs.enabled}") boolean swaggerEnabled) throws Exception {
		http.authorizeHttpRequests(auth -> {
			if (swaggerEnabled) {
				auth.requestMatchers(SWAGGER_PATHS).permitAll();
			}
			auth.requestMatchers("/api/admin/auth/login", "/api/public/**", "/actuator/health", "/error").permitAll()
				.requestMatchers("/api/admin/**").authenticated()
				.anyRequest().denyAll();
		})
			// 토큰을 LEADMAGNET-XSRF-TOKEN 쿠키로 보내고 X-XSRF-TOKEN 헤더로 확인. 공개 API는 로그인 정보를 쓰지 않아 제외
			.csrf(csrf -> csrf.spa().csrfTokenRepository(csrfTokenRepository).ignoringRequestMatchers("/api/public/**"))
			// 등록한 HTML만 같은 주소의 iframe에 표시 허용
			.headers(headers -> headers.frameOptions(FrameOptionsConfig::disable)
				.addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(ISOLATED_HTML, new XFrameOptionsHeaderWriter(XFrameOptionsMode.SAMEORIGIN)))
				.addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(new NegatedRequestMatcher(ISOLATED_HTML), new XFrameOptionsHeaderWriter(XFrameOptionsMode.DENY))))
			.securityContext(context -> context.securityContextRepository(contextRepository))
			.exceptionHandling(exceptions -> exceptions
				.authenticationEntryPoint((request, response, e) -> write(jsonMapper, response, 401,
						ApiError.of("LOGIN_REQUIRED", "로그인이 필요합니다.")))
				.accessDeniedHandler((request, response, e) -> write(jsonMapper, response, 403,
						ApiError.of("FORBIDDEN", "요청을 확인할 수 없습니다. 화면을 새로 고친 뒤 다시 시도해 주세요."))))
			.requestCache(AbstractHttpConfigurer::disable)
			.formLogin(AbstractHttpConfigurer::disable)
			.httpBasic(AbstractHttpConfigurer::disable)
			.logout(AbstractHttpConfigurer::disable);
		return http.build();
	}

	private static void write(JsonMapper jsonMapper, HttpServletResponse response, int status, ApiError error)
			throws IOException {
		response.setStatus(status);
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setCharacterEncoding(StandardCharsets.UTF_8);
		response.getWriter().write(jsonMapper.writeValueAsString(error));
	}

	@Bean
	public CsrfTokenRepository csrfTokenRepository() {
		CookieCsrfTokenRepository repository = CookieCsrfTokenRepository.withHttpOnlyFalse();
		// 브라우저는 포트가 달라도 쿠키를 함께 쓰므로, 기본 이름이면 다른 시스템의 토큰이 덮어쓸 수 있음
		repository.setCookieName("LEADMAGNET-XSRF-TOKEN");
		return repository;
	}

	@Bean
	public SecurityContextRepository securityContextRepository() {
		return new HttpSessionSecurityContextRepository();
	}

	/** 로그인할 때 세션 번호와 CSRF 토큰 교체 */
	@Bean
	public SessionAuthenticationStrategy sessionAuthenticationStrategy(CsrfTokenRepository csrfTokenRepository) {
		return new CompositeSessionAuthenticationStrategy(List.of(new ChangeSessionIdAuthenticationStrategy(),
				new CsrfAuthenticationStrategy(csrfTokenRepository)));
	}

	@Bean
	public UserDetailsService userDetailsService(UserRepository users) {
		return username -> users.findByUsername(username)
			.map(LoginUser::new)
			.orElseThrow(() -> new UsernameNotFoundException("운영자를 찾을 수 없습니다."));
	}

	@Bean
	public AuthenticationManager authenticationManager(UserDetailsService userDetailsService,
			PasswordEncoder passwordEncoder) {
		DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetailsService);
		provider.setPasswordEncoder(passwordEncoder);
		return new ProviderManager(provider);
	}

	@Bean
	public PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

}
