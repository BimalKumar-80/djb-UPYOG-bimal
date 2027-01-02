package org.egov.pt.models;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;


import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import lombok.experimental.SuperBuilder;
import org.egov.pt.models.enums.Channel;
import org.egov.pt.models.enums.CreationReason;
import org.egov.pt.models.enums.Source;
import org.egov.pt.models.enums.Status;
import org.egov.pt.models.workflow.ProcessInstance;
import org.egov.pt.util.PlainDecimalDeserializer;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

/**
 * Property
 */

@ToString
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
public class Property extends PropertyInfo {

	@JsonProperty("acknowldgementNumber")
	private String acknowldgementNumber;

	@JsonProperty("propertyType")
	private String propertyType;

	@JsonProperty("ownershipCategory")
	private String ownershipCategory;

	@JsonProperty("owners")
	@Valid
	private List<OwnerInfo> owners;

	@JsonProperty("institution")
	private Institution institution;

	@JsonProperty("creationReason")
	@NotNull(message="The value provided is either Invald or null")
	private CreationReason creationReason;
	
	@JsonProperty("usageCategory")
	private String usageCategory;

	@Max(value = 500)
	@JsonProperty("noOfFloors")
	private Long noOfFloors;

	// More decimals are accepted; the table keeps two
	@Digits(integer = 8, fraction = 20)
	@JsonProperty("landArea")
	private Double landArea;

	@Digits(integer = 8, fraction = 20)
	@JsonProperty("superBuiltUpArea")
	@JsonDeserialize(using = PlainDecimalDeserializer.class)
	private BigDecimal superBuiltUpArea;

	@JsonProperty("farArea")
	private String farArea;

	@JsonProperty("numberOfRooms")
	private String numberOfRooms;

	@JsonProperty("numberOfBeds")
	private String numberOfBeds;

	@JsonProperty("numberOfStudents")
	private String numberOfStudents;

	@JsonProperty("source")
	private Source source;

	@JsonProperty("channel")
	private Channel channel;

	@JsonProperty("documents")
	@Valid
	private List<Document> documents;

	@JsonProperty("units")
	@Valid
	private List<Unit> units;

	@JsonProperty("dueAmount")
	private String dueAmount;
	
	@JsonProperty("dueAmountYear")
	private String dueAmountYear;
	
	@JsonProperty("additionalDetails")
	private JsonNode additionalDetails;
	
	@JsonProperty("auditDetails")
	private AuditDetails auditDetails;

	@JsonProperty("workflow")
	private ProcessInstance workflow;
	
	@JsonProperty("plot")
	private Plot plot;
	
	@JsonProperty("AlternateUpdated")
	private boolean alternateUpdated;

	@JsonProperty("waterConnectionDetails")
	private WaterConnectionDetails waterConnectionDetails;

	@Builder.Default
	@JsonProperty("isOldDataEncryptionRequest")
	private boolean oldDataEncryptionRequest = false;

	public Property(String id, String propertyId, String plotId, String surveyId, List<String> linkedProperties, String tenantId,
			String accountId, String oldPropertyId, Status status, Address address, String acknowldgementNumber,
			String propertyType, String ownershipCategory, List<OwnerInfo> owners, Institution institution,
			CreationReason creationReason, String usageCategory, Long noOfFloors, Double landArea,
			BigDecimal superBuiltUpArea, Source source, Channel channel, List<Document> documents, List<Unit> units,
			JsonNode additionalDetails, AuditDetails auditDetails, ProcessInstance workflow, Plot plot,
			String farArea, String numberOfRooms, String numberOfBeds, String numberOfStudents) {
		super(id, propertyId, plotId, surveyId, linkedProperties, tenantId, accountId, oldPropertyId, status, address);
		this.acknowldgementNumber = acknowldgementNumber;
		this.propertyType = propertyType;
		this.ownershipCategory = ownershipCategory;
		this.owners = owners;
		this.institution = institution;
		this.creationReason = creationReason;
		this.usageCategory = usageCategory;
		this.noOfFloors = noOfFloors;
		this.landArea = landArea;
		this.superBuiltUpArea = superBuiltUpArea;
		this.source = source;
		this.channel = channel;
		this.documents = documents;
		this.units = units;
		this.additionalDetails = additionalDetails;
		this.auditDetails = auditDetails;
		this.workflow = workflow;
		this.plot = plot;
		this.farArea = farArea;
		this.numberOfRooms = numberOfRooms;
		this.numberOfBeds = numberOfBeds;
		this.numberOfStudents = numberOfStudents;
	}

	public Property addOwnersItem(OwnerInfo ownersItem) {
		if (this.owners == null) {
			this.owners = new ArrayList<>();
		}

		if (null != ownersItem)
			this.owners.add(ownersItem);
		return this;
	}
	
	public Property addUnitsItem(Unit unit) {
		if (this.units == null) {
			this.units = new ArrayList<>();
		}

		if (null != unit)
			this.units.add(unit);
		return this;
	}

	public Property addDocumentsItem(Document documentsItem) {
		if (this.documents == null) {
			this.documents = new ArrayList<>();
		}

		if (null != documentsItem)
			this.documents.add(documentsItem);
		return this;
	}

}
