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
| `HtmlAnalyzerTest` | HTML에서 입력칸과 문구 찾기, 신청 폼으로 쓸 수 없는 HTML 거절 |
| `TemplateApiTest` | 기본 템플릿 등록, HTML 등록과 원본 저장, 파일 형식과 크기 제한, 목록 검색, 사용 여부 변경, 미리보기 격리 |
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
| `login.spec.ts` | 로그인 화면 이동, 로그인과 로그아웃, 오류 안내, 첫 화면의 관리자 주소 비노출, 다른 시스템의 쿠키가 있을 때 로그인 |
| `templates.spec.ts` | 기본 템플릿 확인, HTML 등록, 미리보기 크기, 목록 검색, 사용 중지, 프롬프트 복사, 잘못된 파일 안내 |
| `isolation.spec.ts` | 악성 HTML의 관리자 정보 접근과 외부 전송 차단 |

테스트가 등록한 데이터는 이름이 `TEST_`로 시작하며, 실행이 끝나도 남아 있습니다.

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

#### 2. HTML 등록

| No | 동작 | 예상 결과 |
|:---:|---|---|
| 1 | "HTML 템플릿" 메뉴를 누릅니다. | 처음 실행할 때 등록된 "기본 템플릿"이 표시됩니다. |
| 2 | "HTML 등록"을 누르고 `e2e/fixtures/guide-form.html`을 올립니다. | 입력칸 3개의 이름, 입력 형태, 필수 여부와 미리보기가 표시됩니다. |
| 3 | "등록"을 누릅니다. | 템플릿 상세 화면으로 이동합니다. |
| 4 | "크게 보기"를 누르고 "PC"와 "휴대폰"을 번갈아 누릅니다. | 신청 폼이 선택한 화면 크기로 표시됩니다. |
| 5 | "사용 중지"를 누릅니다. | 상태가 "사용 안 함"으로 바뀝니다. |
| 6 | 등록 화면에서 `.txt` 파일을 올립니다. | ".html 파일만 등록할 수 있습니다."라는 안내가 표시되고, "등록" 버튼이 표시되지 않습니다. |
| 7 | `e2e/fixtures/malicious.html`을 올립니다. | 미리보기에 관리자 정보 접근과 외부 전송 시도가 모두 "막힘"으로 표시됩니다. 약 1.5초 뒤 외부 이동까지 차단되어 브라우저의 차단 안내로 바뀝니다. |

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
