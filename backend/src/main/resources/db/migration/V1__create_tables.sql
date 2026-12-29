-- 시각은 모두 UTC로 저장

CREATE TABLE users (
    id         BIGINT       NOT NULL AUTO_INCREMENT COMMENT '번호',
    username   VARCHAR(50)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL COMMENT '로그인 아이디 (소문자)',
    name       VARCHAR(50)  NOT NULL COMMENT '이름',
    password   VARCHAR(100) NOT NULL COMMENT '암호화한 비밀번호 (BCrypt)',
    created_at DATETIME(6)  NOT NULL COMMENT '만든 시각',
    updated_at DATETIME(6)  NOT NULL COMMENT '고친 시각',
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_username (username)
) COMMENT = '운영자';

CREATE TABLE templates (
    id              BIGINT       NOT NULL AUTO_INCREMENT COMMENT '번호',
    user_id         BIGINT       NOT NULL COMMENT '등록한 운영자 (users.id)',
    name            VARCHAR(100) NOT NULL COMMENT '템플릿 이름',
    file_name       VARCHAR(255) NOT NULL COMMENT '올린 파일 이름',
    html            MEDIUMTEXT   NOT NULL COMMENT 'HTML 원본',
    detected_fields JSON         NOT NULL COMMENT '찾은 입력칸',
    detected_texts  JSON         NOT NULL COMMENT '바꿀 수 있는 문구와 원래 내용',
    active          BOOLEAN      NOT NULL DEFAULT TRUE COMMENT '사용 여부 (끄면 새 캠페인에서 선택 불가)',
    created_at      DATETIME(6)  NOT NULL COMMENT '만든 시각',
    updated_at      DATETIME(6)  NOT NULL COMMENT '고친 시각',
    PRIMARY KEY (id),
    CONSTRAINT fk_templates_user FOREIGN KEY (user_id) REFERENCES users (id)
) COMMENT = 'HTML 템플릿';

CREATE TABLE campaigns (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '번호',
    template_id BIGINT       NOT NULL COMMENT '사용한 템플릿 (templates.id)',
    name        VARCHAR(50)  NOT NULL COMMENT '캠페인 이름',
    created_at  DATETIME(6)  NOT NULL COMMENT '만든 시각',
    updated_at  DATETIME(6)  NOT NULL COMMENT '고친 시각',
    PRIMARY KEY (id),
    CONSTRAINT fk_campaigns_template FOREIGN KEY (template_id) REFERENCES templates (id)
) COMMENT = '캠페인';

CREATE TABLE forms (
    id                 BIGINT        NOT NULL AUTO_INCREMENT COMMENT '번호',
    campaign_id        BIGINT        NOT NULL COMMENT '캠페인 (campaigns.id), 캠페인 하나에 폼 하나',
    status             VARCHAR(10)   NOT NULL DEFAULT 'DRAFT' COMMENT '상태 (DRAFT: 준비 중, OPEN: 공개, CLOSED: 중지)',
    published_at       DATETIME(6)   NULL COMMENT '처음 공개한 시각 (있으면 HTML과 입력칸 종류 변경 불가)',
    title              VARCHAR(100)  NULL COMMENT '바꾼 제목 (비어 있음: HTML의 원래 문구)',
    description        VARCHAR(300)  NULL COMMENT '바꾼 설명 (비어 있음: HTML의 원래 문구)',
    button_text        VARCHAR(30)   NULL COMMENT '바꾼 버튼 문구 (비어 있음: HTML의 원래 문구)',
    completion_message VARCHAR(300)  NOT NULL COMMENT '신청 완료 문구',
    resource_url       VARCHAR(1000) NULL COMMENT '신청 완료 화면의 자료 링크 (비어 있음: 자료 없음)',
    privacy_purpose    VARCHAR(200)  NOT NULL COMMENT '개인정보 수집 목적',
    retention_months   INT           NOT NULL COMMENT '개인정보 보유 기간 (개월)',
    marketing_enabled  BOOLEAN       NOT NULL DEFAULT TRUE COMMENT '광고 수신 동의를 받을지 여부',
    created_at         DATETIME(6)   NOT NULL COMMENT '만든 시각',
    updated_at         DATETIME(6)   NOT NULL COMMENT '고친 시각',
    PRIMARY KEY (id),
    UNIQUE KEY uk_forms_campaign (campaign_id),
    CONSTRAINT fk_forms_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns (id),
    CONSTRAINT ck_forms_status CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED')),
    CONSTRAINT ck_forms_retention CHECK (retention_months IN (6, 12, 36))
) COMMENT = '신청 폼 설정';

CREATE TABLE form_fields (
    id         BIGINT       NOT NULL AUTO_INCREMENT COMMENT '번호',
    form_id    BIGINT       NOT NULL COMMENT '신청 폼 (forms.id)',
    field_key  VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL COMMENT 'HTML의 name',
    label      VARCHAR(50)  NOT NULL COMMENT '표시 이름',
    kind       VARCHAR(10)  NOT NULL COMMENT '종류 (NAME: 이름, EMAIL: 이메일, PHONE: 연락처, ETC: 기타)',
    input_type VARCHAR(20)  NOT NULL COMMENT '입력 형태 (text, number, radio, select 등)',
    options    JSON         NULL COMMENT '선택지',
    required   BOOLEAN      NOT NULL DEFAULT FALSE COMMENT '필수 여부',
    sort_order INT          NOT NULL COMMENT '순서',
    created_at DATETIME(6)  NOT NULL COMMENT '만든 시각',
    updated_at DATETIME(6)  NOT NULL COMMENT '고친 시각',
    PRIMARY KEY (id),
    UNIQUE KEY uk_form_fields_key (form_id, field_key),
    CONSTRAINT fk_form_fields_form FOREIGN KEY (form_id) REFERENCES forms (id),
    CONSTRAINT ck_form_fields_kind CHECK (kind IN ('NAME', 'EMAIL', 'PHONE', 'ETC'))
) COMMENT = '신청 폼의 입력칸';

CREATE TABLE links (
    id         BIGINT      NOT NULL AUTO_INCREMENT COMMENT '번호',
    form_id    BIGINT      NOT NULL COMMENT '신청 폼 (forms.id)',
    channel    VARCHAR(10) NOT NULL COMMENT '채널 (INSTAGRAM, X, YOUTUBE, THREADS)',
    code       VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '링크 주소의 코드 (대소문자 구분)',
    created_at DATETIME(6) NOT NULL COMMENT '만든 시각',
    PRIMARY KEY (id),
    UNIQUE KEY uk_links_form_channel (form_id, channel),
    UNIQUE KEY uk_links_code (code),
    CONSTRAINT fk_links_form FOREIGN KEY (form_id) REFERENCES forms (id),
    CONSTRAINT ck_links_channel CHECK (channel IN ('INSTAGRAM', 'X', 'YOUTUBE', 'THREADS'))
) COMMENT = '채널별 배포 링크';

CREATE TABLE visits (
    id           BIGINT      NOT NULL AUTO_INCREMENT COMMENT '번호',
    link_id      BIGINT      NOT NULL COMMENT '들어온 링크 (links.id)',
    visitor_id   CHAR(36)    CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '익명 방문자 번호 (UUID)',
    last_seen_at DATETIME(6) NOT NULL COMMENT '마지막으로 연 시각 (30분 안에 다시 열면 같은 방문)',
    created_at   DATETIME(6) NOT NULL COMMENT '방문한 시각',
    PRIMARY KEY (id),
    KEY ix_visits_visitor (link_id, visitor_id, last_seen_at),
    KEY ix_visits_created (link_id, created_at),
    CONSTRAINT fk_visits_link FOREIGN KEY (link_id) REFERENCES links (id)
) COMMENT = '방문 기록';

CREATE TABLE leads (
    id               BIGINT       NOT NULL AUTO_INCREMENT COMMENT '번호',
    form_id          BIGINT       NOT NULL COMMENT '신청 폼 (forms.id)',
    link_id          BIGINT       NOT NULL COMMENT '신청한 링크 (links.id), 채널 구분',
    visitor_id       CHAR(36)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '익명 방문자 번호 (UUID)',
    name             VARCHAR(100) NULL COMMENT '이름',
    email            VARCHAR(254) NULL COMMENT '이메일 (소문자)',
    phone            VARCHAR(20)  NULL COMMENT '연락처 (숫자만)',
    answers          JSON         NOT NULL COMMENT '나머지 입력값과 신청할 때의 표시 이름',
    consented_at     DATETIME(6)  NOT NULL COMMENT '개인정보 동의 시각',
    consent_text     TEXT         NOT NULL COMMENT '동의할 때 본 문구',
    marketing_agreed BOOLEAN      NULL COMMENT '광고 수신 동의 여부 (비어 있음: 동의를 받지 않는 폼)',
    created_at       DATETIME(6)  NOT NULL COMMENT '신청한 시각',
    PRIMARY KEY (id),
    -- 동시 신청도 1건만 저장
    UNIQUE KEY uk_leads_email (form_id, email),
    UNIQUE KEY uk_leads_phone (form_id, phone),
    KEY ix_leads_form_created (form_id, created_at),
    KEY ix_leads_link_created (link_id, created_at),
    CONSTRAINT fk_leads_form FOREIGN KEY (form_id) REFERENCES forms (id),
    CONSTRAINT fk_leads_link FOREIGN KEY (link_id) REFERENCES links (id)
) COMMENT = '신청자';
