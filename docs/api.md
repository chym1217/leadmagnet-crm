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
| 405 | 지원하지 않는 요청 방식 |
| 409 | 지금 상태에서 할 수 없음 |
| 413 | 파일 크기 초과 |
| 429 | 요청 횟수 초과 |
| 500 | 서버 오류. `code`는 `SERVER_ERROR`입니다. |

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

### 템플릿 삭제

`DELETE /api/admin/templates/{id}`

사용하는 캠페인이 없을 때만 삭제할 수 있습니다. 준비 중이거나 중지한 캠페인도 사용하는 캠페인에 포함됩니다. 응답은 `204`입니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없습니다. |
| 409 | `TEMPLATE_IN_USE` | 사용하는 캠페인이 있습니다. |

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
      "leadCount": 24,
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
| `leadCount` | 신청자 수 |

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
  "leadCount": 0,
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

### 캠페인 삭제

`DELETE /api/admin/campaigns/{id}`

공개 중이 아니고 신청자가 없을 때만 삭제할 수 있습니다. 신청 폼, 배포 링크, 방문 기록도 함께 삭제됩니다. 응답은 `204`입니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 409 | `CAMPAIGN_IN_USE` | 신청 폼이 공개 중이거나 신청자가 있습니다. |

### 캠페인의 템플릿 변경

`PUT /api/admin/campaigns/{id}/template`

신청 폼을 처음 공개하기 전까지만 변경할 수 있습니다. 입력칸은 새 템플릿에 맞춰 다시 만들고, 나머지 설정은 유지합니다.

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
  "texts": { "title": "1월 인스타 성장 가이드", "description": null, "button": null },
  "originalTexts": { "title": "무료 자료 신청하기", "description": "아래 정보를 입력하고 신청해 주세요.", "button": "신청하기" },
  "completionMessage": "신청해 주셔서 감사합니다.",
  "resourceUrl": "https://example.com/guide",
  "privacyPurpose": "무료 자료 제공 및 안내",
  "retentionMonths": 12,
  "marketingEnabled": true
}
```

| 응답 값 | 설명 |
|---|---|
| `published` | 한 번이라도 공개했는지 여부. `true`면 HTML과 입력칸의 종류를 변경할 수 없습니다. |
| `fields[].originalLabel` | HTML에 적힌 이름 |
| `texts` | 이 캠페인에서 바꾼 제목, 설명, 버튼 문구. 바꾸지 않았으면 `null`입니다. |
| `originalTexts` | HTML의 원래 문구. HTML에 `data-edit` 표시가 없어 수정할 수 없으면 `null`입니다. |
| `resourceUrl` | 신청 완료 화면의 자료 링크. 없으면 `null`입니다. |

### 신청 폼 설정 저장

`PUT /api/admin/campaigns/{id}/form`

```json
{
  "fields": [{ "key": "email", "label": "이메일", "kind": "EMAIL", "required": true }],
  "texts": { "title": "1월 인스타 성장 가이드", "description": null, "button": null },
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
| `texts.title` | 문자열, 100자까지 | 아니요 | 제목. 비우면 HTML의 원래 문구를 표시합니다. 문구는 모두 글자로만 처리하고, 공개한 뒤에도 수정할 수 있습니다. |
| `texts.description` | 문자열, 300자까지 | 아니요 | 설명. 비우면 HTML의 원래 문구를 표시합니다. |
| `texts.button` | 문자열, 30자까지 | 아니요 | 버튼 문구. 비우면 HTML의 원래 문구를 표시합니다. |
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
| 409 | `KIND_LOCKED` | 공개한 적이 있는 신청 폼에서 입력칸의 종류를 변경하려고 합니다. |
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

### 신청자 목록

`GET /api/admin/campaigns/{id}/leads`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `q` | 문자열 | 아니요 | 검색어 |
| `searchBy` | `NAME`, `EMAIL`, `PHONE` | 아니요 | 검색할 항목. 비우면 이름, 이메일, 연락처에서 모두 찾습니다. |
| `channel` | `INSTAGRAM`, `X`, `YOUTUBE`, `THREADS` | 아니요 | 신청한 채널. 여러 개는 쉼표로 잇습니다. 예: `INSTAGRAM,THREADS` |
| `marketing` | `true`, `false` | 아니요 | 광고 수신 동의 여부 |
| `page` | 숫자 | 아니요 | 1부터 시작. 기본값 `1` |
| `size` | `20`, `50`, `100` | 아니요 | 기본값 `20` |

응답 `200`. 최근에 신청한 순서입니다.

```json
{
  "items": [
    {
      "id": 1,
      "name": "홍길동",
      "email": "hong@example.com",
      "phone": "01012345678",
      "answers": [{ "key": "topic", "label": "관심 있는 주제", "kind": "ETC", "values": ["영상 편집"] }],
      "marketingAgreed": false,
      "channel": "INSTAGRAM",
      "createdAt": "2026-12-29T09:00:00Z"
    }
  ],
  "page": 1,
  "size": 20,
  "total": 1,
  "channelCounts": { "INSTAGRAM": 1, "X": 0, "YOUTUBE": 0, "THREADS": 0 }
}
```

| 응답 값 | 설명 |
|---|---|
| `name`, `email`, `phone` | 받지 않았으면 `null` |
| `answers` | 이름, 이메일, 연락처를 뺀 나머지 답변 |
| `marketingAgreed` | 광고 수신 동의 여부. 동의를 받지 않는 신청 폼이면 `null` |
| `channelCounts` | 채널별 신청자 수. 검색어와 동의 여부는 적용하고, `channel`은 적용하지 않습니다. |

개인정보에 동의하지 않으면 신청할 수 없으므로, 목록의 신청자는 모두 개인정보에 동의했습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_PAGE`, `BAD_REQUEST` | `page`, `size`, `searchBy`, `channel`, `marketing`이 허용한 값이 아닙니다. |
| 404 | `CAMPAIGN_NOT_FOUND` | 캠페인이 없습니다. |

### 신청자 상세

`GET /api/admin/leads/{id}`

응답 `200`

```json
{
  "id": 1,
  "campaignId": 1,
  "channel": "INSTAGRAM",
  "answers": [
    { "key": "email", "label": "이메일", "kind": "EMAIL", "values": ["hong@example.com"] },
    { "key": "topic", "label": "관심 있는 주제", "kind": "ETC", "values": ["영상 편집"] }
  ],
  "consentedAt": "2026-12-29T09:00:00Z",
  "consentText": "[필수] 개인정보 수집 및 이용 동의\n목적: 무료 자료 제공 및 안내\n항목: 이메일, 관심 있는 주제\n보유 기간: 1년\n동의를 거부할 수 있으며, 거부하면 신청할 수 없습니다.",
  "marketingAgreed": null,
  "createdAt": "2026-12-29T09:00:00Z"
}
```

| 응답 값 | 설명 |
|---|---|
| `answers` | 신청 폼의 순서와 같습니다. `label`은 신청할 때의 표시 이름, `values`는 입력하거나 고른 내용입니다. 입력하지 않으면 빈 목록입니다. |
| `consentText` | 동의할 때 본 문구 |
| `marketingAgreed` | 광고 수신 동의 여부. 동의를 받지 않는 신청 폼이면 `null` |

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 404 | `LEAD_NOT_FOUND` | 신청자가 없습니다. |

## 공개 폼 제출

로그인과 CSRF 토큰이 필요하지 않습니다. `{code}`는 배포 링크 `/f/{code}`의 코드입니다.

모든 API는 링크가 없거나 신청 폼이 공개 상태가 아니면 `404 FORM_NOT_AVAILABLE`로 응답합니다.

### 폼 정보

`GET /api/public/forms/{code}`

응답 `200`

```json
{
  "fields": [{ "key": "email", "label": "받을 이메일", "originalLabel": "이메일", "kind": "EMAIL", "required": true }],
  "texts": { "title": "1월 인스타 성장 가이드", "description": null, "button": null },
  "purpose": "무료 자료 제공 및 안내",
  "retention": "1년",
  "marketing": true,
  "consentVersion": "9f86d081884c7d65"
}
```

| 응답 값 | 설명 |
|---|---|
| `originalLabel` | HTML에 적힌 이름 |
| `kind` | 입력칸의 종류. `EMAIL`, `PHONE`, `NAME`, `ETC`. 신청하기 전에 형식을 안내할 때 사용합니다. |
| `purpose`, `retention` | 개인정보 수집 목적과 보유 기간 |
| `marketing` | 광고 수신 동의를 받는지 여부 |
| `texts` | 이 캠페인에서 바꾼 제목, 설명, 버튼 문구. `null`이면 HTML의 원래 문구를 표시합니다. |
| `consentVersion` | 동의 문구의 버전. 신청할 때 그대로 보냅니다. |

### 폼 HTML

`GET /api/public/forms/{code}/html`

응답 `200`, `text/html`. 등록한 HTML에 표시 이름과 동의 영역을 넣는 스크립트를 추가해 응답합니다. 격리 설정은 [템플릿 미리보기](#템플릿-미리보기)와 같습니다.

### 방문 기록

`POST /api/public/forms/{code}/visits`

요청 값은 없습니다. 응답은 `204`입니다.

- 방문자는 `LEADMAGNET-VISITOR` 쿠키의 임의 번호로 구분합니다. 쿠키가 없으면 응답에서 발급합니다.
- 같은 방문자가 같은 링크를 30분 안에 다시 열면 새로 기록하지 않습니다.
- 로그인한 운영자가 연 것은 기록하지 않습니다.

### 신청

`POST /api/public/forms/{code}/submissions`

```json
{
  "answers": { "email": ["hong@example.com"], "like": ["1", "2"] },
  "privacyAgreed": true,
  "marketingAgreed": false,
  "consentVersion": "9f86d081884c7d65"
}
```

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `answers` | 객체 | 예 | 입력칸의 `key`와 값의 목록. 값이 하나여도 목록으로 보냅니다. |
| `privacyAgreed` | `true` | 예 | 개인정보 수집 및 이용 동의 |
| `marketingAgreed` | `true`, `false` | 예 | 광고 수신 동의. 동의를 받지 않는 신청 폼이면 저장하지 않습니다. |
| `consentVersion` | 문자열 | 예 | [폼 정보](#폼-정보)에서 받은 값 |

새로 저장하면 `201`, 같은 이메일이나 연락처로 이미 신청했으면 저장하지 않고 `200`으로 응답합니다.

```json
{ "alreadySubmitted": false, "completionMessage": "신청해 주셔서 감사합니다.", "resourceUrl": "https://example.com/guide" }
```

이메일은 소문자로, 연락처는 숫자만 저장합니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_INPUT` | 필수 항목이 없거나, 형식이 다르거나, 신청 폼에 없는 항목이나 보기를 보냈습니다. `fieldErrors`에 항목별 이유가 있습니다. |
| 400 | `PRIVACY_REQUIRED` | 개인정보 수집 및 이용에 동의하지 않았습니다. |
| 409 | `CONSENT_CHANGED` | 화면을 연 뒤 동의 문구가 바뀌었습니다. 폼 정보를 다시 조회합니다. |
| 429 | `TOO_MANY_SUBMISSIONS` | 같은 IP에서 1분에 10번 넘게 신청했습니다. `Retry-After` 헤더에 남은 시간(초)이 있습니다. |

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

방문과 신청 기록에서 조회할 때마다 계산합니다. 날짜는 모두 한국 시간 기준입니다.

| 응답 값 | 설명 |
|---|---|
| `visits` | 방문. 같은 방문자가 같은 링크를 30분 안에 다시 열면 한 번으로 셉니다. |
| `visitors` | 방문자. 같은 사람은 묶음마다 1명으로 셉니다. |
| `leads` | 신청. 신청할 때 쓴 링크의 채널로 셉니다. |
| `conversionRate` | 전환율(%). 신청을 방문자로 나눈 값이며 소수 첫째 자리까지 표시합니다. 방문자가 0명이면 `null`입니다. |

같은 사람이 여러 캠페인, 채널, 날짜에 방문하면 전체에서는 1명으로 셉니다. 그래서 항목을 더한 값과 전체 값이 다를 수 있습니다.

### 캠페인별 성과

`GET /api/admin/stats/campaigns`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `from` | 날짜 | 아니요 | 시작일. 예: `2026-12-01`. 없으면 처음부터 계산합니다. |
| `to` | 날짜 | 아니요 | 종료일. 이 날도 포함합니다. 없으면 끝까지 계산합니다. |
| `q` | 문자열 | 아니요 | 캠페인 이름 검색 |
| `status` | `DRAFT`, `OPEN`, `CLOSED` | 아니요 | 신청 폼의 상태. 없으면 전체를 조회합니다. |
| `page` | 숫자 | 아니요 | 페이지. 1부터 시작하고 기본값은 1입니다. |
| `size` | 10, 20, 50 | 아니요 | 한 페이지의 개수. 기본값은 10입니다. |

응답 `200`. 기간 안에 방문이나 신청이 있었던 캠페인만 전환율이 높은 순서로 응답합니다.

```json
{
  "items": [
    {
      "id": 1,
      "name": "1월 인스타 성장 가이드",
      "status": "OPEN",
      "visits": 120,
      "visitors": 96,
      "leads": 24,
      "conversionRate": 25.0
    }
  ],
  "page": 1,
  "size": 10,
  "total": 1
}
```

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_PERIOD` | 시작일이 종료일보다 늦거나, 2000년부터 2099년까지를 벗어난 날짜입니다. |
| 400 | `INVALID_PAGE` | `page`나 `size`가 허용한 값이 아닙니다. |
| 400 | `BAD_REQUEST` | 날짜나 `status`의 형식이 올바르지 않습니다. |

### 채널별 성과

`GET /api/admin/stats/channels`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `from` | 날짜 | 아니요 | 시작일. 예: `2026-12-01`. 없으면 처음부터 계산합니다. |
| `to` | 날짜 | 아니요 | 종료일. 이 날도 포함합니다. 없으면 끝까지 계산합니다. |

응답 `200`. `total`은 모든 캠페인의 전체 값이고, `channels`에는 채널 4개가 항상 들어 있습니다.

```json
{
  "total": { "visits": 150, "visitors": 110, "leads": 30, "conversionRate": 27.3 },
  "channels": [
    { "channel": "INSTAGRAM", "visits": 100, "visitors": 80, "leads": 25, "conversionRate": 31.3 },
    { "channel": "X", "visits": 0, "visitors": 0, "leads": 0, "conversionRate": null },
    { "channel": "YOUTUBE", "visits": 50, "visitors": 40, "leads": 5, "conversionRate": 12.5 },
    { "channel": "THREADS", "visits": 0, "visitors": 0, "leads": 0, "conversionRate": null }
  ]
}
```

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_PERIOD` | 시작일이 종료일보다 늦거나, 2000년부터 2099년까지를 벗어난 날짜입니다. |
| 400 | `BAD_REQUEST` | 날짜의 형식이 올바르지 않습니다. |

### 기간별 성과

`GET /api/admin/stats/timeline`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `from` | 날짜 | 아니요 | 시작일. 예: `2026-12-01`. 없으면 처음부터 계산합니다. |
| `to` | 날짜 | 아니요 | 종료일. 이 날도 포함합니다. 없으면 끝까지 계산합니다. |
| `unit` | `DAY`, `WEEK`, `MONTH` | 아니요 | 묶는 단위. 기본값은 `DAY`이고, 한 주는 월요일에 시작합니다. |
| `campaignId` | 숫자 | 아니요 | 이 캠페인만 계산합니다. 없으면 모든 캠페인을 계산합니다. |

응답 `200`. 오래된 순서입니다. 첫 기록이 있는 날부터 종료일이나 오늘까지, 기록이 없는 날도 0으로 포함합니다.

```json
{
  "items": [
    { "from": "2026-12-28", "to": "2026-12-28", "visits": 30, "visitors": 28, "leads": 7, "conversionRate": 25.0 },
    { "from": "2026-12-29", "to": "2026-12-29", "visits": 0, "visitors": 0, "leads": 0, "conversionRate": null }
  ]
}
```

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_PERIOD` | 시작일이 종료일보다 늦거나, 2000년부터 2099년까지를 벗어난 날짜입니다. |
| 400 | `BAD_REQUEST` | 날짜, `unit`, `campaignId`의 형식이 올바르지 않습니다. |
| 404 | `CAMPAIGN_NOT_FOUND` | 캠페인이 없습니다. |

### 캠페인 하나의 성과

`GET /api/admin/campaigns/{id}/stats`

| 요청 값 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `from` | 날짜 | 아니요 | 시작일. 예: `2026-12-01`. 없으면 처음부터 계산합니다. |
| `to` | 날짜 | 아니요 | 종료일. 이 날도 포함합니다. 없으면 끝까지 계산합니다. |

응답 `200`. [채널별 성과](#채널별-성과)와 같은 모양이며, 이 캠페인의 값만 들어 있습니다.

| 상태 코드 | `code` | 언제 |
|---|---|---|
| 400 | `INVALID_PERIOD` | 시작일이 종료일보다 늦거나, 2000년부터 2099년까지를 벗어난 날짜입니다. |
| 400 | `BAD_REQUEST` | 날짜의 형식이 올바르지 않습니다. |
| 404 | `CAMPAIGN_NOT_FOUND` | 캠페인이 없습니다. |
