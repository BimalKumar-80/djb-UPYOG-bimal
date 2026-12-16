package org.egov.wscalculation.meteraccount.service;

import java.util.List;

public class MeterAccountBulkRegistrationSummary {

    private final List<MeterAccountRegistrationResult> results;
    private final int createdCount;
    private final int existingCount;

    public MeterAccountBulkRegistrationSummary(List<MeterAccountRegistrationResult> results, int createdCount,
            int existingCount) {
        this.results = results;
        this.createdCount = createdCount;
        this.existingCount = existingCount;
    }

    public List<MeterAccountRegistrationResult> getResults() {
        return results;
    }

    public int getCreatedCount() {
        return createdCount;
    }

    public int getExistingCount() {
        return existingCount;
    }
}
