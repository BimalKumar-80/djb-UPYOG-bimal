package org.egov.wscalculation.djbmonthlybilling.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.djbmonthlybilling.model.DJBMonthlyBillingCalculation;
import org.egov.wscalculation.djbmonthlybilling.model.WaterBillingCycle;
import org.egov.wscalculation.djbmonthlybilling.model.enums.BillingBasis;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlyBillingRule;
import org.egov.wscalculation.djbmonthlybilling.repository.DJBMonthlyBillingCalculationDao;
import org.egov.wscalculation.djbmonthlybilling.repository.WaterBillingCycleDao;
import org.egov.wscalculation.djbmonthlybilling.service.dto.RebateCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.RebateItem;
import org.egov.wscalculation.djbmonthlybilling.service.dto.SewerageCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.TariffCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.TariffSlabCharge;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingStatement;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.model.MeterAccountBillingProfile;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

@Service
public class DJBMonthlyBillingCalculationSnapshotService {

	public static final String ENGINE_VERSION = "DJB-MONTHLY-BILLING-1.0";
	private static final int MONEY_SCALE = 2;

	private final DJBMonthlyBillingCalculationDao calculationDao;
	private final WaterBillingCycleDao billingCycleDao;
	private final ObjectMapper objectMapper;

	public DJBMonthlyBillingCalculationSnapshotService(DJBMonthlyBillingCalculationDao calculationDao,
			WaterBillingCycleDao billingCycleDao, ObjectMapper objectMapper) {
		this.calculationDao = calculationDao;
		this.billingCycleDao = billingCycleDao;
		this.objectMapper = objectMapper;
	}

	public String persist(RequestInfo requestInfo, WaterBillingCycle cycle, MeterAccount account,
			TariffCalculationResult water, SewerageCalculationResult sewerage,
			RebateCalculationResult rebate, DJBMonthlyBillingRule billingRule, BigDecimal appliedPaidAdjustment,
			BigDecimal residualPaidCredit, BigDecimal carriedForwardCreditApplied,
			List<String> carriedForwardCreditAllocationIds, BigDecimal netAmount) {

		DJBMonthlyBillingCalculation existing = null;
		if (cycle != null && StringUtils.hasText(cycle.getId())) {
			existing = calculationDao.findByBillingCycle(cycle.getTenantid(), cycle.getId());
		}

		/*
		 * A ZRO-pending cycle already has a snapshot with charges=null. Once ZRO
		 * approves the cycle, the normal demand path calculates water/sewerage/rebates
		 * and comes back here. Reusing only the calculation id is not enough: the
		 * persisted snapshot must also be replaced with the final calculated statement.
		 * Otherwise the fetch API will correctly read the old ZRO_PENDING snapshot and
		 * expose charges=null even though the demand/bill was generated successfully.
		 */
		String calculationId = existing != null && StringUtils.hasText(existing.getId())
				? existing.getId()
				: UUID.randomUUID().toString();
		long now = System.currentTimeMillis();

		DJBMonthlyBillingStatement statement = buildStatement(cycle, account, water, sewerage, rebate,
				billingRule, appliedPaidAdjustment, residualPaidCredit, carriedForwardCreditApplied,
				carriedForwardCreditAllocationIds, netAmount, calculationId, now, actor(requestInfo));

		final String snapshotJson;
		try {
			snapshotJson = objectMapper.writeValueAsString(statement);
		} catch (JsonProcessingException ex) {
			throw new IllegalStateException("Unable to serialize DJB billing calculation snapshot for " + cycle.getId(),
					ex);
		}

		String finalStatus = StringUtils.hasText(cycle.getBillid())
				? "BILL_GENERATED"
				: (StringUtils.hasText(cycle.getDemandid()) ? "DEMAND_CREATED" : "CALCULATED");

		DJBMonthlyBillingCalculation calculation = DJBMonthlyBillingCalculation.builder().id(calculationId)
				.tenantid(cycle.getTenantid()).billingcycleid(cycle.getId()).connectionno(cycle.getConnectionno())
				.engineversion(ENGINE_VERSION).status(finalStatus).calculatedtime(now).calculatedby(actor(requestInfo))
				.snapshotjson(snapshotJson).build();

		if (existing != null && StringUtils.hasText(existing.getId())) {
			if (calculationDao.updateSnapshot(cycle.getTenantid(), calculationId, finalStatus, now,
					actor(requestInfo), snapshotJson) != 1) {
				throw new IllegalStateException("Failed to refresh DJB billing calculation snapshot for " + cycle.getId());
			}
		} else if (calculationDao.save(calculation) != 1) {
			throw new IllegalStateException("Failed to persist DJB billing calculation snapshot for " + cycle.getId());
		}

		return calculationId;
	}

	/**
	 * Persists an auditable statement for a domestic 1.5x cycle that is waiting for
	 * ZRO verification. No demand or bill is created at this stage; the snapshot
	 * records the decision context so the fetch API remains useful while billing is
	 * blocked.
	 */
	public String persistPendingZro(RequestInfo requestInfo, WaterBillingCycle cycle, MeterAccount account,
			DJBMonthlyBillingRule billingRule) {

		if (StringUtils.hasText(cycle.getCalculationid())) {
			updateStatus(cycle.getTenantid(), cycle.getCalculationid(), "ZRO_PENDING");
			return cycle.getCalculationid();
		}

		String calculationId = UUID.randomUUID().toString();
		long now = System.currentTimeMillis();

		BigDecimal multiplier = billingRule != null && billingRule.getHighConsumptionMultiplier() != null
				? BigDecimal.valueOf(billingRule.getHighConsumptionMultiplier())
				: new BigDecimal("1.5");
		Long normalizationFrom = DJBConsumptionPeriodUtil.resolveNormalizationStart(
				cycle.getPreviousokreadingdate(), cycle.getBillingperiodfrom());
		BigDecimal billingDays = DJBConsumptionPeriodUtil.calculateElapsedDays(cycle.getBillingperiodfrom(), cycle.getBillingperiodto());
		BigDecimal normalizationDays = DJBConsumptionPeriodUtil.calculateElapsedDays(normalizationFrom, cycle.getBillingperiodto());
		BigDecimal monthlyConsumption = DJBConsumptionPeriodUtil.toMonthlyConsumption(cycle.getActualconsumption(),
				normalizationFrom, cycle.getBillingperiodto());
		BigDecimal threshold = cycle.getPreviousconsumption() == null ? null
				: cycle.getPreviousconsumption().multiply(multiplier);
		boolean exceeded = threshold != null && monthlyConsumption != null
				&& monthlyConsumption.compareTo(threshold) > 0;
		BigDecimal minimumZroConsumption = billingRule != null && billingRule.getHighConsumptionThresholdKl() != null
				? BigDecimal.valueOf(billingRule.getHighConsumptionThresholdKl().longValue())
				: new BigDecimal("20");

		MeterAccountBillingProfile billingProfile = account == null ? null : account.getBillingProfile();
		DJBMonthlyBillingStatement statement = DJBMonthlyBillingStatement.builder()
				.consumer(DJBMonthlyBillingStatement.Consumer.builder().tenantId(cycle.getTenantid())
						.connectionNo(cycle.getConnectionno())
						.tariffCategory(account == null ? null : normalizeTariffCategory(account.getCategoryCode()))
						.propertyUsage(billingProfile == null ? null : billingProfile.getPropertyUsage())
						.propertyAreaSqm(billingProfile == null ? null : billingProfile.getPropertyAreaSqm())
						.name(account == null ? null : account.getConsumerName())
						.address(account == null ? null : account.getConsumerAddress())
						.phone(account == null ? null : account.getMobileNumber()).build())
				.billingCycle(DJBMonthlyBillingStatement.BillingCycle.builder().id(cycle.getId())
						.periodFrom(cycle.getBillingperiodfrom()).periodTo(cycle.getBillingperiodto())
						.meterReadingId(cycle.getMeterreadingid()).readingQualityCode(cycle.getReadingqualitycode())
						.billingBasis(cycle.getBillingbasis() == null ? null : cycle.getBillingbasis().toString())
						.correctionStatus(
								cycle.getCorrectionstatus() == null ? null : cycle.getCorrectionstatus().toString())
						.status("CALCULATED").averageCycleCount(cycle.getAveragecyclecount())
						.provisionalCycleCount(cycle.getProvisionalcyclecount())
						.zroStatus(cycle.getZrostatus() == null ? "PENDING" : cycle.getZrostatus().toString())
						.zroRemarks(cycle.getZroremarks()).build())
				.reading(DJBMonthlyBillingStatement.Reading.builder().previousReading(cycle.getPreviousokreading())
						.previousReadingDate(cycle.getPreviousokreadingdate()).currentReading(cycle.getCurrentreading())
						.currentReadingDate(cycle.getCurrentreadingdate())
						.previousConsumption(cycle.getPreviousconsumption())
						.actualConsumption(cycle.getActualconsumption())
						.monthlyConsumption(monthlyConsumption)
						.billingConsumption(cycle.getBillingconsumption()).billingDays(billingDays)
						.averageConsumption(cycle.getAverageconsumption()).deviationFactor(cycle.getDeviationfactor())
						.unit("KL").build())
				.billingDecision(DJBMonthlyBillingStatement.BillingDecision.builder()
						.basis(cycle.getBillingbasis() == null ? null : cycle.getBillingbasis().toString())
						.reasonCode("ONE_POINT_FIVE_X_ZRO")
						.reason("DJB 1.5x high-consumption verification is pending; demand and bill generation are withheld until ZRO action.")
						.actualReadingAvailable(cycle.getActualconsumption() != null)
						.historicalAverage(cycle.getAverageconsumption())
						.minimumBillingConsumption(
								billingRule == null || billingRule.getMinimumPostAverageConsumptionKl() == null ? null
										: BigDecimal
												.valueOf(billingRule.getMinimumPostAverageConsumptionKl().longValue()))
						.averageCycleCount(cycle.getAveragecyclecount())
						.provisionalCycleCount(cycle.getProvisionalcyclecount())
						.billingRuleCode(billingRule == null ? null : billingRule.getCode())
						.configuredAverageMaximumCycles(
								billingRule == null ? null : billingRule.getAverageMaximumCycles())
						.configuredProvisionalMaximumCycles(
								billingRule == null ? null : billingRule.getProvisionalMaximumCycles())
						.build())
				.onePointFiveX(DJBMonthlyBillingStatement.OnePointFiveX.builder()
						.evaluated(cycle.getPreviousconsumption() != null && monthlyConsumption != null)
						.multiplier(multiplier).previousConsumption(cycle.getPreviousconsumption())
						.thresholdConsumption(threshold).actualConsumption(cycle.getActualconsumption())
						.monthlyConsumption(monthlyConsumption).billingDays(normalizationDays)
						.exceeded(exceeded).minimumZroConsumption(minimumZroConsumption).zroRequired(true)
						.reason("Monthly-equivalent consumption exceeds the configured 1.5x threshold and is at/above the ZRO minimum; verification is pending.")
						.build())
				.charges(null)
				.adjustments(DJBMonthlyBillingStatement.Adjustments.builder()
						.paidCorrectionApplied(BigDecimal.ZERO.setScale(MONEY_SCALE))
						.residualPaidCreditCreated(BigDecimal.ZERO.setScale(MONEY_SCALE))
						.carriedForwardCreditApplied(BigDecimal.ZERO.setScale(MONEY_SCALE))
						.carriedForwardCreditAllocationIds(new ArrayList<String>()).build())
				.correction(DJBMonthlyBillingStatement.CorrectionSummary.builder().required(false)
						.status(cycle.getCorrectionstatus() == null ? null : cycle.getCorrectionstatus().toString())
						.build())
				.reconciliation(DJBMonthlyBillingStatement.Reconciliation.builder().calculatedAmount(null)
						.billedAmount(null).difference(null).status("ZRO_PENDING").build())
				.demand(null).bill(null)
				.audit(DJBMonthlyBillingStatement.Audit.builder().calculationId(calculationId)
						.engineVersion(ENGINE_VERSION).calculatedAt(now).calculatedBy(actor(requestInfo))
						.calculationStatus("ZRO_PENDING")
						.billingRuleCode(billingRule == null ? null : billingRule.getCode())
						.tariffId(account == null ? null : account.getCategoryCode())
						.sewerageRuleCodes(new ArrayList<String>()).rebateCodes(new ArrayList<String>()).build())
				.build();

		final String snapshotJson;
		try {
			snapshotJson = objectMapper.writeValueAsString(statement);
		} catch (JsonProcessingException ex) {
			throw new IllegalStateException(
					"Unable to serialize DJB ZRO pending calculation snapshot for " + cycle.getId(), ex);
		}

		DJBMonthlyBillingCalculation calculation = DJBMonthlyBillingCalculation.builder().id(calculationId)
				.tenantid(cycle.getTenantid()).billingcycleid(cycle.getId()).connectionno(cycle.getConnectionno())
				.engineversion(ENGINE_VERSION).status("ZRO_PENDING").calculatedtime(now)
				.calculatedby(actor(requestInfo)).snapshotjson(snapshotJson).build();

		if (calculationDao.save(calculation) != 1) {
			throw new IllegalStateException(
					"Failed to persist DJB ZRO pending calculation snapshot for " + cycle.getId());
		}
		return calculationId;
	}

	public void updateStatus(String tenantId, String calculationId, String status) {
		if (!StringUtils.hasText(calculationId) || !StringUtils.hasText(tenantId) || !StringUtils.hasText(status)) {
			return;
		}
		if (calculationDao.updateStatus(tenantId, calculationId, status) != 1) {
			throw new IllegalStateException(
					"Failed to update DJB billing calculation snapshot status for " + calculationId);
		}
	}

	public DJBMonthlyBillingStatement read(String tenantId, String calculationId) {
		if (!StringUtils.hasText(calculationId)) {
			return null;
		}
		DJBMonthlyBillingCalculation calculation = calculationDao.findById(tenantId, calculationId);
		if (calculation == null || !StringUtils.hasText(calculation.getSnapshotjson())) {
			return null;
		}
		try {
			DJBMonthlyBillingStatement statement = objectMapper.readValue(calculation.getSnapshotjson(),
					DJBMonthlyBillingStatement.class);
			if (statement.getAudit() != null) {
				statement.getAudit().setCalculationStatus(calculation.getStatus());
			}
			return statement;
		} catch (Exception ex) {
			throw new IllegalStateException("Unable to read DJB billing calculation snapshot " + calculationId, ex);
		}
	}

	private DJBMonthlyBillingStatement buildStatement(WaterBillingCycle cycle, MeterAccount account,
			TariffCalculationResult water, SewerageCalculationResult sewerage,
			RebateCalculationResult rebate, DJBMonthlyBillingRule billingRule, BigDecimal appliedPaidAdjustment,
			BigDecimal residualPaidCredit, BigDecimal carriedForwardCreditApplied,
			List<String> carriedForwardCreditAllocationIds, BigDecimal netAmount, String calculationId,
			long calculatedAt, String calculatedBy) {

		BigDecimal multiplier = billingRule != null && billingRule.getHighConsumptionMultiplier() != null
				? BigDecimal.valueOf(billingRule.getHighConsumptionMultiplier())
				: new BigDecimal("1.5");
		Long normalizationFrom = DJBConsumptionPeriodUtil.resolveNormalizationStart(
				cycle.getPreviousokreadingdate(), cycle.getBillingperiodfrom());
		BigDecimal billingDays = DJBConsumptionPeriodUtil.calculateElapsedDays(cycle.getBillingperiodfrom(), cycle.getBillingperiodto());
		BigDecimal normalizationDays = DJBConsumptionPeriodUtil.calculateElapsedDays(normalizationFrom, cycle.getBillingperiodto());
		BigDecimal monthlyConsumption = DJBConsumptionPeriodUtil.toMonthlyConsumption(cycle.getActualconsumption(),
				normalizationFrom, cycle.getBillingperiodto());
		BigDecimal threshold = cycle.getPreviousconsumption() == null ? null
				: cycle.getPreviousconsumption().multiply(multiplier);
		boolean onePointFiveExceeded = Boolean.TRUE.equals(cycle.getOnepointfivexflag());
		BigDecimal minimumZroConsumption = billingRule != null && billingRule.getHighConsumptionThresholdKl() != null
				? BigDecimal.valueOf(billingRule.getHighConsumptionThresholdKl().longValue())
				: new BigDecimal("20");

		boolean zroRequired = Boolean.TRUE.equals(cycle.getOnepointfivexflag())
				&& "DOMESTIC".equalsIgnoreCase(water.getCategory())
				&& org.egov.wscalculation.djbmonthlybilling.model.enums.ZroStatus.PENDING.equals(cycle.getZrostatus());

		String billingBasis = cycle.getBillingbasis() == null ? null : cycle.getBillingbasis().toString();
		String decisionReason;
		String reasonCode;
		if (BillingBasis.ACTUAL.equals(cycle.getBillingbasis())
				|| BillingBasis.CORRECTED_ACTUAL.equals(cycle.getBillingbasis())) {
			decisionReason = "Actual meter consumption is billed for the selected OK/corrected-actual cycle.";
			reasonCode = BillingBasis.CORRECTED_ACTUAL.equals(cycle.getBillingbasis()) ? "CORRECTION_COMPLETED"
					: "RQC_OK";
		} else if (BillingBasis.AVERAGE.equals(cycle.getBillingbasis())) {
			decisionReason = "Meter reading quality code " + cycle.getReadingqualitycode()
					+ " is billed on the DJB average basis.";
			reasonCode = "RQC_AVERAGE";
		} else if (BillingBasis.PROVISIONAL.equals(cycle.getBillingbasis())) {
			decisionReason = "The cycle is billed on DJB provisional consumption after an estimated/rejected billing decision.";
			reasonCode = "PROVISIONAL_BILLING";
		} else {
			decisionReason = "Billing basis was determined by the DJB monthly billing engine.";
			reasonCode = "BILLING_BASIS_ENGINE";
		}

		List<DJBMonthlyBillingStatement.Slab> slabs = new ArrayList<DJBMonthlyBillingStatement.Slab>();
		if (water.getSlabCharges() != null) {
			for (TariffSlabCharge slab : water.getSlabCharges()) {
				slabs.add(DJBMonthlyBillingStatement.Slab.builder().from(slab.getFrom()).to(slab.getTo())
						.units(slab.getUnits()).ratePerKl(slab.getRatePerKl()).charge(slab.getCharge())
						.explanation(buildSlabExplanation(slab, water.getBillingPeriodMonths())).build());
			}
		}

		List<DJBMonthlyBillingStatement.RebateLine> rebateLines = new ArrayList<DJBMonthlyBillingStatement.RebateLine>();
		if (rebate != null && rebate.getRebateItems() != null) {
			for (RebateItem item : rebate.getRebateItems()) {
				rebateLines.add(DJBMonthlyBillingStatement.RebateLine.builder().code(item.getCode())
						.name(item.getName()).rate(item.getRate()).baseAmount(item.getBaseAmount())
						.rebateAmount(item.getRebateAmount()).explanation(item.getExplanation()).build());
			}
		}

		BigDecimal grossAmount = water.getTotalWaterCharge().add(sewerage.getTotalSewerageCharge())
				.setScale(MONEY_SCALE, RoundingMode.HALF_UP);

		BigDecimal configuredMinimum = null;
		if (billingRule != null && (cycle.getBillingbasis() == BillingBasis.PROVISIONAL
				|| cycle.getBillingbasis() == BillingBasis.AVERAGE)) {
			configuredMinimum = billingRule.getMinimumPostAverageConsumptionKl() == null ? null
					: BigDecimal.valueOf(billingRule.getMinimumPostAverageConsumptionKl().longValue());
		}

		decisionReason = buildDecisionReason(cycle, billingRule, decisionReason, configuredMinimum);

		DJBMonthlyBillingStatement.CorrectionSummary correction = buildCorrectionSummary(cycle);

		List<String> sewerageRuleCodes = new ArrayList<String>();
		if (sewerage.getRegularRuleCode() != null)
			sewerageRuleCodes.add(sewerage.getRegularRuleCode());
		if (sewerage.getAdditionalRuleCode() != null)
			sewerageRuleCodes.add(sewerage.getAdditionalRuleCode());

		List<String> rebateCodes = new ArrayList<String>();
		for (DJBMonthlyBillingStatement.RebateLine line : rebateLines) {
			if (line.getCode() != null)
				rebateCodes.add(line.getCode());
		}

		MeterAccountBillingProfile billingProfile = account == null ? null : account.getBillingProfile();
		return DJBMonthlyBillingStatement.builder()
				.consumer(DJBMonthlyBillingStatement.Consumer.builder().tenantId(cycle.getTenantid())
						.connectionNo(cycle.getConnectionno()).tariffCategory(water.getCategory())
						.propertyUsage(billingProfile == null ? null : billingProfile.getPropertyUsage())
						.propertyAreaSqm(billingProfile == null ? null : billingProfile.getPropertyAreaSqm())
						.name(account == null ? null : account.getConsumerName())
						.address(account == null ? null : account.getConsumerAddress())
						.phone(account == null ? null : account.getMobileNumber()).build())
				.billingCycle(DJBMonthlyBillingStatement.BillingCycle.builder().id(cycle.getId())
						.periodFrom(cycle.getBillingperiodfrom()).periodTo(cycle.getBillingperiodto())
						.meterReadingId(cycle.getMeterreadingid()).readingQualityCode(cycle.getReadingqualitycode())
						.billingBasis(billingBasis)
						.correctionStatus(
								cycle.getCorrectionstatus() == null ? null : cycle.getCorrectionstatus().toString())
						.status(cycle.getStatus() == null ? null : cycle.getStatus().toString())
						.averageCycleCount(cycle.getAveragecyclecount())
						.provisionalCycleCount(cycle.getProvisionalcyclecount())
						.zroStatus(cycle.getZrostatus() == null ? null : cycle.getZrostatus().toString())
						.zroRemarks(cycle.getZroremarks()).build())
				.reading(DJBMonthlyBillingStatement.Reading.builder().previousReading(cycle.getPreviousokreading())
						.previousReadingDate(cycle.getPreviousokreadingdate()).currentReading(cycle.getCurrentreading())
						.currentReadingDate(cycle.getCurrentreadingdate())
						.previousConsumption(cycle.getPreviousconsumption())
						.actualConsumption(cycle.getActualconsumption())
						.monthlyConsumption(monthlyConsumption)
						.billingConsumption(cycle.getBillingconsumption()).billingDays(billingDays)
						.averageConsumption(cycle.getAverageconsumption()).deviationFactor(cycle.getDeviationfactor())
						.unit("KL").build())
				.billingDecision(DJBMonthlyBillingStatement.BillingDecision.builder().basis(billingBasis)
						.reasonCode(reasonCode).reason(decisionReason)
						.actualReadingAvailable(cycle.getActualconsumption() != null)
						.historicalAverage(cycle.getAverageconsumption()).minimumBillingConsumption(configuredMinimum)
						.averageCycleCount(cycle.getAveragecyclecount())
						.provisionalCycleCount(cycle.getProvisionalcyclecount())
						.billingRuleCode(billingRule == null ? null : billingRule.getCode())
						.configuredAverageMaximumCycles(
								billingRule == null ? null : billingRule.getAverageMaximumCycles())
						.configuredProvisionalMaximumCycles(
								billingRule == null ? null : billingRule.getProvisionalMaximumCycles())
						.build())
				.onePointFiveX(DJBMonthlyBillingStatement.OnePointFiveX.builder()
						.evaluated(cycle.getPreviousconsumption() != null && monthlyConsumption != null)
						.multiplier(multiplier).previousConsumption(cycle.getPreviousconsumption())
						.thresholdConsumption(threshold).actualConsumption(cycle.getActualconsumption())
						.monthlyConsumption(monthlyConsumption).billingDays(normalizationDays)
						.exceeded(onePointFiveExceeded).minimumZroConsumption(minimumZroConsumption)
						.zroRequired(zroRequired).reason(buildOnePointFiveReason(cycle, threshold, zroRequired))
						.build())
				.charges(DJBMonthlyBillingStatement.Charges.builder()
						.water(DJBMonthlyBillingStatement.WaterCharges.builder().consumption(water.getConsumption())
								.monthlyConsumption(water.getMonthlyConsumption()).billingMonths(water.getBillingMonths())
								.billingPeriodMonths(water.getBillingPeriodMonths())
								.unit("KL").tariffId(water.getTariffId()).category(water.getCategory())
								.volumetricCharge(water.getWaterVolumetricCharge())
								.serviceCharge(water.getServiceCharge()).totalWaterCharge(water.getTotalWaterCharge())
								.slabs(slabs).build())
						.sewerage(DJBMonthlyBillingStatement.SewerageCharges.builder()
								.regularCharge(sewerage.getRegularSewerageCharge())
								.additionalCharge(sewerage.getAdditionalSewerageCharge())
								.totalCharge(sewerage.getTotalSewerageCharge())
								.regularRuleCode(sewerage.getRegularRuleCode())
								.additionalRuleCode(sewerage.getAdditionalRuleCode())
								.explanation(sewerage.getExplanation()).build())
						.rebates(DJBMonthlyBillingStatement.RebateCharges.builder()
								.totalRebate(rebate == null ? BigDecimal.ZERO.setScale(MONEY_SCALE)
										: rebate.getTotalRebate())
								.lines(rebateLines)
								.explanation(
										rebate == null ? "No DJB monthly rebate applicable" : rebate.getExplanation())
								.build())
						.grossAmount(grossAmount).netAmount(netAmount).build())
				.adjustments(DJBMonthlyBillingStatement.Adjustments.builder()
						.paidCorrectionApplied(zero(appliedPaidAdjustment))
						.residualPaidCreditCreated(zero(residualPaidCredit))
						.carriedForwardCreditApplied(zero(carriedForwardCreditApplied))
						.carriedForwardCreditAllocationIds(
								carriedForwardCreditAllocationIds == null ? new ArrayList<String>()
										: carriedForwardCreditAllocationIds)
						.build())
				.correction(correction)
				.reconciliation(DJBMonthlyBillingStatement.Reconciliation.builder().calculatedAmount(netAmount)
						.status("PENDING_BILL").build())
				.demand(null).bill(null)
				.audit(DJBMonthlyBillingStatement.Audit.builder().calculationId(calculationId)
						.engineVersion(ENGINE_VERSION).calculatedAt(calculatedAt).calculatedBy(calculatedBy)
						.calculationStatus("CALCULATED")
						.billingRuleCode(billingRule == null ? null : billingRule.getCode())
						.tariffId(water.getTariffId()).sewerageRuleCodes(sewerageRuleCodes).rebateCodes(rebateCodes)
						.build())
				.build();
	}

	private String buildDecisionReason(WaterBillingCycle cycle, DJBMonthlyBillingRule billingRule, String defaultReason,
			BigDecimal configuredMinimum) {
		if (BillingBasis.CORRECTED_ACTUAL.equals(cycle.getBillingbasis())) {
			return "Current OK reading corrected prior estimated billing; corrected consumption is calculated from the previous OK reading to the current OK reading.";
		}
		if (BillingBasis.AVERAGE.equals(cycle.getBillingbasis())) {
			Integer count = cycle.getAveragecyclecount() == null ? 0 : cycle.getAveragecyclecount();
			Integer max = billingRule == null ? null : billingRule.getAverageMaximumCycles();
			if (max != null && count > max && configuredMinimum != null) {
				return "Average billing cycle limit reached; billable consumption is the higher of historical average and the configured minimum of "
						+ configuredMinimum + " KL.";
			}
			return "Reading quality code " + cycle.getReadingqualitycode()
					+ " requires average billing; billable consumption uses the applicable historical average.";
		}
		if (BillingBasis.PROVISIONAL.equals(cycle.getBillingbasis())) {
			Integer count = cycle.getProvisionalcyclecount() == null ? 0 : cycle.getProvisionalcyclecount();
			Integer max = billingRule == null ? null : billingRule.getProvisionalMaximumCycles();
			if (max != null && count > max && configuredMinimum != null) {
				return "Provisional cycle limit reached; billable consumption is the higher of historical average and the configured minimum of "
						+ configuredMinimum + " KL.";
			}
			return "This cycle is provisional; billable consumption uses the historical average under the DJB provisional billing rule.";
		}
		return defaultReason;
	}

	private DJBMonthlyBillingStatement.CorrectionSummary buildCorrectionSummary(WaterBillingCycle cycle) {
		boolean required = cycle.getCorrectionstatus() != null && cycle.getPreviousokreadingdate() != null
				&& (BillingBasis.CORRECTED_ACTUAL.equals(cycle.getBillingbasis())
						|| cycle.getCorrectionstatus().toString().contains("COMPLETED"));

		if (!required) {
			return DJBMonthlyBillingStatement.CorrectionSummary.builder().required(false)
					.status(cycle.getCorrectionstatus() == null ? null : cycle.getCorrectionstatus().toString())
					.build();
		}

		List<DJBMonthlyBillingStatement.CorrectionCycle> superseded = new ArrayList<DJBMonthlyBillingStatement.CorrectionCycle>();
		BigDecimal previouslyCalculatedAmount = BigDecimal.ZERO.setScale(MONEY_SCALE);
		List<WaterBillingCycle> cycles = billingCycleDao.findCyclesForCorrection(cycle.getTenantid(),
				cycle.getConnectionno(), cycle.getPreviousokreadingdate(), cycle.getBillingperiodto());
		if (cycles != null) {
			for (WaterBillingCycle previous : cycles) {
				BigDecimal amount = readCalculatedAmount(previous);
				DJBMonthlyBillingStatement.CorrectionCycle correctionCycle = DJBMonthlyBillingStatement.CorrectionCycle
						.builder().billingCycleId(previous.getId())
						.billingBasis(previous.getBillingbasis() == null ? null : previous.getBillingbasis().toString())
						.billingConsumption(previous.getBillingconsumption()).demandId(previous.getDemandid())
						.billId(previous.getBillid()).calculatedNetAmount(amount).build();
				if (amount != null)
					previouslyCalculatedAmount = previouslyCalculatedAmount.add(amount);
				superseded.add(correctionCycle);
			}
		}

		BigDecimal correctedConsumption = cycle.getCurrentreading() != null && cycle.getPreviousokreading() != null
				? cycle.getCurrentreading().subtract(cycle.getPreviousokreading())
				: cycle.getActualconsumption();

		return DJBMonthlyBillingStatement.CorrectionSummary.builder().required(true)
				.status(cycle.getCorrectionstatus().toString()).reasonCode("OK_AFTER_ESTIMATED_CYCLES")
				.reason("Current valid OK reading corrected prior average/provisional billing cycles.")
				.previousOkBillingCycleId(findPreviousOkCycleId(cycle)).currentBillingCycleId(cycle.getId())
				.previousOkReading(cycle.getPreviousokreading()).currentReading(cycle.getCurrentreading())
				.correctedConsumption(correctedConsumption).supersededCycles(superseded)
				.previouslyCalculatedAmount(previouslyCalculatedAmount).build();
	}

	private String findPreviousOkCycleId(WaterBillingCycle cycle) {
		WaterBillingCycle previous = billingCycleDao.findPreviousOkByConnectionBefore(cycle.getTenantid(),
				cycle.getConnectionno(), cycle.getBillingperiodto());
		return previous == null ? null : previous.getId();
	}

	private BigDecimal readCalculatedAmount(WaterBillingCycle cycle) {
		if (!StringUtils.hasText(cycle.getCalculationid()))
			return null;
		DJBMonthlyBillingCalculation previous = calculationDao.findById(cycle.getTenantid(), cycle.getCalculationid());
		if (previous == null || !StringUtils.hasText(previous.getSnapshotjson()))
			return null;
		try {
			DJBMonthlyBillingStatement statement = objectMapper.readValue(previous.getSnapshotjson(),
					DJBMonthlyBillingStatement.class);
			return statement.getCharges() == null ? null : statement.getCharges().getNetAmount();
		} catch (Exception ex) {
			return null;
		}
	}

	private BigDecimal zero(BigDecimal value) {
		return value == null ? BigDecimal.ZERO.setScale(MONEY_SCALE)
				: value.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
	}

	private String buildSlabExplanation(TariffSlabCharge slab, BigDecimal billingPeriodMonths) {
		BigDecimal periodMonths = billingPeriodMonths == null || billingPeriodMonths.signum() <= 0
				? BigDecimal.ONE : billingPeriodMonths.stripTrailingZeros();
		return slab.getUnits() + " KL (period units) x Rs." + slab.getRatePerKl()
				+ "/KL = Rs." + slab.getCharge() + " [30-day period factor: " + periodMonths.toPlainString() + "]";
	}

	private String buildOnePointFiveReason(WaterBillingCycle cycle, BigDecimal threshold, boolean zroRequired) {
		BigDecimal currentMonthly = monthlyConsumption(cycle);
		if (currentMonthly == null || cycle.getPreviousconsumption() == null) {
			return "1.5x comparison could not be evaluated because monthly-equivalent consumption or previous monthly consumption is unavailable.";
		}
		if (!Boolean.TRUE.equals(cycle.getOnepointfivexflag())) {
			return "Actual consumption did not trigger the DJB 1.5x rule.";
		}
		if (zroRequired) {
			return currentMonthly + " KL/month exceeds 1.5 x previous monthly consumption (" + threshold
					+ " KL/month) and requires ZRO verification.";
		}
		return monthlyConsumption(cycle)
				+ " KL/month exceeded the 1.5 x comparison, but the current cycle does not require ZRO blocking.";
	}

	private BigDecimal monthlyConsumption(WaterBillingCycle cycle) {
		Long normalizationFrom = DJBConsumptionPeriodUtil.resolveNormalizationStart(
				cycle.getPreviousokreadingdate(), cycle.getBillingperiodfrom());
		return DJBConsumptionPeriodUtil.toMonthlyConsumption(cycle.getActualconsumption(),
				normalizationFrom, cycle.getBillingperiodto());
	}

	private String normalizeTariffCategory(String categoryCode) {
		if (!StringUtils.hasText(categoryCode)) {
			return null;
		}
		String normalized = categoryCode.trim().toUpperCase(java.util.Locale.ROOT).replace("-", "_").replace(" ", "_");
		if ("CAT_I".equals(normalized) || "DOMESTIC".equals(normalized) || "RESIDENTIAL".equals(normalized)) {
			return "DOMESTIC";
		}
		if ("CAT_II".equals(normalized) || "COMMERCIAL".equals(normalized)
				|| "NON_DOMESTIC".equals(normalized) || "BUSINESS".equals(normalized)) {
			return "COMMERCIAL";
		}
		return categoryCode;
	}

	private String actor(RequestInfo requestInfo) {
		if (requestInfo != null && requestInfo.getUserInfo() != null
				&& StringUtils.hasText(requestInfo.getUserInfo().getUuid())) {
			return requestInfo.getUserInfo().getUuid();
		}
		return "SYSTEM";
	}
}
