package org.egov.wscalculation.meteraccount.web.model;

import org.egov.wscalculation.meteraccount.model.MeterAccount;

import com.fasterxml.jackson.annotation.JsonProperty;

public class MeterAccountBulkRegistrationItem {

    @JsonProperty("status")
    private String status;

    @JsonProperty("meterAccount")
    private MeterAccount meterAccount;

    public MeterAccountBulkRegistrationItem(String status, MeterAccount meterAccount) {
        this.status = status;
        this.meterAccount = meterAccount;
    }

    public String getStatus() {
        return status;
    }

    public MeterAccount getMeterAccount() {
        return meterAccount;
    }
}
