package org.egov.wscalculation.djbmonthlybilling;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.Map;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.wscalculation.config.WSCalculationConfiguration;
import org.egov.wscalculation.djbmonthlybilling.model.WaterBillingCycle;
import org.egov.wscalculation.djbmonthlybilling.model.enums.BillingCycleStatus;
import org.egov.wscalculation.djbmonthlybilling.model.enums.CorrectionStatus;
import org.egov.wscalculation.djbmonthlybilling.model.enums.ZroStatus;
import org.egov.wscalculation.djbmonthlybilling.repository.WaterBillingCycleDao;
import org.egov.wscalculation.djbmonthlybilling.service.DJBPendingBillSchedulerService;
import org.egov.wscalculation.djbmonthlybilling.service.DJBShadowMeterBillingService;
import org.egov.wscalculation.repository.WSCalculationDao;
import org.egov.wscalculation.service.DemandService;
import org.egov.wscalculation.util.NotificationUtil;
import org.egov.wscalculation.web.models.Demand;
import org.egov.wscalculation.web.models.MeterReading;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class DJBPendingBillSchedulerServiceTest {

	private static final String TENANT = "dl.djb";

	@Mock
	private WSCalculationConfiguration config;
	@Mock
	private WaterBillingCycleDao billingCycleDao;
	@Mock
	private WSCalculationDao wsCalculationDao;
	@Mock
	private DJBShadowMeterBillingService meterBillingService;
	@Mock
	private DemandService demandService;
	@Mock
	private NotificationUtil notificationUtil;
	@InjectMocks
	private DJBPendingBillSchedulerService scheduler;

	@BeforeEach
	void setUp() {
		lenient().when(config.isPendingBillSchedulerEnabled()).thenReturn(true);
		lenient().when(config.getPendingBillWaitMinutes()).thenReturn(60L);
		lenient().when(notificationUtil.getInternalMicroserviceUser(TENANT)).thenAnswer(i -> new User());
	}

	@Test
	void doesNothingWhenSwitchedOff() {
		when(config.isPendingBillSchedulerEnabled()).thenReturn(false);

		scheduler.billPendingReadings();

		verifyNoInteractions(billingCycleDao, meterBillingService);
	}

	@Test
	void leavesOutReadingsChangedInTheLastHour() {
		when(billingCycleDao.findPendingBillCycleIds(eq(TENANT), anyLong())).thenReturn(Collections.emptyList());
		long before = System.currentTimeMillis() - 3600000L;

		scheduler.billPendingReadings();

		ArgumentCaptor<Long> changedBefore = ArgumentCaptor.forClass(Long.class);
		verify(billingCycleDao).findPendingBillCycleIds(eq(TENANT), changedBefore.capture());
		assertTrue(changedBefore.getValue() >= before && changedBefore.getValue() <= System.currentTimeMillis() - 3600000L);
	}

	@Test
	void billsAnUncalculatedCycleFromItsOwnSavedReading() {
		pending(cycle("C-1", BillingCycleStatus.CREATED));
		MeterReading other = MeterReading.builder().id("R-other").build();
		MeterReading saved = MeterReading.builder().id("R-C-1").build();
		when(wsCalculationDao.searchMeterReadingHistory(TENANT, "K-C-1")).thenReturn(Arrays.asList(other, saved));

		scheduler.billPendingReadings();

		ArgumentCaptor<MeterReading> reading = ArgumentCaptor.forClass(MeterReading.class);
		ArgumentCaptor<RequestInfo> requestInfo = ArgumentCaptor.forClass(RequestInfo.class);
		verify(meterBillingService).processDjbBilling(reading.capture(), requestInfo.capture());
		assertSame(saved, reading.getValue());
		assertEquals(TENANT, requestInfo.getValue().getUserInfo().getTenantId());
	}

	@Test
	void continuesACalculatedCycleWithoutCalculatingItAgain() {
		WaterBillingCycle calculated = cycle("C-1", BillingCycleStatus.CALCULATED);
		WaterBillingCycle withDemand = cycle("C-2", BillingCycleStatus.DEMAND_CREATED);
		withDemand.setDemandid("D-2");
		pending(calculated, withDemand);

		scheduler.billPendingReadings();

		verify(meterBillingService).processCalculatedCycleAfterDecision(any(), eq(calculated));
		verify(meterBillingService).processCalculatedCycleAfterDecision(any(), eq(withDemand));
		verifyNoInteractions(wsCalculationDao);
	}

	@Test
	void leavesACycleThatWasBilledOrNeedsADecisionMeanwhile() {
		WaterBillingCycle billed = cycle("C-1", BillingCycleStatus.BILL_GENERATED);
		billed.setBillid("B-1");
		WaterBillingCycle zro = cycle("C-2", BillingCycleStatus.CALCULATED);
		zro.setZrostatus(ZroStatus.PENDING);
		WaterBillingCycle rejected = cycle("C-4", BillingCycleStatus.CALCULATED);
		rejected.setZrostatus(ZroStatus.REJECTED);
		WaterBillingCycle review = cycle("C-3", BillingCycleStatus.CALCULATED);
		review.setCorrectionstatus(CorrectionStatus.MANUAL_REVIEW_REQUIRED);
		pending(billed, zro, review, rejected);

		scheduler.billPendingReadings();

		verifyNoInteractions(meterBillingService);
	}

	@Test
	void oneFailureDoesNotStopTheOthers() {
		WaterBillingCycle noReading = cycle("C-1", BillingCycleStatus.CREATED);
		WaterBillingCycle refused = cycle("C-2", BillingCycleStatus.CALCULATED);
		WaterBillingCycle last = cycle("C-3", BillingCycleStatus.CALCULATED);
		pending(noReading, refused, last);
		when(wsCalculationDao.searchMeterReadingHistory(anyString(), anyString())).thenReturn(Collections.emptyList());
		doThrow(new IllegalStateException("refused")).when(meterBillingService)
				.processCalculatedCycleAfterDecision(any(), eq(refused));

		scheduler.billPendingReadings();

		verify(meterBillingService).processCalculatedCycleAfterDecision(any(), eq(last));
	}

	@Test
	void takesOverADemandWhoseAnswerWasLost() {
		WaterBillingCycle lost = cycle("C-1", BillingCycleStatus.CALCULATED);
		pending(lost);
		demands(demand("D-other", Map.of("djbBillingCycleId", "C-9")), demand("D-old", null),
				demand("D-1", Map.of("djbBillingCycleId", "C-1")));

		scheduler.billPendingReadings();

		assertEquals("D-1", lost.getDemandid());
		verify(billingCycleDao).update(lost);
		verify(meterBillingService).processCalculatedCycleAfterDecision(any(), eq(lost));
	}

	@Test
	void doesNotTakeOverACancelledDemand() {
		WaterBillingCycle lost = cycle("C-1", BillingCycleStatus.CALCULATED);
		pending(lost);
		Demand cancelled = demand("D-1", Map.of("djbBillingCycleId", "C-1"));
		cancelled.setStatus(Demand.StatusEnum.CANCELLED);
		demands(cancelled);

		scheduler.billPendingReadings();

		assertNull(lost.getDemandid());
		verify(meterBillingService).processCalculatedCycleAfterDecision(any(), eq(lost));
	}

	@Test
	void leavesALostDemandWithACreditToTheOfficer() {
		WaterBillingCycle lost = cycle("C-1", BillingCycleStatus.CALCULATED);
		pending(lost);
		demands(demand("D-1", Map.of("djbBillingCycleId", "C-1", "carriedForwardResidualCredit", 100)));

		scheduler.billPendingReadings();

		assertNull(lost.getDemandid());
		verify(billingCycleDao, never()).update(any());
		verifyNoInteractions(meterBillingService);
	}

	private void demands(Demand... demands) {
		when(demandService.searchDemand(eq(TENANT), any(), eq(1L), eq(2L), any(), any(), any(), any()))
				.thenReturn(Arrays.asList(demands));
	}

	private Demand demand(String id, Map<String, Object> details) {
		return Demand.builder().id(id).status(Demand.StatusEnum.ACTIVE).additionalDetails(details).build();
	}

	private void pending(WaterBillingCycle... cycles) {
		when(billingCycleDao.findPendingBillCycleIds(eq(TENANT), anyLong()))
				.thenReturn(Arrays.stream(cycles).map(WaterBillingCycle::getId).toList());
		for (WaterBillingCycle cycle : cycles) {
			when(billingCycleDao.findById(TENANT, cycle.getId())).thenReturn(cycle);
		}
	}

	private WaterBillingCycle cycle(String id, BillingCycleStatus status) {
		WaterBillingCycle cycle = new WaterBillingCycle();
		cycle.setId(id);
		cycle.setTenantid(TENANT);
		cycle.setConnectionno("K-" + id);
		cycle.setMeterreadingid("R-" + id);
		cycle.setStatus(status);
		cycle.setBillingperiodfrom(1L);
		cycle.setBillingperiodto(2L);
		return cycle;
	}
}
