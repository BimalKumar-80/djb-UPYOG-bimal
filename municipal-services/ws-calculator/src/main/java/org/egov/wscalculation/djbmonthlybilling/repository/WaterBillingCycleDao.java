package org.egov.wscalculation.djbmonthlybilling.repository;

import java.util.List;

import org.egov.wscalculation.djbmonthlybilling.model.WaterBillingCycle;

public interface WaterBillingCycleDao {

	int save(WaterBillingCycle billingCycle);

	int update(WaterBillingCycle billingCycle);

	WaterBillingCycle findById(String tenantId, String id);

	WaterBillingCycle findByConnectionAndPeriod(String tenantId, String connectionNo, Long billingPeriodFrom,
			Long billingPeriodTo);

	java.util.List<WaterBillingCycle> findOverlappingCycles(String tenantId, String connectionNo,
			Long billingPeriodFrom, Long billingPeriodTo);

	int lockConnectionForBilling(String tenantId, String connectionNo);

	WaterBillingCycle findLatestByConnection(String tenantId, String connectionNo);

	WaterBillingCycle findLatestOkByConnection(String tenantId, String connectionNo);

	List<WaterBillingCycle> findPreviousActualCycles(String tenantId, String connectionNo, Long beforeBillingPeriodTo,
			int limit);

	List<WaterBillingCycle> findPreviousActualCyclesWithinPeriod(String tenantId, String connectionNo,
			Long periodFromInclusive, Long periodToExclusive, int limit);

	List<WaterBillingCycle> findCyclesForConnection(String tenantId, String connectionNo, Long beforeBillingPeriodTo,
			int limit);

	List<WaterBillingCycle> findCyclesForCorrection(String tenantId, String connectionNo, Long fromBillingPeriodTo,
			Long toBillingPeriodTo);

	WaterBillingCycle findPreviousOkByConnectionBefore(String tenantId, String connectionNo,
			Long beforeBillingPeriodTo);

	/** Ids of the cycles whose reading is saved but whose bill is missing, oldest period first. */
	List<String> findPendingBillCycleIds(String tenantId, Long lastModifiedBefore);
}
