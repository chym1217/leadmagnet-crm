package com.leadmagnet.crm.campaign;

import com.leadmagnet.crm.template.DetectedField;
import com.leadmagnet.crm.template.DetectedField.Option;
import com.leadmagnet.crm.template.FieldKind;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/** 신청 폼의 입력칸. 템플릿에서 복사하므로 캠페인마다 따로 설정 */
@Entity
@Table(name = "form_fields")
public class FormField {

	private static final Set<String> CHOICE_TYPES = Set.of("select", "radio", "checkbox");

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String fieldKey;

	private String label;

	@Enumerated(EnumType.STRING)
	@Column(columnDefinition = "varchar(10)")
	private FieldKind kind;

	private String inputType;

	@Convert(converter = OptionsConverter.class)
	@Column(columnDefinition = "json")
	private List<Option> options;

	private boolean required;

	private int sortOrder;

	@CreationTimestamp
	private Instant createdAt;

	@UpdateTimestamp
	private Instant updatedAt;

	protected FormField() {
	}

	FormField(DetectedField field, int sortOrder) {
		this.fieldKey = field.key();
		this.label = field.label();
		this.kind = field.kind();
		this.inputType = field.inputType();
		this.options = field.options();
		this.required = field.required();
		this.sortOrder = sortOrder;
	}

	void change(String label, FieldKind kind, boolean required) {
		this.label = label;
		this.kind = kind;
		this.required = required;
	}

	/** 선택하는 칸의 값은 이름, 이메일, 연락처로 저장할 수 없음 */
	public boolean isChoice() {
		return CHOICE_TYPES.contains(inputType);
	}

	public String getFieldKey() {
		return fieldKey;
	}

	public String getLabel() {
		return label;
	}

	public FieldKind getKind() {
		return kind;
	}

	public String getInputType() {
		return inputType;
	}

	public List<Option> getOptions() {
		return options;
	}

	public boolean isRequired() {
		return required;
	}

}
