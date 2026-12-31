# 1.2 폼 관리

[← API 목록](../api.md) | [1.2.1 HTML 템플릿](#121-html-템플릿) | [1.2.2 캠페인과 신청 폼](#122-캠페인과-신청-폼) | [1.2.3 신청자](#123-신청자)

## 1.2.1 HTML 템플릿

`{id}`는 템플릿 ID입니다. 템플릿이 없으면 `404 TEMPLATE_NOT_FOUND`로 응답합니다.

### 1.2.1.1 템플릿 목록

`GET /api/admin/templates`

최근에 등록한 순서로 반환합니다.

**Query Parameter**

[페이지네이션](../api.md#24-페이지네이션)을 적용합니다. `size`의 허용값은 `10`, `20`, `50`이며 기본값은 `10`입니다.

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `q` | 문자열 | 아니요 | 템플릿 이름이나 파일 이름의 부분 일치 검색 |
| `active` | 불리언 | 아니요 | 사용 여부. 생략하면 전체를 조회합니다. |

**응답** `200`

```json
{
  "items": [
    {
      "id": 1,
      "name": "가이드 신청 양식",
      "fileName": "guide.html",
      "active": true,
      "fieldLabels": ["이메일", "관심 있는 주제"],
      "campaignCount": 1,
      "createdAt": "2026-12-29T09:00:00Z"
    }
  ],
  "page": 1,
  "size": 10,
  "total": 1
}
```

| 이름 | 설명 |
|---|---|
| `fieldLabels` | HTML에서 찾은 입력칸의 이름 |
| `campaignCount` | 템플릿을 사용하는 캠페인 수. 신청 폼의 상태와 관계없이 모두 포함합니다. |

### 1.2.1.2 HTML 검사

`POST /api/admin/templates/analyze`

HTML에서 입력칸과 수정할 수 있는 문구를 찾아 미리보기와 함께 반환합니다. 파일은 저장하지 않습니다.

**Request Body** `multipart/form-data`

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `file` | 파일, 최대 1MB | 예 | UTF-8로 인코딩한 `.html` 파일 |

**응답** `200`

```json
{
  "fileName": "guide.html",
  "suggestedName": "가이드 신청 양식",
  "fields": [
    { "key": "email", "label": "이메일", "kind": "EMAIL", "inputType": "email", "options": [], "required": true },
    {
      "key": "topic",
      "label": "관심 있는 주제",
      "kind": "ETC",
      "inputType": "select",
      "options": [{ "value": "video", "label": "영상 편집" }, { "value": "writing", "label": "글쓰기" }],
      "required": false
    }
  ],
  "texts": { "title": "인스타 성장 가이드", "description": null, "button": "무료 가이드 받기" },
  "warnings": ["외부 이미지, 폰트, 스크립트 1개는 표시되지 않습니다."],
  "previewHtml": "<!doctype html>..."
}
```

| 이름 | 설명 |
|---|---|
| `suggestedName` | HTML의 `<title>`. 없으면 확장자를 제외한 파일 이름입니다. |
| `fields` | 입력칸이 있는 첫 번째 `<form>`에서 찾은 입력칸. `name`이 없는 입력칸, 파일 첨부, `hidden` 입력칸은 제외합니다. |
| `fields[].key` | 입력칸의 `name` |
| `fields[].kind` | 입력칸의 이름과 형태로 추정한 [종류](../api.md#23-공통-값). [신청 폼 설정 저장](#1228-신청-폼-설정-저장)에서 변경할 수 있습니다. |
| `fields[].inputType` | HTML의 입력 형태. 예: `text`, `email`, `select`, `checkbox`, `textarea` |
| `fields[].options` | 드롭다운, 라디오, 체크박스의 선택지. 그 외 입력칸은 빈 배열입니다. |
| `texts` | `data-edit` 속성으로 표시한 제목, 설명, 버튼 문구. 표시가 없으면 `null`입니다. |
| `warnings` | 등록할 수 있지만 표시되지 않거나 잘못 저장될 수 있는 내용의 안내 |
| `previewHtml` | CSP를 `<meta>`로 추가한 HTML. `<meta>`로는 `sandbox`를 적용할 수 없으므로 `allow-same-origin`이 없는 sandbox iframe에서만 표시해야 합니다. |

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 400 | `INVALID_FILE` | 확장자가 `.html`이 아님, 파일이 비어 있음, UTF-8 인코딩이 아님 |
| 400 | `INVALID_HTML` | 신청 폼으로 사용할 수 없는 HTML임. 아래 조건 참고 |
| 413 | `TOO_LARGE` | 파일이 1MB를 초과함 |

`INVALID_HTML`은 다음 경우에 발생합니다.

- `<form>`이 없거나, `<form>`에 저장할 수 있는 입력칸이 없습니다.
- 비밀번호 입력칸이 있습니다.
- 입력칸이 30개를 초과합니다. `name`이 같은 라디오나 체크박스는 한 개로 계산합니다.
- 라디오나 체크박스가 아닌 입력칸의 `name`이 중복됩니다.
- `name`이 100자를 초과합니다.

### 1.2.1.3 HTML 등록

`POST /api/admin/templates`

HTML 원본을 템플릿으로 저장합니다. 등록한 템플릿은 사용 상태(`active: true`)이며, HTML은 수정할 수 없습니다.

**Request Body** `multipart/form-data`

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `file` | 파일, 최대 1MB | 예 | UTF-8로 인코딩한 `.html` 파일 |
| `name` | 문자열, 최대 100자 | 예 | 템플릿 이름 |

**응답** `201`, [템플릿 상세](#1214-템플릿-상세)와 같은 구조

**오류**

[HTML 검사](#1212-html-검사)의 오류와 함께 다음 오류가 발생할 수 있습니다.

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 400 | `INVALID_NAME` | `name`이 공백이거나 100자를 초과함 |

### 1.2.1.4 템플릿 상세

`GET /api/admin/templates/{id}`

**응답** `200`

```json
{
  "id": 1,
  "name": "가이드 신청 양식",
  "fileName": "guide.html",
  "active": true,
  "fields": [
    { "key": "email", "label": "이메일", "kind": "EMAIL", "inputType": "email", "options": [], "required": true },
    { "key": "topic", "label": "관심 있는 주제", "kind": "ETC", "inputType": "select", "options": [{ "value": "video", "label": "영상 편집" }, { "value": "writing", "label": "글쓰기" }], "required": false }
  ],
  "texts": { "title": "인스타 성장 가이드", "description": null, "button": "무료 가이드 받기" },
  "createdAt": "2026-12-29T09:00:00Z"
}
```

`fields`와 `texts`의 구조는 [HTML 검사](#1212-html-검사)와 같습니다.

### 1.2.1.5 템플릿 사용 여부 변경

`PATCH /api/admin/templates/{id}`

사용을 중지한 템플릿은 새 캠페인에서 선택할 수 없습니다. 이미 사용 중인 캠페인에는 영향을 주지 않습니다.

**Request Body**

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `active` | 불리언 | 예 | `true` 사용, `false` 사용 중지 |

**응답** `200`, [템플릿 상세](#1214-템플릿-상세)와 같은 구조

### 1.2.1.6 템플릿 삭제

`DELETE /api/admin/templates/{id}`

사용하는 캠페인이 없을 때만 삭제할 수 있습니다. 신청 폼의 상태와 관계없이 캠페인이 하나라도 있으면 삭제할 수 없습니다.

**응답** `204`, 본문 없음

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 409 | `TEMPLATE_IN_USE` | 템플릿을 사용하는 캠페인이 있음 |

### 1.2.1.7 템플릿 미리보기

`GET /api/admin/templates/{id}/preview`

등록한 HTML을 격리 정책과 함께 반환합니다.

**Query Parameter**

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `form` | 불리언 | 아니요 | `true`이면 표시 이름과 동의 영역을 적용하는 스크립트를 추가합니다. 기본값은 `false`입니다. |

**응답** `200`, `text/html`

등록한 HTML의 스크립트는 실행됩니다. 응답의 `Content-Security-Policy` 헤더로 다음 범위를 제한합니다.

| 정책 | 제한 |
|---|---|
| `sandbox allow-scripts allow-forms` | 별도의 Origin으로 처리해 관리자 화면의 쿠키, 저장소, DOM에 접근할 수 없습니다. |
| `default-src 'none'` | 외부 리소스와 `fetch` 등의 요청을 차단합니다. 인라인 스크립트와 스타일, `data:` 이미지, 폰트, 미디어만 허용합니다. |
| `form-action 'none'` | HTML의 `<form>` 전송을 차단합니다. |
| `frame-ancestors 'self'` | 다른 사이트의 iframe에 표시할 수 없습니다. |

이 정책이 모든 외부 전송을 차단하지는 않습니다. 남은 위험과 선택 근거는 [ADR 0002](../adr/0002-html-isolation.md)를 참고합니다.

## 1.2.2 캠페인과 신청 폼

캠페인마다 신청 폼이 하나씩 있습니다. `{id}`는 캠페인 ID이며, 캠페인이 없으면 `404 CAMPAIGN_NOT_FOUND`로 응답합니다.

**신청 폼의 상태**

| 현재 상태 | 변경할 수 있는 상태 | 신청 |
|---|---|---|
| `DRAFT` 준비 중 | `OPEN` | 불가 |
| `OPEN` 공개 | `CLOSED` | 가능 |
| `CLOSED` 중지 | `OPEN` | 불가 |

**최초 공개 이후의 변경**

한 번이라도 공개하면 중지하더라도 제한이 유지됩니다.

| 구분 | 항목 |
|---|---|
| 변경 불가 | 템플릿, 입력칸의 종류(`kind`) |
| 변경 가능 | 캠페인 이름, 표시 이름, 필수 여부, 제목, 설명, 버튼 문구, 완료 문구, 자료 링크, 수집 목적, 보유 기간, 광고 수신 동의 설정 |

### 1.2.2.1 캠페인 목록

`GET /api/admin/campaigns`

최근에 만든 순서로 반환합니다.

**Query Parameter**

[페이지네이션](../api.md#24-페이지네이션)을 적용합니다. `size`의 허용값은 `10`, `20`, `50`이며 기본값은 `10`입니다.

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `q` | 문자열 | 아니요 | 캠페인 이름이나 템플릿 이름의 부분 일치 검색 |
| `status` | [`status`](../api.md#23-공통-값) | 아니요 | 신청 폼의 상태. 생략하면 전체를 조회합니다. |
| `templateId` | 정수 | 아니요 | 해당 템플릿을 사용하는 캠페인만 조회합니다. |

**응답** `200`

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

| 이름 | 설명 |
|---|---|
| `channels` | 배포 링크가 있는 채널. 없으면 빈 배열입니다. |
| `leadCount` | 전체 기간의 신청자 수 |

### 1.2.2.2 캠페인 만들기

`POST /api/admin/campaigns`

캠페인과 `DRAFT` 상태의 신청 폼을 함께 생성합니다. 입력칸은 템플릿에서 복사하고, 나머지 설정에는 [기본값](#1227-신청-폼-설정-조회)을 적용합니다.

**Request Body**

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `name` | 문자열, 최대 50자 | 예 | 캠페인 이름 |
| `templateId` | 정수 | 예 | 사용할 템플릿 ID |

**응답** `201`, [캠페인 상세](#1223-캠페인-상세)와 같은 구조

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없음 |
| 409 | `TEMPLATE_INACTIVE` | 사용을 중지한 템플릿임 |

### 1.2.2.3 캠페인 상세

`GET /api/admin/campaigns/{id}`

**응답** `200`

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

### 1.2.2.4 캠페인 이름 수정

`PATCH /api/admin/campaigns/{id}`

**Request Body**

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `name` | 문자열, 최대 50자 | 예 | 캠페인 이름 |

**응답** `200`, [캠페인 상세](#1223-캠페인-상세)와 같은 구조

### 1.2.2.5 캠페인 삭제

`DELETE /api/admin/campaigns/{id}`

공개 상태가 아니고 신청자가 없을 때만 삭제할 수 있습니다. 신청 폼과 입력칸, 배포 링크, 방문 기록을 함께 삭제하며, 템플릿은 유지합니다.

**응답** `204`, 본문 없음

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 409 | `CAMPAIGN_IN_USE` | 신청 폼이 공개 상태이거나 신청자가 있음 |

### 1.2.2.6 캠페인 템플릿 변경

`PUT /api/admin/campaigns/{id}/template`

최초 공개 전에만 변경할 수 있습니다. 입력칸은 새 템플릿을 기준으로 초기화하고, 나머지 설정은 유지합니다.

**Request Body**

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `templateId` | 정수 | 예 | 사용할 템플릿 ID |

**응답** `200`, [신청 폼 설정 조회](#1227-신청-폼-설정-조회)와 같은 구조

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 404 | `TEMPLATE_NOT_FOUND` | 템플릿이 없음 |
| 409 | `ALREADY_PUBLISHED` | 한 번 이상 공개한 신청 폼임 |
| 409 | `TEMPLATE_INACTIVE` | 사용을 중지한 템플릿임 |

### 1.2.2.7 신청 폼 설정 조회

`GET /api/admin/campaigns/{id}/form`

**응답** `200`

```json
{
  "status": "DRAFT",
  "published": false,
  "templateId": 1,
  "templateName": "가이드 신청 양식",
  "fields": [
    { "key": "email", "label": "받을 이메일", "originalLabel": "이메일", "kind": "EMAIL", "inputType": "email", "options": [], "required": true },
    { "key": "topic", "label": "관심 있는 주제", "originalLabel": "관심 있는 주제", "kind": "ETC", "inputType": "select", "options": [{ "value": "video", "label": "영상 편집" }, { "value": "writing", "label": "글쓰기" }], "required": false }
  ],
  "texts": { "title": "1월 인스타 성장 가이드", "description": null, "button": null },
  "originalTexts": { "title": "인스타 성장 가이드", "description": null, "button": "무료 가이드 받기" },
  "completionMessage": "신청해 주셔서 감사합니다.",
  "resourceUrl": "https://example.com/guide",
  "privacyPurpose": "무료 자료 제공 및 안내",
  "retentionMonths": 12,
  "marketingEnabled": true
}
```

| 이름 | 설명 |
|---|---|
| `published` | 한 번이라도 공개했는지 여부 |
| `fields[].label` | 신청 폼에 표시하는 이름 |
| `fields[].originalLabel` | HTML에서 찾은 입력칸의 이름 |
| `texts` | 캠페인에서 변경한 문구. 변경하지 않은 문구는 `null`입니다. |
| `originalTexts` | HTML의 원래 문구. `data-edit` 속성이 없어 변경할 수 없는 문구는 `null`입니다. |
| `resourceUrl` | 신청 완료 화면의 자료 링크. 설정하지 않으면 `null`입니다. |

새 캠페인의 기본값은 다음과 같습니다.

| 이름 | 기본값 |
|---|---|
| `texts`의 모든 문구, `resourceUrl` | `null` |
| `completionMessage` | `신청해 주셔서 감사합니다.` |
| `privacyPurpose` | `무료 자료 제공 및 안내` |
| `retentionMonths` | `12` |
| `marketingEnabled` | `true` |

### 1.2.2.8 신청 폼 설정 저장

`PUT /api/admin/campaigns/{id}/form`

전체 설정을 교체합니다. 선택 필드를 생략하거나 `null`로 전달하면 기존 값을 유지하지 않고 초기화합니다.

**Request Body**

```json
{
  "fields": [
    { "key": "email", "label": "받을 이메일", "kind": "EMAIL", "required": true },
    { "key": "topic", "label": "관심 있는 주제", "kind": "ETC", "required": false }
  ],
  "texts": { "title": "1월 인스타 성장 가이드", "description": null, "button": null },
  "completionMessage": "신청해 주셔서 감사합니다.",
  "resourceUrl": "https://example.com/guide",
  "privacyPurpose": "무료 자료 제공 및 안내",
  "retentionMonths": 12,
  "marketingEnabled": true
}
```

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `fields` | 배열 | 예 | 신청 폼의 모든 입력칸. 입력칸을 추가하거나 제외할 수 없으며, 순서는 변경되지 않습니다. |
| `fields[].key` | 문자열 | 예 | 입력칸의 `key`. 변경할 수 없습니다. |
| `fields[].label` | 문자열, 최대 50자 | 예 | 표시 이름 |
| `fields[].kind` | [`kind`](../api.md#23-공통-값) | 예 | `NAME`, `EMAIL`, `PHONE`은 각각 한 입력칸에만 지정할 수 있습니다. 드롭다운, 라디오, 체크박스에는 `ETC`만 지정할 수 있습니다. |
| `fields[].required` | 불리언 | 예 | 필수 여부 |
| `texts` | 객체 | 아니요 | 변경할 문구. 생략하면 모두 HTML의 원래 문구로 초기화합니다. |
| `texts.title` | 문자열, 최대 100자 | 아니요 | 제목. 비우면 원래 문구를 사용합니다. |
| `texts.description` | 문자열, 최대 300자 | 아니요 | 설명. 비우면 원래 문구를 사용합니다. |
| `texts.button` | 문자열, 최대 30자 | 아니요 | 버튼 문구. 비우면 원래 문구를 사용합니다. |
| `completionMessage` | 문자열, 최대 300자 | 예 | 신청 완료 문구 |
| `resourceUrl` | URL, 최대 1,000자 | 아니요 | 자료 링크. `http://`나 `https://`로 시작해야 합니다. |
| `privacyPurpose` | 문자열, 최대 200자 | 예 | 개인정보 수집 목적 |
| `retentionMonths` | `6`, `12`, `36` | 예 | 개인정보 보유 기간(개월). 방문자에게 표시하는 값이며, 기간이 지나도 자동으로 삭제하지 않습니다. |
| `marketingEnabled` | 불리언 | 예 | 광고 수신 동의를 받을지 여부 |

`texts`와 `completionMessage`에 포함된 HTML 태그는 실행하지 않고 문자 그대로 표시합니다.

**응답** `200`, [신청 폼 설정 조회](#1227-신청-폼-설정-조회)와 같은 구조

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 400 | `INVALID_FORM` | `fields`의 `key` 구성이 신청 폼과 다름, `kind`의 지정 규칙을 위반함, `retentionMonths`가 허용값이 아님 |
| 409 | `KIND_LOCKED` | 한 번 이상 공개한 신청 폼의 `kind`를 변경함 |
| 409 | `CONTACT_REQUIRED` | 공개 상태에서 필수인 `EMAIL`이나 `PHONE` 입력칸이 하나도 남지 않음 |

### 1.2.2.9 신청 폼 공개와 중지

`PATCH /api/admin/campaigns/{id}/form/status`

공개하려면 `EMAIL`이나 `PHONE` 입력칸 중 하나 이상이 필수여야 합니다. 현재 상태와 같은 값을 전달하면 변경 없이 `200`으로 응답합니다.

**Request Body**

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `status` | `OPEN`, `CLOSED` | 예 | 변경할 상태 |

**응답** `200`, [신청 폼 설정 조회](#1227-신청-폼-설정-조회)와 같은 구조

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 409 | `CONTACT_REQUIRED` | 필수인 `EMAIL`이나 `PHONE` 입력칸이 없는 상태에서 공개함 |
| 409 | `INVALID_STATUS` | `DRAFT`에서 `CLOSED`로 변경하거나, 공개한 뒤 `DRAFT`로 변경함 |

## 1.2.3 신청자

### 1.2.3.1 신청자 목록

`GET /api/admin/campaigns/{id}/leads`

캠페인의 신청자를 최근에 신청한 순서로 반환합니다. `{id}`는 캠페인 ID입니다.

**Query Parameter**

[페이지네이션](../api.md#24-페이지네이션)을 적용합니다. `size`의 허용값은 `20`, `50`, `100`이며 기본값은 `20`입니다. 여러 조건은 AND로 적용합니다.

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `q` | 문자열 | 아니요 | 부분 일치 검색어. 연락처는 숫자, 공백, 하이픈으로만 입력한 경우에 검색합니다. |
| `searchBy` | `NAME`, `EMAIL`, `PHONE` | 아니요 | 검색할 항목. 생략하면 세 항목에서 모두 검색합니다. |
| `channel` | [`channel`](../api.md#23-공통-값) | 아니요 | 유입 채널. 쉼표로 구분해 여러 개를 전달할 수 있습니다. 예: `INSTAGRAM,THREADS` |
| `marketing` | 불리언 | 아니요 | 광고 수신 동의 여부. 값을 지정하면 동의를 받지 않은 신청(`null`)은 제외합니다. |

**응답** `200`

```json
{
  "items": [
    {
      "id": 1,
      "name": null,
      "email": "hong@example.com",
      "phone": null,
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

| 이름 | 설명 |
|---|---|
| `name`, `email`, `phone` | 입력하지 않았으면 `null`입니다. |
| `answers` | 종류가 `ETC`인 답변 |
| `marketingAgreed` | 광고 수신 동의 여부. 신청할 때 동의를 받지 않는 폼이었으면 `null`입니다. |
| `channelCounts` | 채널별 신청자 수. `q`, `searchBy`, `marketing`은 적용하고 `channel`은 적용하지 않습니다. |

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 404 | `CAMPAIGN_NOT_FOUND` | 캠페인이 없음 |

### 1.2.3.2 신청자 상세

`GET /api/admin/leads/{id}`

신청자의 모든 답변과 동의 기록을 조회합니다. `{id}`는 신청자 ID입니다.

**응답** `200`

```json
{
  "id": 1,
  "campaignId": 1,
  "channel": "INSTAGRAM",
  "answers": [
    { "key": "email", "label": "받을 이메일", "kind": "EMAIL", "values": ["hong@example.com"] },
    { "key": "topic", "label": "관심 있는 주제", "kind": "ETC", "values": ["영상 편집"] }
  ],
  "consentedAt": "2026-12-29T09:00:00Z",
  "consentText": "[필수] 개인정보 수집 및 이용 동의\n목적: 무료 자료 제공 및 안내\n항목: 받을 이메일, 관심 있는 주제\n보유 기간: 1년\n동의를 거부할 수 있으며, 거부하면 신청할 수 없습니다.\n\n[선택] 광고성 정보 수신 동의",
  "marketingAgreed": false,
  "createdAt": "2026-12-29T09:00:00Z"
}
```

| 이름 | 설명 |
|---|---|
| `answers` | 모든 입력칸의 답변을 신청 폼의 순서로 반환합니다. |
| `answers[].label` | 신청할 때의 표시 이름. 이후에 변경한 이름은 반영하지 않습니다. |
| `answers[].values` | 입력하거나 선택한 값. 입력하지 않았으면 빈 배열입니다. |
| `consentedAt` | 개인정보 수집 및 이용에 동의한 일시 |
| `consentText` | 동의할 때 표시한 문구 |
| `marketingAgreed` | [신청자 목록](#1231-신청자-목록)과 같습니다. |

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 404 | `LEAD_NOT_FOUND` | 신청자가 없음 |
