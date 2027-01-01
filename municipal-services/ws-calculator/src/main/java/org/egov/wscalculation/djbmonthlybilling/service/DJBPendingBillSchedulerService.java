package org.egov.wscalculation.djbmonthlybilling.service;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.wscalculation.config.WSCalculationConfiguration;
import org.egov.wscalculation.djbmonthlybilling.model.WaterBillingCycle;
import org.egov.wscalculation.djbmonthlybilling.model.enums.BillingCycleStatus;
import org.egov.wscalculation.djbmonthlybilling.model.enums.CorrectionStatus;
import org.egov.wscalculation.djbmonthlybilling.repository.WaterBillingCycleDao;
import org.egov.wscalculation.repository.WSCalculationDao;
import org.egov.wscalculation.service.DemandService;
import org.egov.wscalculation.util.NotificationUtil;
import org.egov.wscalculation.web.models.Demand;
import org.egov.wscalculation.web.models.MeterReading;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;

/**
 * Bills the DJB meter readings that were saved while their bill failed, for
 * example because billing-service did not answer. A saved reading closes its
 * period for the officer, so without this job the month would never be billed.
 */
@Slf4j
@Service
public class DJBPendingBillSchedulerService {

	private static final String DJB_TENANT_ID = "dl.djb";

	private final WSCalculationConfiguration config;
	private final WaterBillingCycleDao billingCycleDao;
	private final WSCalculationDao wsCalculationDao;
	private final DJBShadowMeterBillingService meterBillingService;
	private final DemandService demandService;
	private final NotificationUtil notificationUtil;

	public DJBPendingBillSchedulerService(WSCalculationConfiguration config, WaterBillingCycleDao billingCycleDao,
			WSCalculationDao wsCalculationDao, DJBShadowMeterBillingService meterBillingService,
			DemandService demandService, NotificationUtil notificationUtil) {
		this.config = config;
		this.billingCycleDao = billingCycleDao;
		this.wsCalculationDao = wsCalculationDao;
		this.meterBillingService = meterBillingService;
		this.demandService = demandService;
		this.notificationUtil = notificationUtil;
	}

	@Scheduled(cron = "${scheduler.ws.pending.bill.cron}", zone = "Asia/Kolkata")
	@SchedulerLock(name = "wsPendingBillJob", lockAtLeastFor = "PT1M", lockAtMostFor = "PT4H")
	public void billPendingReadings() {
		if (!config.isPendingBillSchedulerEnabled()) {
			log.info("Pending bill job is switched off");
			return;
		}

		long changedBefore = System.currentTimeMillis() - TimeUnit.MINUTES.toMillis(config.getPendingBillWaitMinutes());
		List<String> cycleIds = billingCycleDao.findPendingBillCycleIds(DJB_TENANT_ID, changedBefore);
		log.info("Pending bill job started, readings without a bill: {}", cycleIds.size());

		int billed = 0;
		for (String cycleId : cycleIds) {
			try {
				if (bill(cycleId)) {
					billed++;
				}
			} catch (Exception e) {
				// One connection must not stop the others, it is tried again the next night
				log.error("Bill is still pending for billing cycle {}: {}", cycleId, e.getMessage(), e);
			}
		}
		log.info("Pending bill job finished, billed: {}, still pending: {}", billed, cycleIds.size() - billed);
	}

	/** Continues the billing where it stopped. Returns true when the bill exists afterwards. */
	private boolean bill(String cycleId) {
		WaterBillingCycle cycle = billingCycleDao.findById(DJB_TENANT_ID, cycleId);
		if (cycle == null || StringUtils.hasText(cycle.getBillid())) {
			return cycle != null;
		}
		if (cycle.getZrostatus() != null
				|| CorrectionStatus.MANUAL_REVIEW_REQUIRED.equals(cycle.getCorrectionstatus())) {
			return false;
		}

		RequestInfo requestInfo = systemRequestInfo();
		if (BillingCycleStatus.CREATED.equals(cycle.getStatus())) {
			meterBillingService.processDjbBilling(findSavedReading(cycle), requestInfo);
		} else {
			takeOverExistingDemand(cycle, requestInfo);
			meterBillingService.processCalculatedCycleAfterDecision(requestInfo, cycle);
		}

		WaterBillingCycle result = billingCycleDao.findById(DJB_TENANT_ID, cycleId);
		boolean billed = result != null && StringUtils.hasText(result.getBillid());
		log.info("Billing cycle {} of connection {}: {}", cycleId, cycle.getConnectionno(),
				billed ? "billed" : "no bill yet");
		return billed;
	}

	/**
	 * billing-service may have made the demand although its answer never arrived.
	 * The demand carries the id of its billing cycle, so it is taken over here and
	 * only the bill is made. Otherwise billing-service refuses a second demand for
	 * the period every night.
	 */
	private void takeOverExistingDemand(WaterBillingCycle cycle, RequestInfo requestInfo) {
		if (StringUtils.hasText(cycle.getDemandid())) {
			return;
		}
		Demand demand = demandService.searchDemand(cycle.getTenantid(), Collections.singleton(cycle.getConnectionno()),
				cycle.getBillingperiodfrom(), cycle.getBillingperiodto(), requestInfo, null, false, false).stream()
				.filter(d -> Demand.StatusEnum.ACTIVE.equals(d.getStatus()) && isDemandOfCycle(d, cycle))
				.findFirst().orElse(null);
		if (demand == null) {
			return;
		}
		// The credit was given back when the answer was lost, taking over would give it twice
		if (((Map<?, ?>) demand.getAdditionalDetails()).containsKey("carriedForwardResidualCredit")
				|| CorrectionStatus.PENDING.equals(cycle.getCorrectionstatus())) {
			throw new IllegalStateException("Demand " + demand.getId()
					+ " exists with a credit or correction, it must be checked by an officer");
		}
		cycle.setDemandid(demand.getId());
		cycle.setStatus(BillingCycleStatus.DEMAND_CREATED);
		cycle.setLastmodifiedby(requestInfo.getUserInfo().getUuid());
		cycle.setLastmodifiedtime(System.currentTimeMillis());
		billingCycleDao.update(cycle);
		log.info("Billing cycle {}: existing demand {} taken over", cycle.getId(), demand.getId());
	}

	private boolean isDemandOfCycle(Demand demand, WaterBillingCycle cycle) {
		return demand.getAdditionalDetails() instanceof Map
				&& cycle.getId().equals(((Map<?, ?>) demand.getAdditionalDetails()).get("djbBillingCycleId"));
	}

	private MeterReading findSavedReading(WaterBillingCycle cycle) {
		return wsCalculationDao.searchMeterReadingHistory(cycle.getTenantid(), cycle.getConnectionno()).stream()
				.filter(reading -> reading.getId().equals(cycle.getMeterreadingid())).findFirst()
				.orElseThrow(() -> new IllegalStateException("The saved meter reading was not found"));
	}

	private RequestInfo systemRequestInfo() {
		User user = notificationUtil.getInternalMicroserviceUser(DJB_TENANT_ID);
		user.setTenantId(DJB_TENANT_ID);
		return RequestInfo.builder().ts(System.currentTimeMillis()).userInfo(user).build();
	}
}
