# API 문서

- [인증](#인증)
- [폼 관리](#폼-관리)
- [공개 폼 제출](#공개-폼-제출)
- [배포 링크](#배포-링크)
- [성과 조회](#성과-조회)

## 공통 규칙

- 관리자 API는 `/api/admin`으로 시작하고, 로그인해야 사용할 수 있습니다.
- 공개 API는 `/api/public`으로 시작하고, 로그인하지 않아도 사용할 수 있습니다.
- 요청과 응답은 JSON입니다. 다른 형식을 쓰는 API는 그 설명에 따로 적습니다.

### CSRF 토큰

관리자 API에 `GET`이 아닌 요청을 보낼 때는 `LEADMAGNET-XSRF-TOKEN` 쿠키의 값을 `X-XSRF-TOKEN` 헤더에 넣습니다. 쿠키가 없으면 `GET /api/admin/auth/me`를 먼저 호출해 받습니다. 로그인하면 토큰이 바뀝니다.

### 오류 응답

```json
{
  "code": "INVALID_INPUT",
  "message": "입력한 내용을 확인해 주세요.",
  "fieldErrors": { "username": "아이디를 입력해 주세요." }
}
```

| 상태 코드 | 뜻 |
|---|---|
| 400 | 잘못된 값 |
| 401 | 로그인 필요 |
| 403 | CSRF 토큰이 없거나 다름 |
| 404 | 찾을 수 없음 |
| 409 | 지금 상태에서 할 수 없음 |
| 413 | 파일 크기 초과 |
| 429 | 요청 횟수 초과 |

## 인증

로그인하면 서버가 세션을 만들고 `LEADMAGNET-SESSION` 쿠키를 보냅니다. 이후 요청은 이 쿠키로 운영자를 확인합니다. 8시간 동안 요청이 없으면 다시 로그인해야 합니다.

### 로그인

`POST /api/admin/auth/login`

로그인하지 않아도 호출할 수 있지만 CSRF 토큰은 필요합니다. 토큰을 받는 방법은 [공통 규칙](#csrf-토큰)에 있습니다.

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `username` | 문자열, 50자까지 | 예 | 아이디. 대문자와 소문자를 구분하지 않습니다. |
| `password` | 문자열, 100자까지 | 예 | 비밀번호 |

응답 `200`

```json
{ "id": 1, "username": "admin", "name": "운영자" }
```

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT` | 아이디나 비밀번호가 비어 있거나 너무 깁니다. |
| 401 | `LOGIN_FAILED` | 아이디나 비밀번호가 다릅니다. 어느 쪽이 다른지는 알려 주지 않습니다. |
| 403 | `FORBIDDEN` | CSRF 토큰이 없거나 다릅니다. |
| 429 | `LOGIN_LOCKED` | 같은 아이디와 IP로 5번, 또는 한 IP에서 20번 실패했습니다. 1분 뒤 다시 시도할 수 있습니다. 남은 시간(초)은 `Retry-After` 헤더에 있습니다. |

### 로그아웃

`POST /api/admin/auth/logout`

응답 `204`. 서버의 세션을 지웁니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 401 | `LOGIN_REQUIRED` | 로그인하지 않았습니다. |
| 403 | `FORBIDDEN` | CSRF 토큰이 없거나 다릅니다. |

### 내 정보

`GET /api/admin/auth/me`

응답 `200`. 로그인 응답과 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 401 | `LOGIN_REQUIRED` | 로그인하지 않았습니다. |

## 폼 관리

### 템플릿 목록

`GET /api/admin/templates`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `q` | 문자열 | 아니요 | 템플릿 이름이나 파일 이름 검색 |
| `active` | `true`, `false` | 아니요 | 사용 여부. 없으면 전체를 조회합니다. |
| `page` | 숫자 | 아니요 | 페이지. 1부터 시작하고 기본값은 1입니다. |
| `size` | 10, 20, 50 | 아니요 | 한 페이지의 개수. 기본값은 10입니다. |

응답 `200`. 최근에 등록한 순서입니다.

```json
{
  "items": [
    {
      "id": 1,
      "name": "가이드 신청 양식",
      "fileName": "guide.html",
      "active": true,
      "fieldLabels": ["이메일", "이름"],
      "campaignCount": 0,
      "createdAt": "2026-12-29T09:00:00Z"
    }
  ],
  "page": 1,
  "size": 10,
  "total": 1
}
```

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_PAGE` | `page`나 `size`가 허용한 값이 아닙니다. |

### HTML 검사

`POST /api/admin/templates/analyze`

파일을 저장하지 않고, 찾은 입력칸과 문구를 미리보기와 함께 응답합니다. 요청 형식은 `multipart/form-data`입니다.

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `file` | 파일, 1MB까지 | 예 | UTF-8로 저장한 `.html` 파일 |

응답 `200`

```json
{
  "fileName": "guide.html",
  "suggestedName": "가이드 신청 양식",
  "fields": [
    { "key": "email", "label": "이메일", "kind": "EMAIL", "inputType": "email", "options": [], "required": true }
  ],
  "texts": { "title": "인스타 성장 가이드", "description": null, "button": "무료 가이드 받기" },
  "warnings": ["외부 이미지, 폰트, 스크립트 1개는 표시되지 않습니다."],
  "previewHtml": "<!doctype html>..."
}
```

| 응답 값 | 설명 |
|---|---|
| `suggestedName` | HTML의 `title`. 없으면 파일 이름입니다. |
| `fields[].key` | 입력칸의 `name` |
| `fields[].kind` | `NAME`, `EMAIL`, `PHONE`, `ETC` 중 하나 |
| `fields[].options` | 선택 상자, 라디오, 체크박스의 선택지 |
| `texts` | `data-edit`를 붙인 제목, 설명, 버튼 문구. 없으면 `null`입니다. |
| `previewHtml` | 외부 통신을 막은 HTML. `allow-same-origin`이 없는 sandbox iframe에서만 표시해야 합니다. |

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_FILE` | `.html` 파일이 아니거나, 비어 있거나, UTF-8이 아닙니다. |
| 400 | `INVALID_HTML` | `form`이나 저장할 입력칸이 없습니다. 비밀번호 칸이 있거나, `name`이 겹치거나, 입력칸이 30개를 넘을 때도 같습니다. |
| 413 | `TOO_LARGE` | 파일이 1MB를 넘습니다. |

### HTML 등록

`POST /api/admin/templates`

요청 형식은 `multipart/form-data`입니다. 파일은 원본 그대로 저장합니다.

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `file` | 파일, 1MB까지 | 예 | UTF-8로 저장한 `.html` 파일 |
| `name` | 문자열, 100자까지 | 예 | 템플릿 이름 |

응답 `201`. [템플릿 상세](#템플릿-상세)와 같습니다.

오류는 [HTML 검사](#html-검사)와 같고, 아래 오류가 추가됩니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_NAME` | 템플릿 이름이 비어 있거나 100자를 넘습니다. |

### 템플릿 상세

`GET /api/admin/templates/{id}`

응답 `200`

```json
{
  "id": 1,
  "name": "가이드 신청 양식",
  "fileName": "guide.html",
  "active": true,
  "fields": [
    { "key": "email", "label": "이메일", "kind": "EMAIL", "inputType": "email", "options": [], "required": true }
  ],
  "texts": { "title": "인스타 성장 가이드", "description": null, "button": "무료 가이드 받기" },
  "createdAt": "2026-12-29T09:00:00Z"
}
```

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없습니다. |

### 템플릿 사용 여부 변경

`PATCH /api/admin/templates/{id}`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `active` | `true`, `false` | 예 | `false`면 새 캠페인에서 선택할 수 없습니다. |

응답 `200`. [템플릿 상세](#템플릿-상세)와 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT` | `active`가 없습니다. |
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없습니다. |

### 템플릿 미리보기

`GET /api/admin/templates/{id}/preview`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `form` | `true`, `false` | 아니요 | `true`면 캠페인의 표시 이름과 개인정보 동의 영역을 표시하는 스크립트를 함께 보냅니다. 기본값은 `false`입니다. |

응답 `200`. 등록한 HTML을 `text/html`로 보냅니다. 응답의 `Content-Security-Policy` 헤더가 관리자 정보 접근과 외부 통신을 막으므로, 주소를 직접 열어도 격리됩니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없습니다. |

### 캠페인 목록

`GET /api/admin/campaigns`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `q` | 문자열 | 아니요 | 캠페인 이름이나 템플릿 이름 검색 |
| `status` | `DRAFT`, `OPEN`, `CLOSED` | 아니요 | 신청 폼의 상태. 없으면 전체를 조회합니다. |
| `templateId` | 숫자 | 아니요 | 이 템플릿을 사용한 캠페인만 조회합니다. |
| `page` | 숫자 | 아니요 | 페이지. 1부터 시작하고 기본값은 1입니다. |
| `size` | 10, 20, 50 | 아니요 | 한 페이지의 개수. 기본값은 10입니다. |

응답 `200`. 최근에 만든 순서입니다.

```json
{
  "items": [
    {
      "id": 1,
      "name": "1월 인스타 성장 가이드",
      "status": "OPEN",
      "templateName": "가이드 신청 양식",
      "channels": ["INSTAGRAM", "YOUTUBE"],
      "createdAt": "2026-12-29T09:00:00Z"
    }
  ],
  "page": 1,
  "size": 10,
  "total": 1
}
```

| 응답 값 | 설명 |
|---|---|
| `status` | `DRAFT` 준비 중, `OPEN` 공개, `CLOSED` 중지 |
| `channels` | 배포 링크를 만든 채널 |

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_PAGE` | `page`나 `size`가 허용한 값이 아닙니다. |
| 400 | `BAD_REQUEST` | `status`나 `templateId`의 형식이 올바르지 않습니다. |

### 캠페인 만들기

`POST /api/admin/campaigns`

캠페인과 신청 폼을 함께 만듭니다. 입력칸은 템플릿에서 복사하고, 신청 폼의 상태는 `DRAFT`입니다.

```json
{ "name": "1월 인스타 성장 가이드", "templateId": 1 }
```

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `name` | 문자열, 50자까지 | 예 | 캠페인 이름 |
| `templateId` | 숫자 | 예 | 사용할 템플릿 |

응답 `201`. [캠페인 상세](#캠페인-상세)와 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT` | 이름이나 템플릿이 없거나, 이름이 50자를 넘습니다. |
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없습니다. |
| 409 | `TEMPLATE_INACTIVE` | 사용을 중지한 템플릿입니다. |

### 캠페인 상세

`GET /api/admin/campaigns/{id}`

응답 `200`

```json
{
  "id": 1,
  "name": "1월 인스타 성장 가이드",
  "status": "DRAFT",
  "templateId": 1,
  "templateName": "가이드 신청 양식",
  "createdAt": "2026-12-29T09:00:00Z"
}
```

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 404 | `CAMPAIGN_NOT_FOUND` | 캠페인이 없습니다. `/api/admin/campaigns/{id}` 아래의 모든 요청에 적용됩니다. |

### 캠페인 이름 수정

`PATCH /api/admin/campaigns/{id}`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `name` | 문자열, 50자까지 | 예 | 캠페인 이름 |

응답 `200`. [캠페인 상세](#캠페인-상세)와 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT` | 이름이 없거나 50자를 넘습니다. |

### 캠페인의 HTML 바꾸기

`PUT /api/admin/campaigns/{id}/template`

신청 폼을 처음 공개하기 전까지만 바꿀 수 있습니다. 입력칸은 새 템플릿에 맞춰 다시 만들고, 나머지 설정은 유지합니다.

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `templateId` | 숫자 | 예 | 사용할 템플릿 |

응답 `200`. [신청 폼 설정 조회](#신청-폼-설정-조회)와 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT` | `templateId`가 없습니다. |
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없습니다. |
| 409 | `ALREADY_PUBLISHED` | 한 번이라도 공개한 신청 폼입니다. |
| 409 | `TEMPLATE_INACTIVE` | 사용을 중지한 템플릿입니다. |

### 신청 폼 설정 조회

`GET /api/admin/campaigns/{id}/form`

응답 `200`

```json
{
  "status": "DRAFT",
  "published": false,
  "templateId": 1,
  "templateName": "가이드 신청 양식",
  "fields": [
    { "key": "email", "label": "이메일", "originalLabel": "이메일", "kind": "EMAIL", "inputType": "email", "options": [], "required": true }
  ],
  "completionMessage": "신청해 주셔서 감사합니다.",
  "resourceUrl": "https://example.com/guide",
  "privacyPurpose": "무료 자료 제공 및 안내",
  "retentionMonths": 12,
  "marketingEnabled": true
}
```

| 응답 값 | 설명 |
|---|---|
| `published` | 한 번이라도 공개했는지 여부. `true`면 HTML과 입력칸의 종류를 바꿀 수 없습니다. |
| `fields[].originalLabel` | HTML에 적힌 이름 |
| `resourceUrl` | 신청 완료 화면의 자료 링크. 없으면 `null`입니다. |

### 신청 폼 설정 저장

`PUT /api/admin/campaigns/{id}/form`

```json
{
  "fields": [{ "key": "email", "label": "이메일", "kind": "EMAIL", "required": true }],
  "completionMessage": "신청해 주셔서 감사합니다.",
  "resourceUrl": "https://example.com/guide",
  "privacyPurpose": "무료 자료 제공 및 안내",
  "retentionMonths": 12,
  "marketingEnabled": true
}
```

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `fields` | 배열 | 예 | HTML에서 찾은 입력칸 전체. 추가하거나 뺄 수 없습니다. |
| `fields[].label` | 문자열, 50자까지 | 예 | 표시 이름 |
| `fields[].kind` | `NAME`, `EMAIL`, `PHONE`, `ETC` | 예 | `ETC`를 뺀 종류는 각각 한 칸에만 지정할 수 있습니다. 선택하는 칸은 `ETC`만 사용할 수 있습니다. |
| `fields[].required` | `true`, `false` | 예 | 필수 여부 |
| `completionMessage` | 문자열, 300자까지 | 예 | 신청 완료 문구 |
| `resourceUrl` | `http://`나 `https://` 주소, 1000자까지 | 아니요 | 자료 링크 |
| `privacyPurpose` | 문자열, 200자까지 | 예 | 개인정보 수집 목적 |
| `retentionMonths` | 6, 12, 36 | 예 | 개인정보 보유 기간(개월) |
| `marketingEnabled` | `true`, `false` | 예 | 광고 수신 동의를 받을지 여부 |

응답 `200`. [신청 폼 설정 조회](#신청-폼-설정-조회)와 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT` | 필수 값이 없거나, 길이나 주소 형식이 올바르지 않습니다. |
| 400 | `INVALID_FORM` | 입력칸이 HTML과 다르거나, 종류나 보유 기간이 허용한 값이 아닙니다. |
| 409 | `KIND_LOCKED` | 공개한 적이 있는 신청 폼에서 입력칸의 종류를 바꾸려고 합니다. |
| 409 | `CONTACT_REQUIRED` | 공개 중인 신청 폼에서 필수인 이메일과 연락처가 모두 없어집니다. |

### 신청 폼 공개와 중지

`PATCH /api/admin/campaigns/{id}/form/status`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `status` | `OPEN`, `CLOSED` | 예 | `OPEN` 공개, `CLOSED` 중지 |

응답 `200`. [신청 폼 설정 조회](#신청-폼-설정-조회)와 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT`, `BAD_REQUEST` | `status`가 없거나 허용한 값이 아닙니다. |
| 409 | `CONTACT_REQUIRED` | 필수로 받는 이메일이나 연락처가 없습니다. |
| 409 | `INVALID_STATUS` | 준비 중인 신청 폼을 중지하거나, 준비 중으로 되돌리려고 합니다. |

### 신청자

> 작성 예정입니다. 아래는 설계한 목록이며 아직 구현하지 않았습니다.

| 기능 | 요청 | 오류 |
|---|---|---|
| 신청자 목록 | `GET /api/admin/campaigns/{id}/leads` | 400, 404 |
| 신청자 상세 | `GET /api/admin/leads/{id}` | 404 |

## 공개 폼 제출

> 작성 예정입니다. 아래는 설계한 목록이며 아직 구현하지 않았습니다.

| 기능 | 요청 | 오류 |
|---|---|---|
| 폼 정보 | `GET /api/public/forms/{code}` | 404 |
| 폼 HTML | `GET /api/public/forms/{code}/html` | 404 |
| 방문 기록 | `POST /api/public/forms/{code}/visits` | 404 |
| 신청 | `POST /api/public/forms/{code}/submissions` | 400, 404, 429 |

## 배포 링크

### 배포 링크 목록

`GET /api/admin/campaigns/{id}/links`

응답 `200`. 만든 링크만 포함합니다.

```json
[
  { "channel": "INSTAGRAM", "code": "KjPdtF7tgx", "path": "/f/KjPdtF7tgx", "createdAt": "2026-12-29T09:00:00Z" }
]
```

| 응답 값 | 설명 |
|---|---|
| `channel` | `INSTAGRAM`, `X`, `YOUTUBE`, `THREADS` 중 하나 |
| `path` | 신청 폼 주소의 경로. 앞에 서비스 주소를 붙여 사용합니다. |

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 404 | `CAMPAIGN_NOT_FOUND` | 캠페인이 없습니다. |

### 배포 링크 만들기

`POST /api/admin/campaigns/{id}/links`

채널마다 하나씩 만듭니다. 신청 폼을 공개하기 전에도 만들 수 있습니다.

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `channel` | `INSTAGRAM`, `X`, `YOUTUBE`, `THREADS` | 예 | 배포할 채널 |

새로 만들면 `201`, 이미 있으면 있던 링크를 `200`으로 응답합니다. 응답 값은 목록의 항목 하나와 같습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT`, `BAD_REQUEST` | `channel`이 없거나 허용한 값이 아닙니다. |
| 404 | `CAMPAIGN_NOT_FOUND` | 캠페인이 없습니다. |

## 성과 조회

> 작성 예정입니다. 아래는 설계한 목록이며 아직 구현하지 않았습니다.

| 기능 | 요청 | 오류 |
|---|---|---|
| 캠페인별 성과 | `GET /api/admin/stats/campaigns` | 400 |
| 채널별 성과 | `GET /api/admin/stats/channels` | 400 |
| 기간별 성과 | `GET /api/admin/stats/timeline` | 400 |
| 캠페인 하나의 성과 | `GET /api/admin/campaigns/{id}/stats` | 400, 404 |
