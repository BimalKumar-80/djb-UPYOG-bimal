package org.egov.wscalculation.web.models;

import java.util.Map;
import java.util.Objects;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.egov.wscalculation.validator.SafeHtml;
import org.springframework.validation.annotation.Validated;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonValue;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
/**
 * This is lightweight meter reading object that can be used as reference by
 * definitions needing meterreading linking.
 */
@ApiModel(description = "This is lightweight meter reading object that can be used as reference by definitions needing meterreading linking.")
@Validated
@jakarta.annotation.Generated(value = "io.swagger.codegen.v3.generators.java.SpringCodegen", date = "2019-11-12T10:46:14.653+05:30[Asia/Kolkata]")
public class MeterReading {

	@SafeHtml
	@JsonProperty("id")
	private String id = null;

	@SafeHtml
	@JsonProperty("billingPeriod")
	private String billingPeriod = null;

	/**
	 * Gets or Sets meterStatus
	 */
	public enum MeterStatusEnum {
		WORKING("Working"),

		LOCKED("Locked"),

		BREAKDOWN("Breakdown"),

		NO_METER("No-meter"),

		RESET("Reset"),

		REPLACEMENT("Replacement");

		private String value;

		MeterStatusEnum(String value) {
			this.value = value;
		}

		@Override
		@JsonValue
		public String toString() {
			return String.valueOf(value);
		}

		@JsonCreator
		public static MeterStatusEnum fromValue(String text) {
			for (MeterStatusEnum b : MeterStatusEnum.values()) {
				if (String.valueOf(b.value).equals(text)) {
					return b;
				}
			}
			return null;
		}
	}

	@JsonProperty("meterStatus")
	private MeterStatusEnum meterStatus = null;


	@SafeHtml
	@JsonProperty("readingQualityCode")
	private String readingQualityCode = null;

	@JsonProperty("lastReading")
	private Double lastReading = null;

	@JsonProperty("lastReadingDate")
	private Long lastReadingDate = null;

	@JsonProperty("currentReading")
	private Double currentReading = null;

	@JsonProperty("currentReadingDate")
	private Long currentReadingDate = null;

	@SafeHtml
	@JsonProperty("connectionNo")
	private String connectionNo = null;

	@JsonProperty("consumption")
	private Double consumption = null;

	@JsonProperty("generateDemand")
	private Boolean generateDemand = Boolean.TRUE;

	@JsonProperty("auditDetails")
	private AuditDetails auditDetails = null;

	@SafeHtml
	@JsonProperty("tenantId")
	private String tenantId = null;

	@JsonProperty("billingCycleId")
	private String billingCycleId = null;

	/** Additional meter-reading metadata persisted with the reading. */
	@SafeHtml
	@JsonProperty("consumerStatus")
	private String consumerStatus = null;

	@JsonProperty("lat")
	private Double lat = null;

	@JsonProperty("lon")
	private Double lon = null;

	@SafeHtml
	@JsonProperty("reqNo")
	private String reqNo = null;

	@JsonProperty("editReason")
	private String editReason = null;

	@JsonProperty("fileDetails")
	private Map<String, Object> fileDetails = null;

	@SafeHtml
	@JsonProperty("billRound")
	private String billRound = null;

	@JsonProperty("billRoundStartDay")
	private Short billRoundStartDay = null;

	@SafeHtml
	@JsonProperty("status")
	private String status = null;

	public MeterReading id(String id) {
		this.id = id;
		return this;
	}

	/**
	 * Unique Identifier of the meterreading for internal reference.
	 *
	 * @return id
	 **/
	@ApiModelProperty(readOnly = true, value = "Unique Identifier of the meterreading for internal reference.")

	@Size(min = 1, max = 64)
	public String getId() {
		return id;
	}

	public void setId(String id) {
		this.id = id;
	}

	public MeterReading billingPeriod(String billingPeriod) {
		this.billingPeriod = billingPeriod;
		return this;
	}

	public MeterReading connectionNo(String connectionNo) {
		this.connectionNo = connectionNo;
		return this;
	}

	/**
	 * Formatted billingPeriod
	 *
	 * @return billingPeriod
	 **/
	@ApiModelProperty(required = true, readOnly = true, value = "Formatted billingPeriod")
	@NotNull

	public String getConnectionNo() {
		return connectionNo;
	}

	public void setConnectionNo(String connectionNo) {
		this.connectionNo = connectionNo;
	}

	/**
	 * Formatted billingPeriod
	 *
	 * @return billingPeriod
	 **/
	@ApiModelProperty(required = true, readOnly = true, value = "Formatted billingPeriod")
	@NotNull

	@Size(min = 1, max = 64)
	public String getBillingPeriod() {
		return billingPeriod;
	}

	public void setBillingPeriod(String billingPeriod) {
		this.billingPeriod = billingPeriod;
	}

	public MeterReading meterStatus(MeterStatusEnum meterStatus) {
		this.meterStatus = meterStatus;
		return this;
	}

	/**
	 * Get meterStatus
	 *
	 * @return meterStatus
	 **/
	@ApiModelProperty(required = true, readOnly = true, value = "")
	@NotNull

	public MeterStatusEnum getMeterStatus() {
		return meterStatus;
	}

	public void setMeterStatus(MeterStatusEnum meterStatus) {
		this.meterStatus = meterStatus;
	}


	public MeterReading readingQualityCode(String readingQualityCode) {
		this.readingQualityCode = readingQualityCode;
		return this;
	}

	@ApiModelProperty(value = "DJB reading quality / billing remark")
	public String getReadingQualityCode() {
		return readingQualityCode;
	}

	public void setReadingQualityCode(String readingQualityCode) {
		this.readingQualityCode = readingQualityCode;
	}

	public MeterReading lastReading(Double lastReading) {
		this.lastReading = lastReading;
		return this;
	}

	/**
	 * Last Reading
	 *
	 * @return lastReading
	 **/
	@ApiModelProperty(required = true, value = "Last Reading")
	@NotNull

	public Double getLastReading() {
		return lastReading;
	}

	public void setLastReading(Double lastReading) {
		this.lastReading = lastReading;
	}

	public MeterReading lastReadingDate(Long lastReadingDate) {
		this.lastReadingDate = lastReadingDate;
		return this;
	}

	/**
	 * The date of meter last reading date.
	 *
	 * @return lastReadingDate
	 **/
	@ApiModelProperty(required = true, value = "The date of meter last reading date.")
	@NotNull

	public Long getLastReadingDate() {
		return lastReadingDate;
	}

	public void setLastReadingDate(Long lastReadingDate) {
		this.lastReadingDate = lastReadingDate;
	}

	public MeterReading currentReading(Double currentReading) {
		this.currentReading = currentReading;
		return this;
	}

	public MeterReading consumption(Double consumption) {
		this.consumption = consumption;
		return this;
	}

	public Double getConsumption() {
		return consumption;
	}

	public void setConsumption(Double consumption) {
		this.consumption = consumption;
	}

	/**
	 * Current Reading
	 *
	 * @return currentReading
	 **/
	@ApiModelProperty(value = "Current Reading. Nullable for DJB average-billing reading quality codes such as MLOC.")
	public Double getCurrentReading() {
		return currentReading;
	}

	public void setCurrentReading(Double currentReading) {
		this.currentReading = currentReading;
	}

	public MeterReading currentReadingDate(Long currentReadingDate) {
		this.currentReadingDate = currentReadingDate;
		return this;
	}

	/**
	 * The date of meter current reading date.
	 *
	 * @return currentReadingDate
	 **/
	@ApiModelProperty(required = true, value = "The date of meter current reading date.")
	@NotNull

	public Long getCurrentReadingDate() {
		return currentReadingDate;
	}

	public void setCurrentReadingDate(Long currentReadingDate) {
		this.currentReadingDate = currentReadingDate;
	}

	public MeterReading generateDemand(Boolean generateDemand) {
		this.generateDemand = generateDemand;
		return this;
	}

	public Boolean getGenerateDemand() {
		return generateDemand;
	}

	public void setGenerateDemand(Boolean generateDemand) {
		this.generateDemand = generateDemand;
	}

	public MeterReading auditDetails(AuditDetails auditDetails) {
		this.auditDetails = auditDetails;
		return this;
	}

	/**
	 * Get auditDetails
	 *
	 * @return auditDetails
	 **/
	@ApiModelProperty(value = "")
	public AuditDetails getAuditDetails() {
		return auditDetails;
	}

	public void setAuditDetails(AuditDetails auditDetails) {
		this.auditDetails = auditDetails;
	}

	public MeterReading tenantId(String tenantId) {
		this.tenantId = tenantId;
		return this;
	}

	@ApiModelProperty(value = "")
	public String getTenantId() {
		return tenantId;
	}

	public void setTenantId(String tenantId) {
		this.tenantId = tenantId;
	}

	@ApiModelProperty(readOnly = true, value = "DJB monthly billing cycle id created for this meter reading")
	public String getBillingCycleId() {
		return billingCycleId;
	}

	public void setBillingCycleId(String billingCycleId) {
		this.billingCycleId = billingCycleId;
	}

	public MeterReading billingCycleId(String billingCycleId) {
		this.billingCycleId = billingCycleId;
		return this;
	}

	@ApiModelProperty(value = "Consumer status captured with the meter reading")
	public String getConsumerStatus() { return consumerStatus; }
	public void setConsumerStatus(String consumerStatus) { this.consumerStatus = consumerStatus; }

	@ApiModelProperty(value = "Latitude captured with the meter reading")
	public Double getLat() { return lat; }
	public void setLat(Double lat) { this.lat = lat; }

	@ApiModelProperty(value = "Longitude captured with the meter reading")
	public Double getLon() { return lon; }
	public void setLon(Double lon) { this.lon = lon; }

	@ApiModelProperty(value = "Meter-reading request number")
	public String getReqNo() { return reqNo; }
	public void setReqNo(String reqNo) { this.reqNo = reqNo; }

	@ApiModelProperty(value = "Reason for editing the meter reading")
	public String getEditReason() { return editReason; }
	public void setEditReason(String editReason) { this.editReason = editReason; }

	@ApiModelProperty(value = "Flexible file-store metadata persisted as JSONB")
	public Map<String, Object> getFileDetails() { return fileDetails; }
	public void setFileDetails(Map<String, Object> fileDetails) { this.fileDetails = fileDetails; }

	@ApiModelProperty(value = "DJB billing round code, stored against the billing cycle")
	public String getBillRound() { return billRound; }
	public void setBillRound(String billRound) { this.billRound = billRound; }

	@ApiModelProperty(value = "Billing round start day stored against the billing cycle")
	public Short getBillRoundStartDay() { return billRoundStartDay; }
	public void setBillRoundStartDay(Short billRoundStartDay) { this.billRoundStartDay = billRoundStartDay; }

	@Override
	public boolean equals(java.lang.Object o) {
		if (this == o) {
			return true;
		}
		if (o == null || getClass() != o.getClass()) {
			return false;
		}
		MeterReading meterReading = (MeterReading) o;
		return Objects.equals(this.id, meterReading.id)
				&& Objects.equals(this.billingPeriod, meterReading.billingPeriod)
				&& Objects.equals(this.meterStatus, meterReading.meterStatus)
				&& Objects.equals(this.lastReading, meterReading.lastReading)
				&& Objects.equals(this.lastReadingDate, meterReading.lastReadingDate)
				&& Objects.equals(this.currentReading, meterReading.currentReading)
				&& Objects.equals(this.currentReadingDate, meterReading.currentReadingDate)
				&& Objects.equals(this.consumption, meterReading.consumption)
				&& Objects.equals(this.tenantId, meterReading.tenantId)
				&& Objects.equals(this.billingCycleId, meterReading.billingCycleId)
				&& Objects.equals(this.consumerStatus, meterReading.consumerStatus)
				&& Objects.equals(this.lat, meterReading.lat)
				&& Objects.equals(this.lon, meterReading.lon)
				&& Objects.equals(this.reqNo, meterReading.reqNo)
				&& Objects.equals(this.editReason, meterReading.editReason)
				&& Objects.equals(this.fileDetails, meterReading.fileDetails)
				&& Objects.equals(this.billRound, meterReading.billRound)
				&& Objects.equals(this.billRoundStartDay, meterReading.billRoundStartDay);
	}

	@Override
	public int hashCode() {
		return Objects.hash(id, billingPeriod, meterStatus, lastReading, lastReadingDate, currentReading,
				currentReadingDate, tenantId, billingCycleId, consumerStatus, lat, lon, reqNo, editReason,
				fileDetails, billRound, billRoundStartDay);
	}

	@Override
	public String toString() {
		StringBuilder sb = new StringBuilder();
		sb.append("class MeterReading {\n");

		sb.append("    id: ").append(toIndentedString(id)).append("\n");
		sb.append("    billingPeriod: ").append(toIndentedString(billingPeriod)).append("\n");
		sb.append("    meterStatus: ").append(toIndentedString(meterStatus)).append("\n");
		sb.append("    lastReading: ").append(toIndentedString(lastReading)).append("\n");
		sb.append("    lastReadingDate: ").append(toIndentedString(lastReadingDate)).append("\n");
		sb.append("    currentReading: ").append(toIndentedString(currentReading)).append("\n");
		sb.append("    currentReadingDate: ").append(toIndentedString(currentReadingDate)).append("\n");
		sb.append("    consumption: ").append(toIndentedString(consumption)).append("\n");
		sb.append("	   tenantId: ").append(toIndentedString(tenantId)).append("\n");
		sb.append("    billingCycleId: ").append(toIndentedString(billingCycleId)).append("\n");
		sb.append("    consumerStatus: ").append(toIndentedString(consumerStatus)).append("\n");
		sb.append("    lat: ").append(toIndentedString(lat)).append("\n");
		sb.append("    lon: ").append(toIndentedString(lon)).append("\n");
		sb.append("    reqNo: ").append(toIndentedString(reqNo)).append("\n");
		sb.append("    editReason: ").append(toIndentedString(editReason)).append("\n");
		sb.append("    fileDetails: ").append(toIndentedString(fileDetails)).append("\n");
		sb.append("    billRound: ").append(toIndentedString(billRound)).append("\n");
		sb.append("    billRoundStartDay: ").append(toIndentedString(billRoundStartDay)).append("\n");
		sb.append("}");
		return sb.toString();
	}

	/**
	 * Convert the given object to string with each line indented by 4 spaces
	 * (except the first line).
	 */
	private String toIndentedString(java.lang.Object o) {
		if (o == null) {
			return "null";
		}
		return o.toString().replace("\n", "\n    ");
	}
}
