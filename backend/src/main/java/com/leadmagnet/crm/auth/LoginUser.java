package com.leadmagnet.crm.auth;

import com.leadmagnet.crm.user.User;
import java.util.Collection;
import java.util.List;
import org.springframework.security.core.CredentialsContainer;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

/** 세션에 저장하는 운영자 정보. 로그인 뒤에는 비밀번호 제거 */
public class LoginUser implements UserDetails, CredentialsContainer {

	private final Long id;
	private final String username;
	private final String name;
	private String password;

	public LoginUser(User user) {
		this.id = user.getId();
		this.username = user.getUsername();
		this.name = user.getName();
		this.password = user.getPassword();
	}

	public Long getId() {
		return id;
	}

	public String getName() {
		return name;
	}

	@Override
	public String getUsername() {
		return username;
	}

	@Override
	public String getPassword() {
		return password;
	}

	@Override
	public void eraseCredentials() {
		password = null;
	}

	@Override
	public Collection<? extends GrantedAuthority> getAuthorities() {
		return List.of();
	}

}
