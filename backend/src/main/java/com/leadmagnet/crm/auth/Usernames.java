package com.leadmagnet.crm.auth;

import java.util.Locale;

public final class Usernames {

	private Usernames() {
	}

	/** 저장, 조회, 로그인 차단에서 같은 아이디로 취급하기 위한 형태 */
	public static String normalize(String username) {
		return username == null ? "" : username.strip().toLowerCase(Locale.ROOT);
	}

}
