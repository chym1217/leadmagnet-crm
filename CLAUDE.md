# CLAUDE.md

리드마그넷 CRM 저장소에서 Claude가 매번 읽는 공통 규칙.
자세한 규칙은 `.claude/rules/`, 반복 절차는 `.claude/skills/`, 결정한 이유는 `docs/adr/`에 둔다.

## 무엇을 만드나

운영자가 AI로 만든 HTML을 등록해 신청 폼을 만들고, SNS 채널별 링크로 배포한 뒤, 신청자와 성과를 확인하는 시스템.

- 기능을 늘리기보다 **등록, 배포, 신청, 성과 확인**까지의 흐름을 먼저 완성한다.
- 만들지 않는 것: AI 모델 연동, 실제 CRM과 문자와 광고 연동, 범용 폼 빌더, 결제와 계약과 상담사 관리, 회원가입, 메일 발송.

## 구조

| 폴더 | 역할 |
|---|---|
| `backend/` | API 서버. Java 21, Spring Boot 4.1, Spring Security, JPA, Flyway, MySQL 8.4 |
| `frontend/` | 관리자 화면과 공개 신청 폼. Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, TanStack Query |
| `e2e/` | 실제 브라우저 테스트. Playwright |
| `docs/adr/` | 결정 기록 |
| `docs/api.md` | API 문서의 첫 페이지. 상세 설명은 `docs/api/` |

- 브라우저는 Next.js 주소로만 요청하고, Next.js가 `/api`를 API 서버로 전달한다. API 서버와 DB는 외부에 열지 않는다.
- 관리자 화면은 `/admin`, 공개 폼은 `/f/{코드}`, 관리자 API는 `/api/admin`, 공개 API는 `/api/public` 아래에 둔다.

## 일하는 방식

1. 요구사항과 관련 규칙을 확인하고, **작업 보고를 먼저** 한다: 무엇을 어떻게 만들지, 바꿀 파일, 확인 방법.
2. 코드와 테스트를 함께 만든다. 끝나면 `task-completion` 스킬에 따라 **커밋하기 전에 결과를 보고**한다.
3. 등록 HTML을 다루는 코드를 바꾸면 `html-isolation-review`, 제출 전에는 `submission-review` 스킬을 쓴다.
4. 라이브러리, 인프라 추가와 설계 변경은 먼저 승인받는다.
5. 작업과 관계없는 문제는 바로 고치지 않고 보고한다.
6. 요구사항이 불분명하면 합리적으로 가정하고 ADR에 적는다.

## 실행과 테스트

| 하는 일 | 위치 | 명령 |
|---|---|---|
| 전체 실행 | 최상위 | `docker compose up -d --build --wait` |
| 개발할 때 DB만 실행 | 최상위 | `docker compose up -d --wait db` |
| 서버 실행 | `backend` | `./gradlew bootRun` |
| 화면 실행 | `frontend` | `npm run dev` |
| 서버 테스트 (Docker 필요) | `backend` | `./gradlew test` |
| 화면 검사 | `frontend` | `npm run lint`, `npm run typecheck`, `npm run build` |
| 브라우저 테스트 (서버와 화면 실행 후) | `e2e` | `npm test` (설치된 Chrome 사용: `PW_CHANNEL=chrome npm test`) |

- 커밋 전에는 바꾼 부분의 테스트, push 전에는 **전체 테스트**를 실행하고 통과 개수를 보고한다.
- 실패한 테스트를 지우거나 건너뛰지 않는다. 실행하지 않은 테스트를 통과로 적지 않는다.

## 비밀값과 개인정보

- 비밀값은 `.env`에만 둔다. 저장소에는 `.env.example`만 넣고, `.env`의 값은 화면에 출력하지 않는다.
- 신청자의 이메일, 연락처, 답변과 비밀번호를 로그와 오류 응답에 남기지 않는다.
- 테스트 데이터에는 `example.com` 이메일처럼 가짜 값만 쓴다.

## Git

- 제목은 `<type>: 무엇을 어떻게 했는지`. type은 `feat`, `fix`, `refactor`, `test`, `docs`, `chore`.
- 본문에는 이유와 바뀐 것을 2~5줄로 적는다. 가운뎃점은 쓰지 않는다.
- 의미 단위로 나눈다. **커밋과 push는 각각 승인받은 뒤에만** 한다. force push는 하지 않는다.

## 코드 주석

- 명사형으로 짧게 끝낸다. 코드만 봐도 아는 내용은 적지 않고 이유와 주의점만 남긴다.
