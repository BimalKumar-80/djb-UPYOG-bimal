package org.egov.wscalculation.meteraccount.web.model;

import java.util.List;

import org.egov.common.contract.response.ResponseInfo;

import com.fasterxml.jackson.annotation.JsonProperty;

public class MeterAccountBulkResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("results")
    private List<MeterAccountBulkRegistrationItem> results;

    @JsonProperty("totalCount")
    private Integer totalCount;

    @JsonProperty("createdCount")
    private Integer createdCount;

    @JsonProperty("existingCount")
    private Integer existingCount;

    public MeterAccountBulkResponse(ResponseInfo responseInfo, List<MeterAccountBulkRegistrationItem> results,
            Integer totalCount, Integer createdCount, Integer existingCount) {
        this.responseInfo = responseInfo;
        this.results = results;
        this.totalCount = totalCount;
        this.createdCount = createdCount;
        this.existingCount = existingCount;
    }

    public ResponseInfo getResponseInfo() { return responseInfo; }
    public List<MeterAccountBulkRegistrationItem> getResults() { return results; }
    public Integer getTotalCount() { return totalCount; }
    public Integer getCreatedCount() { return createdCount; }
    public Integer getExistingCount() { return existingCount; }
}
