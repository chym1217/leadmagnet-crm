package com.leadmagnet.crm.user;

import com.leadmagnet.crm.auth.Usernames;
import java.nio.charset.StandardCharsets;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** 운영자가 한 명도 없을 때만 환경변수의 계정 생성 (회원가입 없음) */
@Component
@Order(1)
public class AdminInitializer implements ApplicationRunner {

	private final UserRepository users;
	private final PasswordEncoder passwordEncoder;
	private final AdminProperties admin;

	public AdminInitializer(UserRepository users, PasswordEncoder passwordEncoder, AdminProperties admin) {
		this.users = users;
		this.passwordEncoder = passwordEncoder;
		this.admin = admin;
	}

	@Override
	public void run(ApplicationArguments args) {
		if (users.count() > 0) {
			return;
		}
		String username = Usernames.normalize(admin.username());
		if (username.isEmpty() || username.length() > 50) {
			throw new IllegalStateException("ADMIN_USERNAME을 1자 이상 50자 이하로 설정해 주세요.");
		}
		String password = admin.password() == null ? "" : admin.password();
		// BCrypt는 72바이트까지만 사용
		if (password.length() < 8 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new IllegalStateException("ADMIN_PASSWORD를 8자 이상, 72바이트 이하로 설정해 주세요.");
		}
		users.save(new User(username, admin.name(), passwordEncoder.encode(password)));
	}

}
