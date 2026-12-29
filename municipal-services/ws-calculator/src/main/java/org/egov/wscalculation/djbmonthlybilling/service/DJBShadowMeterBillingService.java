package org.egov.wscalculation.djbmonthlybilling.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.djbmonthlybilling.model.WaterBillingCycle;
import org.egov.wscalculation.djbmonthlybilling.model.enums.BillingBasis;
import org.egov.wscalculation.djbmonthlybilling.model.enums.BillingCycleStatus;
import org.egov.wscalculation.djbmonthlybilling.model.enums.CorrectionStatus;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlyBillingRule;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBReadingQualityCode;
import org.egov.wscalculation.djbmonthlybilling.repository.WaterBillingCycleDao;
import org.egov.wscalculation.djbmonthlybilling.service.CorrectionService.CorrectionPlanResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.BillingBasisDecision;
import org.egov.wscalculation.djbmonthlybilling.service.dto.ConsumptionResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.MonthlyBillingCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.master.DJBMonthlyBillingMasterProvider;
import org.egov.wscalculation.repository.WSCalculationDao;
import org.egov.wscalculation.service.EnrichmentService;
import org.egov.wscalculation.web.models.MeterConnectionRequest;
import org.egov.wscalculation.web.models.MeterReading;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

@Service
public class DJBShadowMeterBillingService {

	private final WSCalculationDao wSCalculationDao;
	private final EnrichmentService enrichmentService;
	private final DJBMonthlyBillingMasterProvider masterProvider;
	private final DJBMonthlyBillingService monthlyBillingService;
	private final WaterBillingCycleDao billingCycleDao;
	private final CorrectionService correctionService;
	private final DJBMonthlyDemandService demandService;
	private final TransactionTemplate transactionTemplate;

	public DJBShadowMeterBillingService(WSCalculationDao wSCalculationDao, EnrichmentService enrichmentService,
			DJBMonthlyBillingMasterProvider masterProvider, DJBMonthlyBillingService monthlyBillingService,
			WaterBillingCycleDao billingCycleDao, CorrectionService correctionService,
			DJBMonthlyDemandService demandService, PlatformTransactionManager transactionManager) {

		this.wSCalculationDao = wSCalculationDao;
		this.enrichmentService = enrichmentService;
		this.masterProvider = masterProvider;
		this.monthlyBillingService = monthlyBillingService;
		this.billingCycleDao = billingCycleDao;
		this.correctionService = correctionService;
		this.demandService = demandService;
		this.transactionTemplate = new TransactionTemplate(transactionManager);
	}

	public List<MeterReading> createAndCalculate(MeterConnectionRequest request) {

		if (request == null || request.getMeterReading() == null) {
			throw new IllegalArgumentException("meterReadings is required");
		}

		MeterReading reading = request.getMeterReading();
		resolveAndApplyLastValidReading(reading);
		normalizeAverageReadingForPersistence(reading, request.getRequestInfo());
		validate(request);

		/*
		 * Shadow endpoint persists the reading directly through the DAO and then runs
		 * the exact same DJB monthly-billing orchestration used by the real
		 * /meterConnection/_create flow. This avoids a MeterService ->
		 * DJBShadowMeterBillingService -> MeterService circular dependency while
		 * keeping the legacy demand path out.
		 */
		Boolean originalGenerateDemand = reading.getGenerateDemand();
		reading.setGenerateDemand(Boolean.FALSE);

		try {
			reading.setStatus(null);
			enrichmentService.enrichMeterReadingRequest(request.getRequestInfo(), reading);
			prepareBillingCycleReservation(reading, request.getRequestInfo());

			MeterConnectionRequest persistenceRequest = MeterConnectionRequest.builder()
					.requestInfo(request.getRequestInfo()).meterReading(reading).build();
			wSCalculationDao.saveMeterReading(persistenceRequest);

			processDjbBilling(reading, request.getRequestInfo());

			return java.util.Collections.singletonList(reading);

		} finally {
			reading.setGenerateDemand(originalGenerateDemand);
		}
	}


	/**
	 * Resolves the authoritative last valid meter reading for a DJB connection.
	 *
	 * <p>Average-billing requests such as MLOC may arrive with
	 * {@code currentReading = null}. The immediately preceding meter observation
	 * must never be used blindly as the source of the next {@code lastReading};
	 * otherwise consecutive MLOC/PLOC rounds could inherit a null baseline.
	 * The latest confirmed OK billing cycle remains the numeric meter baseline
	 * until a new OK reading is captured.</p>
	 *
	 * <p>The supplied reading is retained when no earlier confirmed OK cycle is
	 * available, which supports the first reading/bootstrap case.</p>
	 */
	public void resolveAndApplyLastValidReading(MeterReading reading) {
		if (reading == null
				|| !"dl.djb".equalsIgnoreCase(reading.getTenantId())
				|| !StringUtils.hasText(reading.getConnectionNo())
				|| reading.getCurrentReadingDate() == null) {
			return;
		}

		WaterBillingCycle previousOk = billingCycleDao.findPreviousOkByConnectionBefore(
				reading.getTenantId(), reading.getConnectionNo(), reading.getCurrentReadingDate());

		if (previousOk != null && previousOk.getCurrentreading() != null) {
			reading.setLastReading(previousOk.getCurrentreading().doubleValue());
		}
	}

	/**
	 * Restores the legacy meter-reading persistence contract for DJB average-billing
	 * remarks. The UI and existing meter-reading APIs expect currentReading to be
	 * populated, while the DJB billing engine must still treat MLOC/PLOC/RDDT/ADF
	 * and other AVERAGE remarks as non-actual readings.
	 *
	 * The persisted value is therefore the last valid meter baseline. The billing
	 * basis is still determined from the MDMS reading-quality treatment, so this
	 * synthetic value is never treated as actual consumption.
	 */
	public void normalizeAverageReadingForPersistence(MeterReading reading, RequestInfo requestInfo) {
		if (reading == null || !"dl.djb".equalsIgnoreCase(reading.getTenantId()) || !StringUtils.hasText(reading.getReadingQualityCode())) {
			return;
		}
		DJBReadingQualityCode rqc = masterProvider.findReadingQualityCode(requestInfo, reading.getTenantId(), reading.getReadingQualityCode());

		if (rqc == null || !"AVERAGE".equalsIgnoreCase(rqc.getBillingTreatment())) {
			return;
		}

		if (reading.getLastReading() == null) {
			throw new IllegalArgumentException("Last reading is required for DJB average-billing reading quality code: "+ reading.getReadingQualityCode());
		}

		// Synthetic persistence value only. ConsumptionService uses BillingBasis.AVERAGE
		// for this RQC and therefore does not derive actual consumption from this value.
		reading.setCurrentReading(reading.getLastReading());
	}

	/**
	 * Returns the authoritative last valid OK reading without mutating the request.
	 * This is useful for validation and audit callers that only need the baseline.
	 */
	public BigDecimal findLastValidReading(String tenantId, String connectionNo, Long beforeTimestamp) {
		if (!StringUtils.hasText(tenantId) || !StringUtils.hasText(connectionNo) || beforeTimestamp == null) {
			return null;
		}
		WaterBillingCycle previousOk = billingCycleDao.findPreviousOkByConnectionBefore(
				tenantId, connectionNo, beforeTimestamp);
		return previousOk == null ? null : previousOk.getCurrentreading();
	}

	public WaterBillingCycle processDjbBilling(MeterReading reading, RequestInfo requestInfo) {

		String tenantId = reading.getTenantId();
		String connectionNo = reading.getConnectionNo();

		/*
		 * External MDMS calls and DJB calculation are deliberately executed outside a
		 * database transaction. Only short local persistence operations below are
		 * transactional. This prevents a slow/unavailable external service from holding
		 * database locks and prevents a remote failure from rolling back unrelated
		 * local work.
		 */
		DJBMonthlyBillingRule rule = masterProvider.getBillingRule(requestInfo, tenantId);
		DJBReadingQualityCode rqc = masterProvider.findReadingQualityCode(requestInfo, tenantId,
				reading.getReadingQualityCode());

		validateMeterReadingOrder(reading);
		validateCurrentReadingAgainstBillingTreatment(reading, rqc);

		long from = reading.getLastReadingDate();
		long to = reading.getCurrentReadingDate();

		WaterBillingCycle cycle = billingCycleDao.findByConnectionAndPeriod(tenantId, connectionNo, from, to);
		boolean existing = cycle != null;

		if (!existing) {
			validateNoOverlappingBillingPeriod(tenantId, connectionNo, from, to);
		}

		if (existing && (StringUtils.hasText(cycle.getBillid())
				|| BillingCycleStatus.BILL_GENERATED.equals(cycle.getStatus()))) {
			throw new IllegalStateException(
					"Billing cycle already has a generated bill for the same period. Use correction/revision flow instead of meter _create: "
							+ cycle.getId());
		}

		if (!existing) {
			cycle = new WaterBillingCycle();
			cycle.setId(UUID.randomUUID().toString());
			cycle.setTenantid(tenantId);
			cycle.setConnectionno(connectionNo);
			cycle.setBillingperiodfrom(from);
			cycle.setBillingperiodto(to);
			cycle.setCreatedby(actor(requestInfo));
			cycle.setCreatedtime(System.currentTimeMillis());
		}

		cycle.setMeterreadingid(reading.getId());
		cycle.setReadingqualitycode(reading.getReadingQualityCode());
		if (StringUtils.hasText(reading.getBillRound())) {
			cycle.setBillround(reading.getBillRound());
		}
		if (reading.getBillRoundStartDay() != null) {
			cycle.setBillroundstartday(reading.getBillRoundStartDay());
		}
		cycle.setCurrentreading(reading.getCurrentReading() == null ? null : BigDecimal.valueOf(reading.getCurrentReading()));
		cycle.setCurrentreadingdate(reading.getCurrentReadingDate());

		WaterBillingCycle previousOk = billingCycleDao.findPreviousOkByConnectionBefore(tenantId, connectionNo, to);
		if (previousOk != null) {
			cycle.setPreviousokreading(previousOk.getCurrentreading());
			cycle.setPreviousokreadingdate(previousOk.getCurrentreadingdate());
		} else if ("OK".equalsIgnoreCase(reading.getReadingQualityCode())) {
			cycle.setPreviousokreading(BigDecimal.valueOf(reading.getLastReading()));
			cycle.setPreviousokreadingdate(reading.getLastReadingDate());
		}

		cycle.setStatus(BillingCycleStatus.CREATED);

		MonthlyBillingCalculationResult calculation = monthlyBillingService.determineCycle(tenantId, connectionNo,
				cycle, rqc, rule);
		BillingBasisDecision decision = calculation.getBillingBasisDecision();
		ConsumptionResult result = calculation.getConsumptionResult();

		cycle.setActualconsumption(result.getActualConsumption());
		cycle.setAverageconsumption(result.getAverageConsumption());
		cycle.setBillingconsumption(result.getBillingConsumption());
		cycle.setPreviousconsumption(result.getPreviousConsumption());
		cycle.setDeviationfactor(result.getDeviationFactor());
		cycle.setOnepointfivexflag(result.isOnePointFiveX());
		cycle.setAveragecyclecount(decision.getAverageCycleCount());
		cycle.setProvisionalcyclecount(decision.getProvisionalCycleCount());
		cycle.setBillingbasis(decision.getBillingBasis());
		cycle.setCorrectionstatus(CorrectionStatus.NOT_REQUIRED);
		cycle.setStatus(BillingCycleStatus.CALCULATED);
		cycle.setLastmodifiedby(actor(requestInfo));
		cycle.setLastmodifiedtime(System.currentTimeMillis());

		final WaterBillingCycle calculatedCycle = cycle;
		final boolean cycleExisted = existing;
		transactionTemplate.executeWithoutResult(status -> {
			WaterBillingCycle current = billingCycleDao.findByConnectionAndPeriod(tenantId, connectionNo, from, to);
			if (!cycleExisted && current != null) {
				throw new IllegalStateException(
						"Billing cycle was created concurrently for the same connection and period: "
								+ current.getId());
			}
			if (cycleExisted && current != null && (StringUtils.hasText(current.getBillid())
					|| BillingCycleStatus.BILL_GENERATED.equals(current.getStatus()))) {
				throw new IllegalStateException(
						"Billing cycle already has a generated bill for the same period: " + current.getId());
			}
			if (cycleExisted) {
				billingCycleDao.update(calculatedCycle);
			} else {
				billingCycleDao.save(calculatedCycle);
			}
		});

		processCalculatedCycleAfterDecision(requestInfo, cycle);
		return cycle;
	}

	/**
	 * Completes billing after the DJB billing-basis decision is persisted.
	 *
	 * For a 1.5x domestic cycle, correction/demand creation is deliberately held
	 * until ZRO APPROVE. A rejected cycle is handled separately by the fallback
	 * provisional path.
	 */
	public void processCalculatedCycleAfterDecision(RequestInfo requestInfo, WaterBillingCycle cycle) {
		if (cycle == null) {
			throw new IllegalArgumentException("Billing cycle is required");
		}

		/*
		 * A flagged 1.5x cycle must not create an automatic correction plan before ZRO
		 * approves it. We still call the demand service: it owns the ZRO gate and will
		 * persist the auditable ZRO-pending calculation snapshot without creating
		 * demand.
		 */
		boolean zroDecisionPending = Boolean.TRUE.equals(cycle.getOnepointfivexflag())
				&& !org.egov.wscalculation.djbmonthlybilling.model.enums.ZroStatus.APPROVED
						.equals(cycle.getZrostatus());

		CorrectionPlanResult correction = null;

		if (BillingBasis.ACTUAL.equals(cycle.getBillingbasis()) && !zroDecisionPending) {
			correction = correctionService.processAutomaticCorrection(requestInfo, cycle.getTenantid(), cycle,
					actor(requestInfo), System.currentTimeMillis());

			if (correction != null && correction.isManualReviewRequired()) {
				/*
				 * Do not generate the OK-to-OK demand when DJB Table 25 does not
				 * authorize automatic cancellation of every intervening estimated
				 * cycle. The demand would span those cycles while their earlier
				 * average/provisional demands remained active, risking double billing.
				 * Retain the calculated cycle and expose the review state for operations.
				 */
				cycle.setCorrectionstatus(CorrectionStatus.MANUAL_REVIEW_REQUIRED);
				cycle.setZroremarks(correction.getReason());
				cycle.setStatus(BillingCycleStatus.CALCULATED);
				cycle.setLastmodifiedby(actor(requestInfo));
				cycle.setLastmodifiedtime(System.currentTimeMillis());
				persistCycleUpdate(cycle);
				return;
			}

			if (correction != null && correction.isCorrectionRequired()) {
				cycle.setCorrectionstatus(CorrectionStatus.PENDING);
				persistCycleUpdate(cycle);
			}
		}

		BigDecimal paidAdjustmentAmount = BigDecimal.ZERO;
		if (correction != null && correction.getPlan() != null) {
			paidAdjustmentAmount = correction.getPlan().getPaidAdjustmentAmount();
		}

		DJBMonthlyDemandService.DemandResult demandResult = demandService.createDemand(requestInfo, cycle,
				paidAdjustmentAmount);

		if (!demandResult.isDemandCreated()) {
			if (demandResult.isZroRequired()) {
				cycle.setStatus(BillingCycleStatus.CALCULATED);
				persistCycleUpdate(cycle);
			}
			return;
		}

		if (correction != null && correction.getPlan() != null && demandResult.getAppliedPaidAdjustmentAmount() != null
				&& demandResult.getResidualPaidCreditAmount() != null) {
			correction.getPlan().setAppliedPaidAdjustmentAmount(demandResult.getAppliedPaidAdjustmentAmount());
			correction.getPlan().setResidualPaidCreditAmount(demandResult.getResidualPaidCreditAmount());
			correction.getCorrection().setAppliedpaidadjustmentamount(demandResult.getAppliedPaidAdjustmentAmount());
			correction.getCorrection().setResidualpaidcreditamount(demandResult.getResidualPaidCreditAmount());
			correction.getCorrection().setLastmodifiedby(actor(requestInfo));
			correction.getCorrection().setLastmodifiedtime(System.currentTimeMillis());
			correctionService.updateCorrectionAmounts(cycle.getTenantid(), correction.getCorrection());
		}

		if (demandResult.getDemand() != null && StringUtils.hasText(demandResult.getDemand().getId())) {
			cycle.setDemandid(demandResult.getDemand().getId());
		}

		if (CorrectionStatus.PENDING.equals(cycle.getCorrectionstatus())) {
			if (correction != null && correction.getPlan() != null) {
				correctionService.deactivateSupersededDemands(requestInfo, cycle.getTenantid(), correction.getPlan());
			}

			if (!StringUtils.hasText(cycle.getBillid())) {
				try {
					String correctedBillId = demandResult.getDemand() != null
							? demandService.fetchBillForExistingDemand(requestInfo, demandResult.getDemand())
							: demandService.fetchBillForExistingDemand(requestInfo, cycle.getTenantid(),
									cycle.getConnectionno());

					if (StringUtils.hasText(correctedBillId)) {
						cycle.setBillid(correctedBillId);
						cycle.setStatus(BillingCycleStatus.BILL_GENERATED);
						if (correction != null && correction.getPlan() != null) {
							correctionService.completeAutomaticCorrection(cycle.getTenantid(), correction.getPlan(),
									cycle.getDemandid(), correctedBillId, actor(requestInfo),
									System.currentTimeMillis());
							cycle.setCorrectionstatus(CorrectionStatus.COMPLETED);
						}
					}
				} catch (RuntimeException ex) {
					cycle.setStatus(BillingCycleStatus.DEMAND_CREATED);
					cycle.setCorrectionstatus(CorrectionStatus.PENDING);
				}
			} else {
				cycle.setStatus(BillingCycleStatus.BILL_GENERATED);
				if (correction != null && correction.getPlan() != null) {
					correctionService.completeAutomaticCorrection(cycle.getTenantid(), correction.getPlan(),
							cycle.getDemandid(), cycle.getBillid(), actor(requestInfo), System.currentTimeMillis());
					cycle.setCorrectionstatus(CorrectionStatus.COMPLETED);
				}
			}
		} else if (StringUtils.hasText(demandResult.getBillId())) {
			cycle.setBillid(demandResult.getBillId());
			cycle.setStatus(BillingCycleStatus.BILL_GENERATED);
		} else if (!StringUtils.hasText(cycle.getBillid()) && StringUtils.hasText(cycle.getDemandid())) {
			/*
			 * Recovery path for a demand that was persisted successfully while bill
			 * generation failed. The existing demand is reused; no second demand is
			 * created.
			 */
			try {
				String recoveredBillId = demandService.fetchBillForExistingDemand(requestInfo, cycle.getTenantid(),
						cycle.getConnectionno());
				if (StringUtils.hasText(recoveredBillId)) {
					cycle.setBillid(recoveredBillId);
					cycle.setStatus(BillingCycleStatus.BILL_GENERATED);
				} else {
					cycle.setStatus(BillingCycleStatus.DEMAND_CREATED);
				}
			} catch (RuntimeException ex) {
				cycle.setStatus(BillingCycleStatus.DEMAND_CREATED);
			}
		} else {
			cycle.setStatus(BillingCycleStatus.DEMAND_CREATED);
		}

		cycle.setLastmodifiedby(actor(requestInfo));
		cycle.setLastmodifiedtime(System.currentTimeMillis());
		persistCycleUpdate(cycle);
	}

	private void persistCycleUpdate(WaterBillingCycle cycle) {
		transactionTemplate.executeWithoutResult(status -> billingCycleDao.update(cycle));
	}

	private void validateNoOverlappingBillingPeriod(String tenantId, String connectionNo, long from, long to) {
		if (to <= from) {
			throw new IllegalArgumentException("Current reading date must be after last reading date");
		}

		List<WaterBillingCycle> overlaps = billingCycleDao.findOverlappingCycles(tenantId, connectionNo, from, to);
		if (overlaps == null || overlaps.isEmpty()) {
			return;
		}

		WaterBillingCycle overlap = overlaps.get(0);
		throw new IllegalStateException("Billing period overlaps an existing billing cycle. Existing period: "
				+ overlap.getBillingperiodfrom() + "-" + overlap.getBillingperiodto() + ", requested period: " + from
				+ "-" + to + ". Existing cycle: " + overlap.getId());
	}

	/**
	 * Enterprise-safe reservation using the existing billing-cycle table.
	 *
	 * The transaction takes a PostgreSQL advisory lock for tenant+connection,
	 * checks exact/finalized duplicates and interval overlap, then inserts a
	 * CREATED reservation when necessary. No additional table is required. Because
	 * the reservation survives after the short transaction, a later retry can
	 * continue the same incomplete cycle if Kafka/external billing fails.
	 */
	public void prepareBillingCycleReservation(MeterReading reading, RequestInfo requestInfo) {
		validateMeterReadingOrder(reading);

		if (!"dl.djb".equalsIgnoreCase(reading.getTenantId())) {
			return;
		}

		/*
		 * Resolve the MDMS RQC before the meter reading is published to the
		 * asynchronous persister. This prevents an invalid "null current reading"
		 * payload from being persisted first and rejected only later by billing.
		 */
		DJBReadingQualityCode rqc = masterProvider.findReadingQualityCode(requestInfo, reading.getTenantId(),
				reading.getReadingQualityCode());
		validateCurrentReadingAgainstBillingTreatment(reading, rqc);

		final String tenantId = reading.getTenantId();
		final String connectionNo = reading.getConnectionNo();
		final long from = reading.getLastReadingDate();
		final long to = reading.getCurrentReadingDate();

		transactionTemplate.executeWithoutResult(status -> {
			billingCycleDao.lockConnectionForBilling(tenantId, connectionNo);

			WaterBillingCycle existing = billingCycleDao.findByConnectionAndPeriod(tenantId, connectionNo, from, to);
			if (existing != null) {
				if (StringUtils.hasText(existing.getBillid())
						|| BillingCycleStatus.BILL_GENERATED.equals(existing.getStatus())) {
					throw new IllegalStateException(
							"A billing cycle with the same connection and period is already billed: " + existing.getId()
									+ ". Use correction/revision flow instead.");
				}
				// Existing non-finalized cycle is a recoverable reservation. Keep the
				// incoming bill-round metadata on the reservation as well.
				if (StringUtils.hasText(reading.getBillRound())) {
					existing.setBillround(reading.getBillRound());
				}
				if (reading.getBillRoundStartDay() != null) {
					existing.setBillroundstartday(reading.getBillRoundStartDay());
				}
				if (StringUtils.hasText(reading.getBillRound()) || reading.getBillRoundStartDay() != null) {
					existing.setLastmodifiedby(actor(requestInfo));
					existing.setLastmodifiedtime(System.currentTimeMillis());
					billingCycleDao.update(existing);
				}
				reading.setBillingCycleId(existing.getId());
				return;
			}

			validateNoOverlappingBillingPeriod(tenantId, connectionNo, from, to);

			WaterBillingCycle reservation = new WaterBillingCycle();
			reservation.setId(UUID.randomUUID().toString());
			reservation.setTenantid(tenantId);
			reservation.setConnectionno(connectionNo);
			reservation.setBillingperiodfrom(from);
			reservation.setBillingperiodto(to);
			reservation.setMeterreadingid(reading.getId());
			reservation.setReadingqualitycode(reading.getReadingQualityCode());
			if (StringUtils.hasText(reading.getBillRound())) {
				reservation.setBillround(reading.getBillRound());
			}
			if (reading.getBillRoundStartDay() != null) {
				reservation.setBillroundstartday(reading.getBillRoundStartDay());
			}
			reservation.setCurrentreading(reading.getCurrentReading() == null ? null : BigDecimal.valueOf(reading.getCurrentReading()));
			reservation.setCurrentreadingdate(reading.getCurrentReadingDate());
			reservation.setOnepointfivexflag(false);
			reservation.setAveragecyclecount(0);
			reservation.setProvisionalcyclecount(0);
			reservation.setStatus(BillingCycleStatus.CREATED);
			reservation.setCreatedby(actor(requestInfo));
			reservation.setCreatedtime(System.currentTimeMillis());
			reservation.setLastmodifiedby(actor(requestInfo));
			reservation.setLastmodifiedtime(System.currentTimeMillis());
			billingCycleDao.save(reservation);
			reading.setBillingCycleId(reservation.getId());
		});
	}

	private void validateMeterReadingOrder(MeterReading reading) {
		if (reading == null || reading.getLastReadingDate() == null || reading.getCurrentReadingDate() == null
				|| reading.getLastReading() == null) {
			throw new IllegalArgumentException("Last reading and reading dates are required");
		}
		if (reading.getCurrentReadingDate() < reading.getLastReadingDate()) {
			throw new IllegalArgumentException("Current reading date cannot be earlier than last reading date");
		}
		if (reading.getCurrentReading() == null) {
			if (!allowsNullCurrentReading(reading.getReadingQualityCode())) {
				throw new IllegalArgumentException("Current reading is required for reading quality code: "
						+ reading.getReadingQualityCode());
			}
			return;
		}
		if (reading.getCurrentReading() < reading.getLastReading()) {
			throw new IllegalArgumentException("Current meter reading cannot be less than last meter reading");
		}
	}

	private boolean allowsNullCurrentReading(String readingQualityCode) {
		/*
		 * This method is only used before MDMS is fetched. The authoritative
		 * validation happens in validateCurrentReadingAgainstBillingTreatment().
		 * For the legacy validation layer we allow a null value for any non-OK DJB
		 * reading-quality code; unknown/incorrect codes are rejected by MDMS-backed
		 * validation before billing is calculated.
		 */
		return StringUtils.hasText(readingQualityCode) && !"OK".equalsIgnoreCase(readingQualityCode);
	}

	private void validateCurrentReadingAgainstBillingTreatment(MeterReading reading, DJBReadingQualityCode rqc) {
		if (reading.getCurrentReading() != null) {
			return;
		}
		if (rqc == null || !"AVERAGE".equalsIgnoreCase(rqc.getBillingTreatment())) {
			throw new IllegalArgumentException("Current reading is required for billing treatment: "
					+ (rqc == null ? "UNKNOWN" : rqc.getBillingTreatment()) + ". Reading quality code: "
					+ reading.getReadingQualityCode());
		}
	}

	/**
	 * Rejects a new meter-reading request only when the same billing period is
	 * already finalized. A cycle with a missing demand/bill is intentionally
	 * allowed so a previous partially completed external call can be retried
	 * safely.
	 */
	public void validateCanCreateBillingCycle(MeterReading reading) {
		if (reading == null || reading.getTenantId() == null || reading.getConnectionNo() == null
				|| reading.getLastReadingDate() == null || reading.getCurrentReadingDate() == null) {
			return;
		}
		if (!"dl.djb".equalsIgnoreCase(reading.getTenantId())) {
			return;
		}
		validateMeterReadingOrder(reading);
	}

	private void validate(MeterConnectionRequest request) {

		if (request == null || request.getMeterReading() == null) {
			throw new IllegalArgumentException("meterReadings is required");
		}

		MeterReading reading = request.getMeterReading();

		if (!"dl.djb".equalsIgnoreCase(reading.getTenantId())) {
			throw new IllegalArgumentException("DJB shadow API only supports tenant dl.djb");
		}

		if (reading.getCurrentReadingDate() == null || reading.getLastReading() == null
				|| reading.getLastReadingDate() == null) {
			throw new IllegalArgumentException("last reading and dates are required");
		}

		if (reading.getReadingQualityCode() == null) {
			throw new IllegalArgumentException("readingQualityCode is required");
		}

		if (reading.getCurrentReading() == null
				&& !allowsNullCurrentReading(reading.getReadingQualityCode())) {
			throw new IllegalArgumentException("current reading is required for reading quality code: "
					+ reading.getReadingQualityCode());
		}
	}

	private String actor(RequestInfo requestInfo) {

		if (requestInfo != null && requestInfo.getUserInfo() != null) {

			if (requestInfo.getUserInfo().getUuid() != null) {
				return requestInfo.getUserInfo().getUuid();
			}

			if (requestInfo.getUserInfo().getUserName() != null) {
				return requestInfo.getUserInfo().getUserName();
			}
		}

		return "SYSTEM";
	}
}
