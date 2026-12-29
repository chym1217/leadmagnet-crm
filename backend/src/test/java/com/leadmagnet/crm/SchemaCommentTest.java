package com.leadmagnet.crm;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

@IntegrationTest
class SchemaCommentTest {

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	@DisplayName("모든 테이블과 칸에 설명이 있음")
	void everythingHasComment() {
		assertThat(jdbc.queryForList("""
				SELECT table_name FROM information_schema.tables
				WHERE table_schema = DATABASE() AND table_name <> 'flyway_schema_history' AND table_comment = ''
				UNION ALL
				SELECT CONCAT(table_name, '.', column_name) FROM information_schema.columns
				WHERE table_schema = DATABASE() AND table_name <> 'flyway_schema_history' AND column_comment = ''
				""", String.class)).isEmpty();
		assertThat(jdbc.queryForObject("""
				SELECT COUNT(*) FROM information_schema.tables
				WHERE table_schema = DATABASE() AND table_name <> 'flyway_schema_history'
				""", Integer.class)).isEqualTo(8);
	}

}
