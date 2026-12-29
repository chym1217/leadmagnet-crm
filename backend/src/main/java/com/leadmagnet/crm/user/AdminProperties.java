package com.leadmagnet.crm.user;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.admin")
public record AdminProperties(String username, String password, String name) {

	/** 비밀번호가 로그에 남지 않도록 제외 */
	@Override
	public String toString() {
		return "AdminProperties[username=" + username + "]";
	}

}
