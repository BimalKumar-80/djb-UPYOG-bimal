package org.egov.wscalculation.meteraccount.repository;

import java.util.List;

import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountSearchRequest;

public interface MeterAccountDao {

    int create(MeterAccount meterAccount);

    /** Insert only when the tenant/connection key is not already registered. */
    int registerIfAbsent(MeterAccount meterAccount);

    int update(MeterAccount meterAccount, Long expectedLastModifiedTime);

    MeterAccount findByTenantAndConnectionNo(String tenantId, String connectionNo);

    List<MeterAccount> search(MeterAccountSearchRequest criteria, int limit, int offset);

    long count(MeterAccountSearchRequest criteria);
}
