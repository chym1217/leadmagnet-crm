package com.leadmagnet.crm.template;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.List;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "templates")
public class Template {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long userId;

	private String name;

	private String fileName;

	@Column(columnDefinition = "mediumtext")
	private String html;

	@Convert(converter = JsonConverters.Fields.class)
	@Column(columnDefinition = "json")
	private List<DetectedField> detectedFields;

	@Convert(converter = JsonConverters.Texts.class)
	@Column(columnDefinition = "json")
	private DetectedTexts detectedTexts;

	private boolean active = true;

	@CreationTimestamp
	private Instant createdAt;

	@UpdateTimestamp
	private Instant updatedAt;

	protected Template() {
	}

	public Template(Long userId, String name, HtmlFile file, HtmlAnalysis analysis) {
		this.userId = userId;
		this.name = name;
		this.fileName = file.name();
		this.html = file.html();
		this.detectedFields = analysis.fields();
		this.detectedTexts = analysis.texts();
	}

	public void changeActive(boolean active) {
		this.active = active;
	}

	public Long getId() {
		return id;
	}

	public String getName() {
		return name;
	}

	public String getFileName() {
		return fileName;
	}

	public String getHtml() {
		return html;
	}

	public List<DetectedField> getDetectedFields() {
		return detectedFields;
	}

	public DetectedTexts getDetectedTexts() {
		return detectedTexts;
	}

	public boolean isActive() {
		return active;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
