package org.egov.wscalculation.meteraccount.web.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.meteraccount.model.MeterAccount;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;

/** Request envelope for create, register and update Meter Account APIs. */
@Data
public class MeterAccountRequest {

    @NotNull
    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;

    @NotNull
    @Valid
    @JsonProperty("meterAccount")
    private MeterAccount meterAccount;
}
