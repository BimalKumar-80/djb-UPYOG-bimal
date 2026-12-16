package org.egov.wscalculation.meteraccount.web.model;

import javax.validation.constraints.Max;
import javax.validation.constraints.Min;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;
import javax.validation.constraints.NotNull;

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
