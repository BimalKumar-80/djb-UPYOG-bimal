package org.egov.wscalculation.meteraccount.service;

import java.util.List;

import org.egov.wscalculation.meteraccount.model.MeterAccount;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * Search result returned by the Meter Account Registry service.
 * Kept in main sources because both the service contract and REST controller
 * use this type at runtime.
 */
@Getter
@AllArgsConstructor
public class MeterAccountSearchResult {

    private final List<MeterAccount> meterAccounts;
    private final long totalCount;
    private final int offset;
    private final int limit;
}
