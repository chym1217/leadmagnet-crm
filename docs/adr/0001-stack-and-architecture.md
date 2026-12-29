# 0001. 기술 스택과 구조

- 상태: 확정
- 날짜: 2026-12-28

## 상황

작성 예정

## 결정

### 기술 스택

- API 서버: Java 21, Spring Boot, Spring Security, JPA
- 화면: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query
- 데이터베이스: MySQL 8.4, 스키마 관리는 Flyway
- API 문서: 제출용은 `docs/api.md`, 개발 중 확인용은 Swagger 화면(springdoc)
- 테스트: JUnit 5, Testcontainers, Playwright

### 구조

- 화면(Next.js) 하나, API 서버(Spring Boot) 하나, MySQL 하나로 구성합니다.
- 관리자 화면과 공개 폼은 같은 Next.js에서 제공합니다.
- 처음 실행하면 화면을 바로 확인할 수 있도록 예시 데이터를 넣습니다. 이름과 연락처는 모두 가짜이고, 설정으로 끌 수 있습니다.
- 브라우저는 화면 주소로만 요청합니다. API 서버와 데이터베이스는 외부에 열지 않습니다.

## 이유

작성 예정

## 고려한 다른 방법

작성 예정

## 한계

작성 예정
