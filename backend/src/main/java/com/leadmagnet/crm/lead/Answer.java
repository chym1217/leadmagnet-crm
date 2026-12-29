package com.leadmagnet.crm.lead;

import com.leadmagnet.crm.template.FieldKind;
import java.util.List;

/**
 * 입력칸 하나의 답변. 이름, 이메일, 연락처는 별도 칸에 저장하므로 values가 비어 있음
 * @param label 신청할 때의 표시 이름
 */
public record Answer(String key, String label, FieldKind kind, List<String> values) {

}
