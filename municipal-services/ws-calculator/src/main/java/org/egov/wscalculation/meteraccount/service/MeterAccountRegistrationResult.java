package org.egov.wscalculation.meteraccount.service;

import org.egov.wscalculation.meteraccount.model.MeterAccount;

public class MeterAccountRegistrationResult {

    private final MeterAccount meterAccount;
    private final String status;

    public MeterAccountRegistrationResult(MeterAccount meterAccount, String status) {
        this.meterAccount = meterAccount;
        this.status = status;
    }

    public MeterAccount getMeterAccount() {
        return meterAccount;
    }

    public String getStatus() {
        return status;
    }
}
