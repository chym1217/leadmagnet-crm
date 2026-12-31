# API 문서

- [1. 전체 API](#1-전체-api)
- [2. 공통 규칙](#2-공통-규칙)

## 1. 전체 API

API 이름을 누르면 상세 명세로 이동합니다.

### 1.1 인증 ([auth.md](api/auth.md))

| API&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; | Method | Endpoint |
|:---|:---|:---|
| [1.1.1 로그인](api/auth.md#111-로그인) | `POST` | `/api/admin/auth/login` |
| [1.1.2 로그아웃](api/auth.md#112-로그아웃) | `POST` | `/api/admin/auth/logout` |
| [1.1.3 내 정보](api/auth.md#113-내-정보) | `GET` | `/api/admin/auth/me` |

### 1.2 폼 관리 ([forms.md](api/forms.md))

### 1.2.1 HTML 템플릿

| API&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; | Method | Endpoint |
|:---|:---|:---|
| [1.2.1.1 템플릿 목록](api/forms.md#1211-템플릿-목록) | `GET` | `/api/admin/templates` |
| [1.2.1.2 HTML 검사](api/forms.md#1212-html-검사) | `POST` | `/api/admin/templates/analyze` |
| [1.2.1.3 HTML 등록](api/forms.md#1213-html-등록) | `POST` | `/api/admin/templates` |
| [1.2.1.4 템플릿 상세](api/forms.md#1214-템플릿-상세) | `GET` | `/api/admin/templates/{id}` |
| [1.2.1.5 템플릿 사용 여부 변경](api/forms.md#1215-템플릿-사용-여부-변경) | `PATCH` | `/api/admin/templates/{id}` |
| [1.2.1.6 템플릿 삭제](api/forms.md#1216-템플릿-삭제) | `DELETE` | `/api/admin/templates/{id}` |
| [1.2.1.7 템플릿 미리보기](api/forms.md#1217-템플릿-미리보기) | `GET` | `/api/admin/templates/{id}/preview` |

### 1.2.2 캠페인과 신청 폼

| API&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; | Method | Endpoint |
|:---|:---|:---|
| [1.2.2.1 캠페인 목록](api/forms.md#1221-캠페인-목록) | `GET` | `/api/admin/campaigns` |
| [1.2.2.2 캠페인 만들기](api/forms.md#1222-캠페인-만들기) | `POST` | `/api/admin/campaigns` |
| [1.2.2.3 캠페인 상세](api/forms.md#1223-캠페인-상세) | `GET` | `/api/admin/campaigns/{id}` |
| [1.2.2.4 캠페인 이름 수정](api/forms.md#1224-캠페인-이름-수정) | `PATCH` | `/api/admin/campaigns/{id}` |
| [1.2.2.5 캠페인 삭제](api/forms.md#1225-캠페인-삭제) | `DELETE` | `/api/admin/campaigns/{id}` |
| [1.2.2.6 캠페인 템플릿 변경](api/forms.md#1226-캠페인-템플릿-변경) | `PUT` | `/api/admin/campaigns/{id}/template` |
| [1.2.2.7 신청 폼 설정 조회](api/forms.md#1227-신청-폼-설정-조회) | `GET` | `/api/admin/campaigns/{id}/form` |
| [1.2.2.8 신청 폼 설정 저장](api/forms.md#1228-신청-폼-설정-저장) | `PUT` | `/api/admin/campaigns/{id}/form` |
| [1.2.2.9 신청 폼 공개와 중지](api/forms.md#1229-신청-폼-공개와-중지) | `PATCH` | `/api/admin/campaigns/{id}/form/status` |

### 1.2.3 신청자

| API&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; | Method | Endpoint |
|:---|:---|:---|
| [1.2.3.1 신청자 목록](api/forms.md#1231-신청자-목록) | `GET` | `/api/admin/campaigns/{id}/leads` |
| [1.2.3.2 신청자 상세](api/forms.md#1232-신청자-상세) | `GET` | `/api/admin/leads/{id}` |

### 1.3 공개 폼 제출 ([public-form.md](api/public-form.md))

| API&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; | Method | Endpoint |
|:---|:---|:---|
| [1.3.1 폼 정보](api/public-form.md#131-폼-정보) | `GET` | `/api/public/forms/{code}` |
| [1.3.2 폼 HTML](api/public-form.md#132-폼-html) | `GET` | `/api/public/forms/{code}/html` |
| [1.3.3 방문 기록](api/public-form.md#133-방문-기록) | `POST` | `/api/public/forms/{code}/visits` |
| [1.3.4 신청](api/public-form.md#134-신청) | `POST` | `/api/public/forms/{code}/submissions` |

### 1.4 배포 링크 ([links.md](api/links.md))

| API&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; | Method | Endpoint |
|:---|:---|:---|
| [1.4.1 배포 링크 목록](api/links.md#141-배포-링크-목록) | `GET` | `/api/admin/campaigns/{id}/links` |
| [1.4.2 배포 링크 만들기](api/links.md#142-배포-링크-만들기) | `POST` | `/api/admin/campaigns/{id}/links` |

### 1.5 성과 조회 ([stats.md](api/stats.md))

| API&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; | Method | Endpoint |
|:---|:---|:---|
| [1.5.1 캠페인별 성과](api/stats.md#151-캠페인별-성과) | `GET` | `/api/admin/stats/campaigns` |
| [1.5.2 채널별 성과](api/stats.md#152-채널별-성과) | `GET` | `/api/admin/stats/channels` |
| [1.5.3 기간별 성과](api/stats.md#153-기간별-성과) | `GET` | `/api/admin/stats/timeline` |
| [1.5.4 개별 캠페인 성과](api/stats.md#154-개별-캠페인-성과) | `GET` | `/api/admin/campaigns/{id}/stats` |

## 2. 공통 규칙

### 2.1 요청과 응답 형식

- Base URL은 `http://localhost:3000`이며, 포트는 `.env`의 `WEB_PORT`로 변경할 수 있습니다.
- 별도로 명시하지 않으면 요청과 응답은 `application/json` 형식입니다.
- 일시는 UTC 기준의 ISO 8601 형식(`2026-12-29T09:00:00Z`), 날짜는 한국 시간 기준의 `YYYY-MM-DD` 형식(`2026-12-29`)입니다.

### 2.2 인증과 CSRF

| 구분 | 경로 | 세션 | CSRF 토큰 |
|---|---|---|---|
| 관리자 API | `/api/admin/**` | 필요 | `GET`을 제외한 요청에 필요 |
| 로그인 | `/api/admin/auth/login` | 불필요 | 필요 |
| 공개 API | `/api/public/**` | 불필요 | 불필요 |

세션은 [로그인](api/auth.md#111-로그인)하면 발급되는 `LEADMAGNET-SESSION` 쿠키로 확인합니다.

CSRF 토큰은 다음 순서로 사용합니다.

1. `GET /api/admin/auth/me`를 호출하면 `LEADMAGNET-XSRF-TOKEN` 쿠키가 발급됩니다. 로그인 전에는 `401`로 응답하지만 쿠키는 발급됩니다.
2. 쿠키 값을 `X-XSRF-TOKEN` 헤더에 넣어 요청합니다.
3. 로그인하면 기존 토큰 쿠키가 삭제됩니다. `GET /api/admin/auth/me`를 다시 호출해 새 토큰을 발급받습니다.

### 2.3 공통 값

| 구분 | 값 |
|---|---|
| 신청 폼 상태 `status` | `DRAFT` 준비 중, `OPEN` 공개, `CLOSED` 중지 |
| 입력칸 종류 `kind` | `NAME` 이름, `EMAIL` 이메일, `PHONE` 연락처, `ETC` 기타 |
| 채널 `channel` | `INSTAGRAM` 인스타그램, `X` X, `YOUTUBE` 유튜브, `THREADS` 스레드 |

### 2.4 페이지네이션

`page`는 1부터 시작하며 기본값은 `1`입니다. `size`의 허용값과 기본값은 API마다 다릅니다.

응답의 `total`은 검색과 필터를 적용한 전체 항목 수입니다.

### 2.5 오류 응답

모든 오류는 같은 구조로 응답합니다.

```json
{
  "code": "INVALID_INPUT",
  "message": "입력한 내용을 확인해 주세요.",
  "fieldErrors": { "username": "아이디를 입력해 주세요." }
}
```

`fieldErrors`의 키는 오류가 발생한 필드의 이름입니다. 중첩된 필드는 `fields[0].label`, `texts.title`처럼 표시합니다. 필드별 사유가 없으면 빈 객체입니다.

여러 API에서 발생하는 공통 오류는 다음과 같습니다. 상세 문서에는 API별 오류만 명시합니다.

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 400 | `BAD_REQUEST` | JSON 형식이나 값의 자료형이 올바르지 않음, 허용하지 않는 값을 전달함, 필수 파라미터나 파일이 없음 |
| 400 | `INVALID_INPUT` | Request Body의 필수 필드가 없거나 길이, 형식 제약을 위반함. [신청](api/public-form.md#134-신청)의 일부 필드는 다른 코드로 응답함 |
| 400 | `INVALID_PAGE` | `page`가 1보다 작거나 100,000보다 큼, `size`가 허용값이 아님 |
| 401 | `LOGIN_REQUIRED` | 세션 없이 관리자 API를 호출함 |
| 403 | `FORBIDDEN` | CSRF 토큰이 없거나 일치하지 않음. 세션보다 먼저 검사함 |

그 외에 없는 경로는 `404 NOT_FOUND`, 지원하지 않는 Method는 `405 METHOD_NOT_ALLOWED`, 지원하지 않는 `Content-Type`은 `415 BAD_REQUEST`, 서버 내부 오류는 `500 SERVER_ERROR`로 응답합니다.
