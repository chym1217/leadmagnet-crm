package com.leadmagnet.crm;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** 실제 MySQL과 실제 HTTP로 확인하는 테스트. 같은 설정을 써서 서버와 DB를 한 번만 실행. 개발자의 .env는 읽지 않음 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = { "ENV_FILE=none", "app.admin.username=Tester", "app.admin.password=test-password",
				"app.admin.name=테스트 운영자" })
public @interface IntegrationTest {

}
