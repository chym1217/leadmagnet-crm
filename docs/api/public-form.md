# 1.3 공개 폼 제출

[← API 목록](../api.md) | [1.3.1 폼 정보](#131-폼-정보) | [1.3.2 폼 HTML](#132-폼-html) | [1.3.3 방문 기록](#133-방문-기록) | [1.3.4 신청](#134-신청)

방문자가 배포 링크로 접속해 신청할 때 사용하는 API입니다. 세션과 CSRF 토큰이 필요하지 않습니다.

`{code}`는 배포 링크 `/f/{code}`의 코드입니다. 링크가 없거나 신청 폼이 공개 상태가 아니면 모든 API가 `404 FORM_NOT_AVAILABLE`로 응답합니다. 단, [신청](#134-신청)은 요청 본문의 형식과 횟수 제한을 먼저 검사합니다.

## 1.3.1 폼 정보

`GET /api/public/forms/{code}`

신청 폼을 표시하고 제출하는 데 필요한 설정을 조회합니다.

**응답** `200`

```json
{
  "fields": [
    { "key": "email", "label": "받을 이메일", "originalLabel": "이메일", "kind": "EMAIL", "required": true },
    { "key": "topic", "label": "관심 있는 주제", "originalLabel": "관심 있는 주제", "kind": "ETC", "required": false }
  ],
  "texts": { "title": "1월 인스타 성장 가이드", "description": null, "button": null },
  "purpose": "무료 자료 제공 및 안내",
  "retention": "1년",
  "marketing": true,
  "consentVersion": "293f943bb880933c"
}
```

| 이름 | 설명 |
|---|---|
| `fields[].key` | HTML 입력칸의 `name` |
| `fields[].originalLabel` | HTML에서 찾은 입력칸의 이름 |
| `texts` | 캠페인에서 변경한 문구. `null`이면 HTML의 원래 문구를 사용합니다. |
| `purpose`, `retention` | 개인정보 수집 목적과 보유 기간 |
| `marketing` | 광고 수신 동의를 받는지 여부 |
| `consentVersion` | 동의 문구의 버전. 신청할 때 그대로 전달합니다. |

## 1.3.2 폼 HTML

`GET /api/public/forms/{code}/html`

등록한 HTML에 표시 이름과 동의 영역을 적용하는 스크립트를 추가해 반환합니다. 격리 정책은 [템플릿 미리보기](forms.md#1217-템플릿-미리보기)와 같습니다.

**응답** `200`, `text/html`

## 1.3.3 방문 기록

`POST /api/public/forms/{code}/visits`

방문을 기록합니다. 요청 본문은 없습니다.

- 방문자는 `LEADMAGNET-VISITOR` 쿠키의 임의 UUID로 식별합니다. 쿠키가 없거나 UUID 형식이 아니면 새로 발급하며, 유효 기간은 마지막 방문부터 1년입니다.
- 같은 방문자가 같은 링크를 다시 열면 마지막 접속 후 30분이 지난 경우에만 새 방문으로 기록합니다.
- 로그인한 운영자의 방문은 기록하지 않습니다.

**응답** `204`, 본문 없음

## 1.3.4 신청

`POST /api/public/forms/{code}/submissions`

**Request Body**

```json
{
  "answers": { "email": ["hong@example.com"], "topic": ["video"] },
  "privacyAgreed": true,
  "marketingAgreed": false,
  "consentVersion": "293f943bb880933c"
}
```

| 이름 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `answers` | 객체 | 예 | 입력칸의 `key`와 값 배열. 값이 하나여도 배열로 전달합니다. |
| `privacyAgreed` | 불리언 | 예 | 개인정보 수집 및 이용 동의. `true`여야 신청할 수 있습니다. |
| `marketingAgreed` | 불리언 | 예 | 광고 수신 동의. 선택 동의이므로 `false`여도 신청할 수 있습니다. 동의를 받지 않는 신청 폼에서는 저장하지 않습니다. |
| `consentVersion` | 문자열 | 예 | [폼 정보](#131-폼-정보)의 `consentVersion` |

**입력값 검사**

서버는 신청 폼 설정을 기준으로 `answers`를 검사합니다. 앞뒤 공백과 빈 값은 제거하며, 선택 항목은 비울 수 있습니다.

| 대상 | 규칙 |
|---|---|
| `NAME` | 최대 100자 |
| `EMAIL`, `ETC`의 이메일 입력칸 | 이메일 형식, 최대 254자. 소문자로 저장합니다. |
| `PHONE` | 숫자 8~15자리. 숫자 외에는 공백, `(`, `)`, `.`, `-`와 맨 앞의 `+`만 허용합니다. 숫자만 저장하며, 앞의 `+82`는 `0`으로 변환합니다. |
| 숫자 입력칸 | 정수나 소수. 음수를 허용합니다. |
| 날짜 입력칸 | `YYYY-MM-DD` 형식의 존재하는 날짜 |
| 선택 입력칸 | HTML 선택지의 `value`만 허용하고, 표시된 문구로 저장합니다. 값은 체크박스와 드롭다운에서만 여러 개를 허용합니다. |
| 그 외 입력칸 | 최대 500자, `textarea`는 최대 2,000자 |

HTML에 지정한 `min`, `max`, `pattern`은 서버에서 검사하지 않습니다.

**중복 신청**

같은 신청 폼에 이메일이나 연락처 중 하나라도 같은 신청이 있으면 중복으로 판단합니다. 새 신청은 저장하지 않고 기존 내용을 유지합니다.

**응답**

| 상태 코드 | 조건 |
|---|---|
| `201` | 신청을 저장함. `alreadySubmitted`는 `false`입니다. |
| `200` | 중복 신청이므로 저장하지 않음. `alreadySubmitted`는 `true`입니다. |

```json
{ "alreadySubmitted": false, "completionMessage": "신청해 주셔서 감사합니다.", "resourceUrl": "https://example.com/guide" }
```

`resourceUrl`은 자료 링크를 설정하지 않았으면 `null`입니다.

신청할 때도 [방문 기록](#133-방문-기록)과 같은 30분 기준으로 방문을 기록합니다. 로그인한 운영자가 신청한 경우에도 기록합니다.

**오류**

| 상태 코드 | `code` | 발생 조건 |
|---|---|---|
| 400 | `INVALID_INPUT` | 입력값 검사를 통과하지 못함. 사유는 `fieldErrors`에 입력칸의 `key`별로 표시함 |
| 400 | `INVALID_INPUT` | 신청 폼에 없는 `key`를 전달함. `fieldErrors`는 빈 객체임 |
| 400 | `BAD_REQUEST` | `privacyAgreed`나 `marketingAgreed`가 없음 |
| 400 | `PRIVACY_REQUIRED` | `privacyAgreed`가 `false`임 |
| 409 | `CONSENT_CHANGED` | `consentVersion`이 없거나 현재 동의 문구와 일치하지 않음. 폼 정보를 다시 조회해 동의를 받아야 함 |
| 429 | `TOO_MANY_SUBMISSIONS` | 같은 IP에서 1분 동안 10번을 초과해 요청함. 실패한 요청도 횟수에 포함하며, 남은 시간(초)은 `Retry-After` 헤더로 전달함 |
