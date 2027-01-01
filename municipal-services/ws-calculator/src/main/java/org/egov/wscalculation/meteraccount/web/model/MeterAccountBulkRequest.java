package org.egov.wscalculation.meteraccount.web.model;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.meteraccount.model.MeterAccount;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;

@Data
public class MeterAccountBulkRequest {

    @NotNull
    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;

    @NotNull
    @Valid
    @Size(min = 1, max = 200)
    @JsonProperty("meterAccounts")
    private List<MeterAccount> meterAccounts;
}
