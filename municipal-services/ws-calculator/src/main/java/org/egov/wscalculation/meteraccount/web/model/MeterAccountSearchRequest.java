package org.egov.wscalculation.meteraccount.web.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;

import org.egov.common.contract.request.RequestInfo;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;

@Data
public class MeterAccountSearchRequest {

    @NotNull
    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;

    @NotBlank
    @JsonProperty("tenantId")
    private String tenantId;

    @Size(max = 64)
    @JsonProperty("connectionNo")
    private String connectionNo;

    @Size(max = 64)
    @JsonProperty("oldConnectionNo")
    private String oldConnectionNo;

    @Size(max = 16)
    @JsonProperty("categoryCode")
    private String categoryCode;

    @Size(max = 16)
    @JsonProperty("accountStatus")
    private String accountStatus;

    @Size(max = 128)
    @JsonProperty("meterNumber")
    private String meterNumber;

    @Size(max = 256)
    @JsonProperty("zoneLocation")
    private String zoneLocation;

    @Size(max = 256)
    @JsonProperty("consumerName")
    private String consumerName;

    @Size(max = 128)
    @JsonProperty("meterReaderKey")
    private String meterReaderKey;

    @Min(0)
    @JsonProperty("offset")
    private Integer offset;

    @Min(1)
    @Max(200)
    @JsonProperty("limit")
    private Integer limit;
}
