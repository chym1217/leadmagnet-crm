<div align="center">

# 리드마그넷 CRM 운영 시스템

[실행 방법](#실행-방법) &nbsp;|&nbsp; [테스트 방법](#테스트-방법) &nbsp;|&nbsp; [문제 해결](#문제-해결)

</div>

---

## 실행 방법

Docker를 설치하고 실행한 뒤, 저장소 최상위 폴더에서 아래 명령을 입력합니다.

```bash
cp .env.example .env
docker compose up -d --build --wait
```

실행이 끝나면 관리자 화면에 접속합니다.

| 항목 | 값 |
|---|---|
| 주소 | http://localhost:3000/admin |
| 아이디 | `admin` |
| 비밀번호 | `admin1234` |

종료 명령은 다음과 같습니다. 저장한 데이터는 삭제되지 않습니다.

```bash
docker compose down
```

### 실행 환경

| 구분 | 기술 |
|---|---|
| 화면 | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query |
| API 서버 | Java 21, Spring Boot 4.1, Spring Security, Spring Data JPA |
| 데이터베이스 | MySQL 8.4, Flyway |
| 테스트 | JUnit 5, Testcontainers, Playwright |
| 실행 | Docker Compose |

<br>

## 테스트 방법

### 자동 테스트

#### 서버 테스트

API와 업무 규칙을 실제 MySQL에서 검증합니다. JDK 21과 Docker가 필요하며, 테스트용 데이터베이스는 자동으로 생성되고 삭제됩니다.

```bash
cd backend
./gradlew test
```

| 테스트 코드 | 검증 내용 |
|---|---|
| `AuthApiTest` | 로그인과 로그아웃, 미인증 요청 거절, 로그인 실패 제한, CSRF 토큰, 입력값 오류 |
| `LoginAttemptsTest` | 로그인 실패 횟수와 제한 시간 계산 |
| `SwaggerDisabledTest` | 설정하지 않은 경우 API 확인 화면 접근 거절 |
| `SchemaCommentTest` | 모든 테이블과 칼럼의 설명 작성 여부 |

테스트 하나만 실행할 때는 이름을 지정합니다.

```bash
./gradlew test --tests "*AuthApiTest"
```

전체 결과는 `backend/build/reports/tests/test/index.html`에서 확인합니다.

#### 브라우저 테스트

실제 브라우저에서 사용자의 동작을 재현합니다. Node.js 24가 필요하며, 시스템을 실행한 상태에서 진행합니다.

```bash
cd e2e
npm ci
npx playwright install chromium
npm test
```

| 테스트 코드 | 검증 내용 |
|---|---|
| `login.spec.ts` | 로그인 화면 이동, 로그인과 로그아웃, 오류 안내, 첫 화면의 관리자 주소 비노출 |

브라우저가 동작하는 모습을 보면서 실행할 수도 있습니다.

```bash
npm test -- --headed
```

#### 화면 코드 검사

코드 규칙, 타입, 빌드 오류를 검사합니다. Node.js 24가 필요합니다.

```bash
cd frontend
npm ci
npm run lint
npm run typecheck
npm run build
```

### 화면 테스트

시스템을 실행한 상태에서 아래 순서대로 진행합니다.

#### 1. 운영자 로그인

| No | 동작 | 예상 결과 |
|:---:|---|---|
| 1 | 로그인하지 않고 http://localhost:3000/admin/campaigns 에 접속합니다. | 로그인 화면으로 이동합니다. |
| 2 | 틀린 비밀번호로 로그인합니다. | "아이디 또는 비밀번호가 올바르지 않습니다."라는 안내가 표시됩니다. |
| 3 | 올바른 비밀번호로 로그인합니다. | 캠페인 화면으로 이동합니다. |
| 4 | 로그아웃한 뒤 브라우저의 뒤로 가기를 누릅니다. | 관리자 화면이 표시되지 않습니다. |
| 5 | 비밀번호를 5번 틀린 뒤 올바른 비밀번호로 로그인합니다. | 로그인이 1분 동안 제한됩니다. |

### API 테스트

http://localhost:8090/swagger-ui.html 에서 API를 직접 호출할 수 있습니다.

<br>

## 문제 해결

<details>
<summary><b>포트가 이미 사용 중인 경우</b></summary>
<br>

`.env`의 `WEB_PORT`, `API_PORT`, `DB_PORT` 중 충돌하는 포트를 변경한 뒤 다시 실행합니다.

</details>

<details>
<summary><b>변경한 비밀번호가 적용되지 않는 경우</b></summary>
<br>

`.env`의 비밀번호는 처음 실행할 때만 적용됩니다. 아래 명령으로 초기화한 뒤 다시 실행합니다.
**저장한 데이터가 모두 삭제됩니다.**

```bash
docker compose down -v
```

</details>

<details>
<summary><b>실행 중 오류가 발생한 경우</b></summary>
<br>

아래 명령으로 실행 상태와 로그를 확인합니다.

```bash
docker compose ps
docker compose logs backend
```

</details>
