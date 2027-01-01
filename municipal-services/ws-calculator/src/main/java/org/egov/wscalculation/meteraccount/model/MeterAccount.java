package org.egov.wscalculation.meteraccount.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.egov.wscalculation.web.models.AuditDetails;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Independent meter/billing account master.
 *
 * This model intentionally contains no Water Connection application ID,
 * Property ID, owner ID, or workflow fields. The connection number is the
 * business identifier within a tenant; the generated id is an internal key.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MeterAccount {

    @JsonProperty("id")
    private String id;

    @NotBlank
    @Size(max = 64)
    @JsonProperty("tenantId")
    private String tenantId;

    @NotBlank
    @Size(max = 64)
    @JsonProperty("connectionNo")
    private String connectionNo;

    @Size(max = 64)
    @JsonProperty("oldConnectionNo")
    private String oldConnectionNo;

    @Size(max = 64)
    @JsonProperty("consumerUuid")
    private String consumerUuid;

    @Size(max = 128)
    @JsonProperty("consumerEmail")
    private String consumerEmail;

    @Size(max = 256)
    @JsonProperty("consumerName")
    private String consumerName;

    @Size(max = 2048)
    @JsonProperty("consumerAddress")
    private String consumerAddress;

    /** Canonical values: CAT_I (Domestic) or CAT_II (Commercial). */
    @Size(max = 16)
    @JsonProperty("categoryCode")
    private String categoryCode;

    @Size(max = 24)
    @JsonProperty("mobileNumber")
    private String mobileNumber;

    @Size(max = 128)
    @JsonProperty("meterNumber")
    private String meterNumber;

    @Size(max = 128)
    @JsonProperty("meterModel")
    private String meterModel;

    /** Epoch milliseconds, consistent with the existing UPYOG service models. */
    @JsonProperty("meterInstallationDate")
    private Long meterInstallationDate;

    /** Epoch milliseconds; used later by the billing engine for account-age rules. */
    @JsonProperty("accountActivationDate")
    private Long accountActivationDate;

    @Size(max = 256)
    @JsonProperty("zoneLocation")
    private String zoneLocation;

    @Size(max = 128)
    @JsonProperty("meterReaderKey")
    private String meterReaderKey;

    /** Canonical values: ACTIVE or INACTIVE. */
    @Size(max = 16)
    @JsonProperty("accountStatus")
    private String accountStatus;

    /** Optional DJB billing inputs; deliberately independent of Property Service. */
    @JsonProperty("billingProfile")
    private MeterAccountBillingProfile billingProfile;

    @JsonProperty("auditDetails")
    private AuditDetails auditDetails;
}
