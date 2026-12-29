package com.leadmagnet.crm.link;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "links")
public class Link {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long formId;

	@Enumerated(EnumType.STRING)
	@Column(columnDefinition = "varchar(10)")
	private Channel channel;

	private String code;

	@CreationTimestamp
	private Instant createdAt;

	protected Link() {
	}

	public Link(Long formId, Channel channel, String code) {
		this.formId = formId;
		this.channel = channel;
		this.code = code;
	}

	public Long getId() {
		return id;
	}

	public Long getFormId() {
		return formId;
	}

	public Channel getChannel() {
		return channel;
	}

	public String getCode() {
		return code;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
