package com.leadmagnet.crm.template;

/** 캠페인마다 바꿀 수 있는 문구의 원래 내용. HTML에 표시가 없으면 null */
public record DetectedTexts(String title, String description, String button) {

}
