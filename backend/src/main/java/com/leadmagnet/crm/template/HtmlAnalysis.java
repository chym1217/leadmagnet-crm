package com.leadmagnet.crm.template;

import java.util.List;

/** @param pageTitle title 태그의 내용. 없으면 빈 문자열 */
public record HtmlAnalysis(String pageTitle, List<DetectedField> fields, DetectedTexts texts, List<String> warnings) {

}
