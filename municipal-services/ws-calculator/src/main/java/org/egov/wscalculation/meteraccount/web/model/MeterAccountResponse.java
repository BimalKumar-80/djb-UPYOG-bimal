package org.egov.wscalculation.meteraccount.web.model;

import java.util.List;

import org.egov.common.contract.response.ResponseInfo;
import org.egov.wscalculation.meteraccount.model.MeterAccount;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Builder;
import lombok.Data;

/** Standard response envelope for Meter Account Registry APIs. */
@Data
@Builder
public class MeterAccountResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("meterAccounts")
    private List<MeterAccount> meterAccounts;

    @JsonProperty("totalCount")
    private Long totalCount;

    @JsonProperty("offset")
    private Integer offset;

    @JsonProperty("limit")
    private Integer limit;
}
