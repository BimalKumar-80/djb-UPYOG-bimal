package org.egov.wscalculation.meteraccount.service;

import java.util.List;

import org.egov.wscalculation.meteraccount.model.MeterAccount;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class MeterAccountSearchResult {

    private final List<MeterAccount> meterAccounts;
    private final long totalCount;
    private final int offset;
    private final int limit;
}
