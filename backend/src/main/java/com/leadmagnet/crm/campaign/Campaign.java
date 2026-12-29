package com.leadmagnet.crm.campaign;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "campaigns")
public class Campaign {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long templateId;

	private String name;

	@CreationTimestamp
	private Instant createdAt;

	@UpdateTimestamp
	private Instant updatedAt;

	protected Campaign() {
	}

	public Campaign(Long templateId, String name) {
		this.templateId = templateId;
		this.name = name;
	}

	public void rename(String name) {
		this.name = name;
	}

	void changeTemplate(Long templateId) {
		this.templateId = templateId;
	}

	public Long getId() {
		return id;
	}

	public Long getTemplateId() {
		return templateId;
	}

	public String getName() {
		return name;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
