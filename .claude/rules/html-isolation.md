---
paths:
  - "backend/src/**/template/**"
  - "backend/src/**/publicform/**"
  - "backend/src/**/config/**"
  - "frontend/src/app/f/**"
  - "frontend/src/features/templates/**"
  - "frontend/src/features/public-form/**"
  - "frontend/next.config.ts"
  - "e2e/tests/**"
---

# 등록 HTML 격리 규칙

등록한 HTML은 **공격자가 작성했다고 가정**한다. 관리자와 공개 폼이 같은 주소를 쓰므로, 아래 설정이 하나라도 빠지면 관리자 권한이 노출될 수 있다.

## 반드시 지킬 것

1. `sandbox` iframe에서만 실행한다. `allow-same-origin`, `allow-top-navigation`, `allow-popups`는 넣지 않는다.
2. HTML 응답 자체에도 CSP `sandbox`를 넣는다. iframe 없이 주소를 직접 열어도 격리되어야 한다.
3. HTML 응답의 CSP로 외부 통신을 막는다. `default-src 'none'`에서 시작하고 `connect-src`는 열지 않으며, `form-action 'none'`으로 둔다.
4. 관리자 미리보기와 공개 폼에 **같은 격리**를 적용한다. `dangerouslySetInnerHTML`로 표시하지 않는다.
5. 밖으로 나오는 값은 `postMessage`로 받는 신청 값과 완료 화면의 색뿐이다. 받는 쪽은 `event.source`가 그 iframe인지, 모양과 길이가 맞는지 확인한다.
   격리된 iframe의 `event.origin`은 `"null"`이라 origin만으로 보낸 곳을 판단하지 않는다.
6. 서버는 받은 값을 다시 검사한다. 폼에 없는 칸은 저장하지 않는다.
7. 캠페인의 문구는 글자로만 넣는다. HTML 문자열을 이어 붙이지 않고 파서로 교체한다.
8. 원본 HTML은 고치지 않고 저장한다. 문구, 동의 영역, 연결 스크립트는 내보낼 때 넣는다.

## 동의 영역

- 개인정보 동의는 항상, 광고 수신 동의는 폼 설정이 켜져 있을 때만 표시한다.
- 등록 HTML의 스크립트가 동의를 대신 체크할 수 있는 한계는 ADR에 적는다.

## 테스트

- 새 경로를 만들면 악성 HTML 브라우저 테스트에 추가한다: 쿠키 읽기, 관리자 API 호출, 부모 화면 접근, 화면 이동, 외부 전송.
