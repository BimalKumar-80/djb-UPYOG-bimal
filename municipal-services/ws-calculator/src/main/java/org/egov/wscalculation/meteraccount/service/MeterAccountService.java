package org.egov.wscalculation.meteraccount.service;

import java.util.List;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountSearchRequest;

public interface MeterAccountService {

    MeterAccount create(MeterAccount meterAccount, RequestInfo requestInfo);

    /** Idempotent registration used by activation events and migration imports. */
    MeterAccount register(MeterAccount meterAccount, RequestInfo requestInfo);

    MeterAccountBulkRegistrationSummary bulkRegister(List<MeterAccount> meterAccounts, RequestInfo requestInfo);

    MeterAccount update(MeterAccount meterAccount, RequestInfo requestInfo);

    /** Direct tenant-scoped lookup used by the hot meter-reading validation path. */
    MeterAccount getByTenantAndConnectionNo(String tenantId, String connectionNo, RequestInfo requestInfo);

    MeterAccountSearchResult search(MeterAccountSearchRequest request);
}
