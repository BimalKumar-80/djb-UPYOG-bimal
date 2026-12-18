package org.egov.wscalculation.djbmonthlybilling.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.djbmonthlybilling.model.WaterBillingCycle;
import org.egov.wscalculation.djbmonthlybilling.repository.WaterBillingCycleDao;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingStatement;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.BillingCycleHistory;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.ConnectionDetails;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.BillingRoundRegister;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.ConsumptionRegister;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.ConsumerRegister;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.DjbRegisterDetails;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.MeterRegister;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.ReadingRegister;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.TariffClassification;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.MeterReadingHistory;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.PropertyDetails;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.ReadingPoint;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingSystemContext.RegisterDetails;
import org.egov.wscalculation.repository.WSCalculationDao;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.model.MeterAccountBillingProfile;
import org.egov.wscalculation.meteraccount.service.MeterAccountService;
import org.egov.wscalculation.web.models.AuditDetails;
import org.egov.wscalculation.web.models.MeterReading;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;


/**
 * Builds read-only context for the DJB-style details response from current
 * UPYOG records. This service does not import or persist spreadsheet data.
 */
@Service
public class DJBMonthlyBillingSystemContextService {

    private static final Logger log = LoggerFactory.getLogger(DJBMonthlyBillingSystemContextService.class);
    private static final int BILLING_HISTORY_PAGE_SIZE = 100;
    private static final int MAX_BILLING_HISTORY_ROWS = 2000;

    private final WaterBillingCycleDao billingCycleDao;
    private final MeterAccountService meterAccountService;
    private final WSCalculationDao wsCalculationDao;

    public DJBMonthlyBillingSystemContextService(WaterBillingCycleDao billingCycleDao,
            MeterAccountService meterAccountService, WSCalculationDao wsCalculationDao) {
        this.billingCycleDao = billingCycleDao;
        this.meterAccountService = meterAccountService;
        this.wsCalculationDao = wsCalculationDao;
    }

	public DJBMonthlyBillingSystemContext build(RequestInfo requestInfo, String tenantId,
			String connectionNo, WaterBillingCycle cycle, DJBMonthlyBillingStatement statement) {
		List<String> warnings = new ArrayList<String>();
		MeterAccount meterAccount = null;
		List<MeterReading> readings = Collections.emptyList();
		List<WaterBillingCycle> cycles = new ArrayList<WaterBillingCycle>();
		boolean meterHistoryComplete = true;
		boolean cycleHistoryComplete = true;

		try {
			meterAccount = meterAccountService.getByTenantAndConnectionNo(tenantId, connectionNo, requestInfo);
			if (meterAccount == null) {
				warnings.add("METER_ACCOUNT_NOT_FOUND");
			}
		} catch (RuntimeException ex) {
			warnings.add("METER_ACCOUNT_UNAVAILABLE");
			log.warn("Unable to load independent Meter Account details for {}: {}", connectionNo, ex.getMessage());
		}

		try {
			List<MeterReading> loaded = wsCalculationDao.searchMeterReadingHistory(tenantId, connectionNo);
			readings = loaded == null ? Collections.<MeterReading>emptyList() : loaded;
		} catch (RuntimeException ex) {
			meterHistoryComplete = false;
			warnings.add("METER_READING_HISTORY_UNAVAILABLE");
			log.warn("Unable to load meter-reading history for {}: {}", connectionNo, ex.getMessage());
		}

		try {
			long before = Long.MAX_VALUE;
			while (cycles.size() < MAX_BILLING_HISTORY_ROWS) {
				int limit = Math.min(BILLING_HISTORY_PAGE_SIZE, MAX_BILLING_HISTORY_ROWS - cycles.size());
				List<WaterBillingCycle> page = billingCycleDao.findCyclesForConnection(tenantId, connectionNo, before,
						limit);
				if (page == null || page.isEmpty()) {
					break;
				}
				cycles.addAll(page);
				if (page.size() < limit) {
					break;
				}
				Long oldestPeriodTo = null;
				for (WaterBillingCycle item : page) {
					if (item != null && item.getBillingperiodto() != null
							&& (oldestPeriodTo == null || item.getBillingperiodto() < oldestPeriodTo)) {
						oldestPeriodTo = item.getBillingperiodto();
					}
				}
				if (oldestPeriodTo == null || oldestPeriodTo >= before) {
					cycleHistoryComplete = false;
					warnings.add("BILLING_CYCLE_HISTORY_PAGINATION_STOPPED");
					break;
				}
				before = oldestPeriodTo;
			}
			if (cycles.size() >= MAX_BILLING_HISTORY_ROWS) {
				cycleHistoryComplete = false;
				warnings.add("BILLING_CYCLE_HISTORY_LIMIT_REACHED");
			}
		} catch (RuntimeException ex) {
			cycleHistoryComplete = false;
			warnings.add("BILLING_CYCLE_HISTORY_UNAVAILABLE");
			log.warn("Unable to load billing-cycle history for {}: {}", connectionNo, ex.getMessage());
		}

		MeterReading selectedReading = findSelectedMeterReading(readings, cycle);
		MeterReading previousReading = findPreviousReadingRecord(readings, selectedReading);
		MeterReading lastOkReading = findPreviousOkReading(readings, cycle, selectedReading);
		WaterBillingCycle previousOkCycle = findPreviousOkCycle(cycles, cycle);
		// Reading-level details belong to the billing statement; avoid duplicating them in systemData.
		enrichStatementReading(statement, cycle, selectedReading, previousReading, lastOkReading, previousOkCycle);
		boolean includeConsumerContact = isEmployeeRequest(requestInfo);
		if (!includeConsumerContact) {
			warnings.add("CONSUMER_CONTACT_DETAILS_REDACTED_FOR_NON_EMPLOYEE");
		}
		ConnectionDetails connectionDetails = buildConnectionDetails(meterAccount, includeConsumerContact);
		PropertyDetails propertyDetails = null;
		RegisterDetails registerDetails = buildRegisterDetails(cycle, selectedReading, previousReading,
				lastOkReading, statement);
		List<MeterReadingHistory> meterHistory = new ArrayList<MeterReadingHistory>();
		for (MeterReading item : readings) {
			meterHistory.add(toMeterReadingHistory(item));
		}
		List<BillingCycleHistory> cycleHistory = new ArrayList<BillingCycleHistory>();
		for (WaterBillingCycle item : cycles) {
			cycleHistory.add(toBillingCycleHistory(item));
		}
		DjbRegisterDetails djbRegister = buildDjbRegister(connectionDetails, cycle,
				selectedReading, previousReading, lastOkReading, previousOkCycle, statement, includeConsumerContact);

		if (!meterHistoryComplete || !cycleHistoryComplete) {
			warnings.add("HISTORY_DATA_MAY_BE_INCOMPLETE");
		}
		return DJBMonthlyBillingSystemContext.builder().sourceSystem("UPYOG_EXISTING_RECORDS")
				.connection(connectionDetails).property(propertyDetails).registerDetails(registerDetails)
				.meterReadingHistory(meterHistory).billingCycleHistory(cycleHistory)
				.djbRegister(djbRegister).warnings(warnings)
				.meterReadingHistoryComplete(meterHistoryComplete)
				.billingCycleHistoryComplete(cycleHistoryComplete).build();
	}

	private ConnectionDetails buildConnectionDetails(MeterAccount account, boolean includeConsumerContact) {
		if (account == null) {
			return null;
		}
		MeterAccountBillingProfile profile = account.getBillingProfile();
		AuditDetails audit = account.getAuditDetails();
		String contactName = includeConsumerContact ? account.getConsumerName() : null;
		String contactAddress = includeConsumerContact ? account.getConsumerAddress() : null;
		String contactPhone = includeConsumerContact ? account.getMobileNumber() : null;
		String contactEmail = includeConsumerContact ? account.getConsumerEmail() : null;
		return ConnectionDetails.builder().id(account.getId()).tenantId(account.getTenantId())
				.connectionNo(account.getConnectionNo()).legacyAccountId(account.getOldConnectionNo())
				.djbAccountId(account.getConnectionNo())
				.connectionStatus(account.getAccountStatus()).connectionCategory(account.getCategoryCode())
				.waterSource(profile != null && Boolean.TRUE.equals(profile.getAdditionalWaterSource()) ? "BOREWELL" : null)
				.meterId(account.getMeterNumber()).meterNumber(account.getMeterNumber()).meterModel(account.getMeterModel())
				.meterInstallationDate(account.getMeterInstallationDate())
				.connectionExecutionDate(account.getAccountActivationDate())
				.dateEffectiveFrom(account.getAccountActivationDate())
				.zoneLocation(account.getZoneLocation()).locality(account.getZoneLocation())
				.meterReaderKey(account.getMeterReaderKey())
				.consumerName(contactName).phone(contactPhone).email(contactEmail).consumerAddress(contactAddress)
				.createdTime(audit == null ? null : audit.getCreatedTime())
				.lastModifiedTime(audit == null ? null : audit.getLastModifiedTime()).build();
	}

	/**
	 * Exposes the immediate previous meter reading in the reading block and, only
	 * when a non-OK/LOC reading makes it relevant, the latest earlier OK reading.
	 * This enriches the response object only; it does not change saved billing data.
	 */
	private void enrichStatementReading(DJBMonthlyBillingStatement statement, WaterBillingCycle cycle,
			MeterReading selectedReading, MeterReading previousReadingRecord, MeterReading lastOkReading,
			WaterBillingCycle previousOkCycle) {
		if (statement == null || statement.getReading() == null || cycle == null) {
			return;
		}

		DJBMonthlyBillingStatement.Reading reading = statement.getReading();
		if (selectedReading != null) {
			BigDecimal immediatePreviousValue = decimal(selectedReading.getLastReading());
			Long immediatePreviousDate = validTimestamp(selectedReading.getLastReadingDate());
			if (immediatePreviousValue != null) {
				reading.setPreviousReading(immediatePreviousValue);
			}
			if (immediatePreviousDate != null) {
				reading.setPreviousReadingDate(immediatePreviousDate);
			}
			BigDecimal currentValue = decimal(selectedReading.getCurrentReading());
			Long currentDate = validTimestamp(selectedReading.getCurrentReadingDate());
			if (currentValue != null) {
				reading.setCurrentReading(currentValue);
			}
			if (currentDate != null) {
				reading.setCurrentReadingDate(currentDate);
			}
		}

		String currentRqc = firstNonBlank(cycle.getReadingqualitycode(),
				selectedReading == null ? null : selectedReading.getReadingQualityCode());
		String previousRqc = previousReadingRecord == null ? null : previousReadingRecord.getReadingQualityCode();
		boolean currentIsNonOk = StringUtils.hasText(currentRqc) && !"OK".equalsIgnoreCase(currentRqc);
		boolean previousIsNonOk = StringUtils.hasText(previousRqc) && !"OK".equalsIgnoreCase(previousRqc);

		boolean previousIsKnownOk = previousReadingRecord != null && "OK".equalsIgnoreCase(previousRqc);
		// A non-OK current reading (for example MLOC/PLOC) still needs its OK baseline,
		// even when the immediately previous reading is already OK. Do not suppress it
		// merely because that baseline is also represented by previousReading.
		if (!currentIsNonOk && !previousIsNonOk) {
			reading.setPreviousOkReading(null);
			return;
		}

		// Prefer the immediate previous record when it is explicitly marked OK. This avoids
		// depending on history ordering/cutoff rules for the MLOC/PLOC reading whose immediate predecessor is OK.
		BigDecimal okValue = previousIsKnownOk ? decimal(previousReadingRecord.getCurrentReading()) : null;
		Long okDate = previousIsKnownOk ? validTimestamp(previousReadingRecord.getCurrentReadingDate()) : null;
		if (okValue == null && lastOkReading != null) {
			okValue = decimal(lastOkReading.getCurrentReading());
		}
		if (okDate == null && lastOkReading != null) {
			okDate = validTimestamp(lastOkReading.getCurrentReadingDate());
		}
		if (okValue == null && previousOkCycle != null) {
			okValue = previousOkCycle.getCurrentreading();
		}
		if (okDate == null && previousOkCycle != null) {
			okDate = validTimestamp(previousOkCycle.getCurrentreadingdate());
			if (okDate == null) {
				okDate = validTimestamp(previousOkCycle.getBillingperiodto());
			}
		}
		if (okValue == null) {
			okValue = cycle.getPreviousokreading();
		}
		if (okDate == null) {
			okDate = validTimestamp(cycle.getPreviousokreadingdate());
		}

		if (okValue == null && okDate == null) {
			reading.setPreviousOkReading(null);
		} else {
			reading.setPreviousOkReading(DJBMonthlyBillingStatement.PreviousOkReading.builder()
					.reading(okValue).readingDate(okDate).readingQualityCode("OK").build());
		}
	}

	private RegisterDetails buildRegisterDetails(WaterBillingCycle cycle, MeterReading selectedReading,
			MeterReading previousReadingRecord, MeterReading lastOkReading, DJBMonthlyBillingStatement statement) {
		BigDecimal previousReading = selectedReading == null ? null : decimal(selectedReading.getLastReading());
		Long previousReadingDate = selectedReading == null ? null : validTimestamp(selectedReading.getLastReadingDate());
		BigDecimal currentReading = selectedReading == null ? null : decimal(selectedReading.getCurrentReading());
		if (currentReading == null) {
			currentReading = cycle.getCurrentreading();
		}
		Long currentReadingDate = selectedReading == null ? null : validTimestamp(selectedReading.getCurrentReadingDate());
		if (currentReadingDate == null) {
			currentReadingDate = validTimestamp(cycle.getCurrentreadingdate());
		}
		return RegisterDetails.builder().billingPeriodFrom(cycle.getBillingperiodfrom())
				.billingPeriodTo(cycle.getBillingperiodto()).readingQualityCode(cycle.getReadingqualitycode())
				.billingBasis(cycle.getBillingbasis() == null ? null : cycle.getBillingbasis().toString())
				.billingCycleStatus(cycle.getStatus() == null ? null : cycle.getStatus().toString())
				.previousConsumption(cycle.getPreviousconsumption()).averageConsumption(cycle.getAverageconsumption())
				.billingConsumption(cycle.getBillingconsumption()).previousRegisterReading(previousReading)
				.previousRegisterReadingDate(previousReadingDate)
				.previousRegisterReadingQualityCode(previousReadingRecord == null ? null
						: previousReadingRecord.getReadingQualityCode())
				.previousRegisterMeterStatus(previousReadingRecord == null || previousReadingRecord.getMeterStatus() == null
						? null : previousReadingRecord.getMeterStatus().toString())
				.currentRegisterReading(currentReading).currentRegisterReadingDate(currentReadingDate)
				.currentRegisterReadingQualityCode(cycle.getReadingqualitycode())
				.currentRegisterMeterStatus(selectedReading == null || selectedReading.getMeterStatus() == null ? null
						: selectedReading.getMeterStatus().toString())
				.lastKnownOkReading(toReadingPoint(lastOkReading, "LATEST_OK_READING"))
				.currentBillGeneratedDate(statement.getBill() == null ? null : statement.getBill().getGeneratedAt())
				.build();
	}

	private DjbRegisterDetails buildDjbRegister(ConnectionDetails connection,
			WaterBillingCycle cycle, MeterReading selectedReading, MeterReading previousReadingRecord,
			MeterReading lastOkReading, WaterBillingCycle previousOkCycle,
			DJBMonthlyBillingStatement statement, boolean includeConsumerContact) {
		String accountId = connection == null ? null : connection.getDjbAccountId();
		String consumerName = connection == null ? null : connection.getConsumerName();
		String consumerAddress = connection == null ? null : connection.getConsumerAddress();
		String phone = connection == null ? null : connection.getPhone();
		String zoneLocation = connection == null ? null : connection.getZoneLocation();
		String meterReaderKey = connection == null ? null : connection.getMeterReaderKey();
		String serviceAccountStatusFlag = connection == null ? null : connection.getSaStatusFlag();
		String meterNumber = connection == null ? null : connection.getMeterNumber();
		String meterModel = connection == null ? null : connection.getMeterModel();
		if (!includeConsumerContact) {
			consumerName = null;
			consumerAddress = null;
			phone = null;
		}

		BigDecimal previousValue = selectedReading == null ? cycle.getPreviousokreading()
				: decimal(selectedReading.getLastReading());
		Long previousDate = selectedReading == null ? validTimestamp(cycle.getPreviousokreadingdate())
				: validTimestamp(selectedReading.getLastReadingDate());
		BigDecimal actualValue = selectedReading == null ? cycle.getCurrentreading()
				: decimal(selectedReading.getCurrentReading());
		Long actualDate = selectedReading == null ? validTimestamp(cycle.getCurrentreadingdate())
				: validTimestamp(selectedReading.getCurrentReadingDate());
		String previousReadingStatus = previousReadingRecord == null ? null
				: previousReadingRecord.getReadingQualityCode();
		String previousMeterStatus = previousReadingRecord == null || previousReadingRecord.getMeterStatus() == null
				? null : previousReadingRecord.getMeterStatus().toString();
		String actualReadingStatus = firstNonBlank(cycle.getReadingqualitycode(),
				selectedReading == null ? null : selectedReading.getReadingQualityCode());
		String actualMeterStatus = selectedReading == null || selectedReading.getMeterStatus() == null
				? null : selectedReading.getMeterStatus().toString();

		String propertyUsage = statement != null && statement.getConsumer() != null
				? statement.getConsumer().getPropertyUsage() : null;
		String tariffCategory = statement != null && statement.getConsumer() != null
				? statement.getConsumer().getTariffCategory() : null;
		String tariffSource = StringUtils.hasText(tariffCategory) ? "billingStatement.consumer.tariffCategory" : null;
		if (!StringUtils.hasText(tariffCategory) && statement != null && statement.getCharges() != null
				&& statement.getCharges().getWater() != null) {
			tariffCategory = statement.getCharges().getWater().getCategory();
			tariffSource = StringUtils.hasText(tariffCategory) ? "billingStatement.charges.water.category" : null;
		}
		if (!StringUtils.hasText(tariffCategory) && connection != null) {
			tariffCategory = connection.getConnectionCategory();
			tariffSource = StringUtils.hasText(tariffCategory) ? "systemData.connection.connectionCategory" : null;
		}
		TariffClassification classification = resolveDjbTariffClassification(propertyUsage, tariffCategory, tariffSource);
		MeterRegister djbMeter = StringUtils.hasText(meterNumber) || StringUtils.hasText(meterModel)
				? MeterRegister.builder().meterNumber(meterNumber).meterModel(meterModel).build() : null;

		return DjbRegisterDetails.builder()
				.consumer(ConsumerRegister.builder().accountId(accountId).name(consumerName).address(consumerAddress)
						.phone(phone).zoneLocation(zoneLocation).meterReaderKey(meterReaderKey)
						.serviceAccountStatusFlag(serviceAccountStatusFlag).build())
				.classification(classification)
				.meter(djbMeter)
				.previousReading(ReadingRegister.builder().readingDate(previousDate).readingKl(previousValue)
						.readingQualityCode(previousReadingStatus).meterStatus(previousMeterStatus).readType(null).build())
				.actualReading(ReadingRegister.builder().readingDate(actualDate).readingKl(actualValue)
						.readingQualityCode(actualReadingStatus).meterStatus(actualMeterStatus).readType(null).build())
				.previousOkReading(buildPreviousOkReading(lastOkReading, previousOkCycle))
				.consumption(ConsumptionRegister.builder()
						.previousConsumption(cycle.getPreviousconsumption())
						.legacyPreviousConsumption(null)
						.averageReading(cycle.getAverageconsumption())
						.billingConsumption(cycle.getBillingconsumption()).build())
				.billingRound(BillingRoundRegister.builder()
						.billingRoundId(connection == null ? null : connection.getBillingRoundId())
						.previousBillGeneratedAt(null)
						.currentBillGeneratedAt(statement == null || statement.getBill() == null
								? null : statement.getBill().getGeneratedAt())
						.readerRemarkCode(connection == null ? null : connection.getCurrentReaderRemarkCode())
						.regularReading(actualValue)
						.newAverageReading(parseDecimal(connection == null ? null : connection.getCurrentNewAverageReading()))
						.build())
				.build();
	}

	private TariffClassification resolveDjbTariffClassification(String propertyUsage, String tariffCategory,
			String mappingSource) {
		String categoryCode = djbCategoryCode(tariffCategory);
		String categoryName = "I".equals(categoryCode) ? "Domestic"
				: ("II".equals(categoryCode) ? "Non-Domestic" : null);
		String canonicalPropertyUsage = categoryName;
		return TariffClassification.builder().propertyUsageType(canonicalPropertyUsage)
				.sourcePropertyUsageType(propertyUsage)
				.upyogTariffCategory(tariffCategory).djbCategoryCode(categoryCode).djbCategoryName(categoryName)
				.mappingStatus(categoryCode == null ? "UNMAPPED" : "MAPPED")
				.mappingSource(categoryCode == null ? null : mappingSource)
				.ruleReference("DJB Compilation of Charges, Fee and Tariff, Table 1: Revised Water Tariff")
				.build();
	}

	/** Maps legacy/system aliases to DJB's two business groups: Domestic and Non-Domestic. */
	private String djbCategoryCode(String category) {
		if (!StringUtils.hasText(category)) {
			return null;
		}
		String normalized = category.trim().toUpperCase(java.util.Locale.ROOT).replaceAll("[^A-Z0-9]", "");
		if ("DOMESTIC".equals(normalized) || "I".equals(normalized) || "CATEGORYI".equals(normalized) || "CATI".equals(normalized)
				|| "DOMESTICCONSUMER".equals(normalized)) {
			return "I";
		}
		// COMMERCIAL is retained as a legacy UPYOG/MDMS alias for the DJB Non-Domestic group.
		if ("COMMERCIAL".equals(normalized) || "NONDOMESTIC".equals(normalized)
				|| "NONDOMESTICCONSUMER".equals(normalized) || "BUSINESS".equals(normalized)
				|| "II".equals(normalized) || "CATEGORYII".equals(normalized) || "CATII".equals(normalized)) {
			return "II";
		}
		return null;
	}

	private MeterReading findSelectedMeterReading(List<MeterReading> readings, WaterBillingCycle cycle) {
		if (readings == null || cycle == null) {
			return null;
		}
		if (StringUtils.hasText(cycle.getMeterreadingid())) {
			for (MeterReading reading : readings) {
				if (cycle.getMeterreadingid().equals(reading.getId())) {
					return reading;
				}
			}
		}
		for (MeterReading reading : readings) {
			if (StringUtils.hasText(cycle.getId()) && cycle.getId().equals(reading.getBillingCycleId())) {
				return reading;
			}
		}
		return null;
	}

	private MeterReading findPreviousReadingRecord(List<MeterReading> readings, MeterReading selected) {
		if (readings == null || selected == null || validTimestamp(selected.getLastReadingDate()) == null) {
			return null;
		}
		Long previousReadingDate = validTimestamp(selected.getLastReadingDate());
		for (MeterReading reading : readings) {
			if (reading == null || validTimestamp(reading.getCurrentReadingDate()) == null
					|| !previousReadingDate.equals(validTimestamp(reading.getCurrentReadingDate()))
					|| reading.getCurrentReading() == null || selected.getLastReading() == null) {
				continue;
			}
			if (BigDecimal.valueOf(reading.getCurrentReading()).compareTo(BigDecimal.valueOf(selected.getLastReading())) == 0) {
				return reading;
			}
		}
		return null;
	}

	private MeterReading findPreviousOkReading(List<MeterReading> readings, WaterBillingCycle cycle,
			MeterReading selectedReading) {
		if (readings == null || cycle == null) {
			return null;
		}
		Long cutoff = selectedReading == null ? null : validTimestamp(selectedReading.getCurrentReadingDate());
		if (cutoff == null) cutoff = validTimestamp(cycle.getCurrentreadingdate());
		if (cutoff == null) cutoff = validTimestamp(cycle.getBillingperiodto());
		if (cutoff == null) return null;

		MeterReading latest = null;
		Long latestDate = null;
		Long latestCreatedTime = null;
		for (MeterReading reading : readings) {
			if (reading == null || reading.getCurrentReading() == null
					|| !"OK".equalsIgnoreCase(reading.getReadingQualityCode())) {
				continue;
			}
			Long readingDate = validTimestamp(reading.getCurrentReadingDate());
			if (readingDate == null || readingDate >= cutoff) {
				continue; // Strictly before this cycle: never treat the selected OK reading as its own previous-OK reading.
			}
			if (selectedReading != null && StringUtils.hasText(selectedReading.getId())
					&& selectedReading.getId().equals(reading.getId())) {
				continue;
			}
			Long createdTime = reading.getAuditDetails() == null ? null
					: reading.getAuditDetails().getCreatedTime();
			if (latest == null || readingDate > latestDate
					|| (readingDate.equals(latestDate) && compareNullableLong(createdTime, latestCreatedTime) > 0)) {
				latest = reading;
				latestDate = readingDate;
				latestCreatedTime = createdTime;
			}
		}
		return latest;
	}

	private int compareNullableLong(Long left, Long right) {
		if (left == null) return right == null ? 0 : -1;
		if (right == null) return 1;
		return left.compareTo(right);
	}

	private WaterBillingCycle findPreviousOkCycle(List<WaterBillingCycle> cycles, WaterBillingCycle currentCycle) {
		if (cycles == null || currentCycle == null) return null;
		Long cutoff = validTimestamp(currentCycle.getBillingperiodfrom());
		if (cutoff == null) cutoff = validTimestamp(currentCycle.getCurrentreadingdate());
		if (cutoff == null) cutoff = validTimestamp(currentCycle.getBillingperiodto());
		if (cutoff == null) return null;

		WaterBillingCycle latest = null;
		Long latestDate = null;
		for (WaterBillingCycle candidate : cycles) {
			if (candidate == null || !"OK".equalsIgnoreCase(candidate.getReadingqualitycode())
					|| candidate.getCurrentreading() == null) {
				continue;
			}
			if (StringUtils.hasText(currentCycle.getId()) && currentCycle.getId().equals(candidate.getId())) {
				continue;
			}
			Long readingDate = validTimestamp(candidate.getCurrentreadingdate());
			if (readingDate == null) readingDate = validTimestamp(candidate.getBillingperiodto());
			if (readingDate == null || readingDate > cutoff) continue;
			if (readingDate.equals(cutoff) && candidate.getBillingperiodto() != null
					&& currentCycle.getBillingperiodfrom() != null
					&& candidate.getBillingperiodto() > currentCycle.getBillingperiodfrom()) {
				continue;
			}
			if (latest == null || readingDate > latestDate) {
				latest = candidate;
				latestDate = readingDate;
			}
		}
		return latest;
	}

	private ReadingRegister buildPreviousOkReading(MeterReading lastOkReading, WaterBillingCycle previousOkCycle) {
		if (lastOkReading != null) {
			return ReadingRegister.builder()
					.readingDate(validTimestamp(lastOkReading.getCurrentReadingDate()))
					.readingKl(decimal(lastOkReading.getCurrentReading()))
					.readingQualityCode(lastOkReading.getReadingQualityCode())
					.meterStatus(lastOkReading.getMeterStatus() == null ? null : lastOkReading.getMeterStatus().toString())
					.build();
		}
		if (previousOkCycle != null) {
			Long date = validTimestamp(previousOkCycle.getCurrentreadingdate());
			if (date == null) date = validTimestamp(previousOkCycle.getBillingperiodto());
			return ReadingRegister.builder().readingDate(date).readingKl(previousOkCycle.getCurrentreading())
					.readingQualityCode(previousOkCycle.getReadingqualitycode()).build();
		}
		return null;
	}

	private ReadingPoint toReadingPoint(MeterReading reading, String source) {
		if (reading == null) {
			return null;
		}
		return ReadingPoint.builder().reading(decimal(reading.getCurrentReading()))
				.readingDate(validTimestamp(reading.getCurrentReadingDate())).readingQualityCode(reading.getReadingQualityCode())
				.meterStatus(reading.getMeterStatus() == null ? null : reading.getMeterStatus().toString()).source(source).build();
	}

	private MeterReadingHistory toMeterReadingHistory(MeterReading reading) {
		AuditDetails audit = reading.getAuditDetails();
		return MeterReadingHistory.builder().id(reading.getId()).billingPeriod(reading.getBillingPeriod())
				.meterStatus(reading.getMeterStatus() == null ? null : reading.getMeterStatus().toString())
				.readingQualityCode(reading.getReadingQualityCode()).lastReading(decimal(reading.getLastReading()))
				.lastReadingDate(validTimestamp(reading.getLastReadingDate())).currentReading(decimal(reading.getCurrentReading()))
				.currentReadingDate(validTimestamp(reading.getCurrentReadingDate())).consumption(decimal(reading.getConsumption()))
				.billingCycleId(reading.getBillingCycleId()).billingCycleStatus(reading.getStatus())
				.createdTime(audit == null ? null : audit.getCreatedTime())
				.lastModifiedTime(audit == null ? null : audit.getLastModifiedTime()).build();
	}

	private BillingCycleHistory toBillingCycleHistory(WaterBillingCycle cycle) {
		return BillingCycleHistory.builder().id(cycle.getId()).billingPeriodFrom(cycle.getBillingperiodfrom())
				.billingPeriodTo(cycle.getBillingperiodto()).meterReadingId(cycle.getMeterreadingid())
				.readingQualityCode(cycle.getReadingqualitycode())
				.billingBasis(cycle.getBillingbasis() == null ? null : cycle.getBillingbasis().toString())
				.previousOkReading(cycle.getPreviousokreading()).previousOkReadingDate(cycle.getPreviousokreadingdate())
				.currentReading(cycle.getCurrentreading()).currentReadingDate(cycle.getCurrentreadingdate())
				.actualConsumption(cycle.getActualconsumption()).averageConsumption(cycle.getAverageconsumption())
				.billingConsumption(cycle.getBillingconsumption()).previousConsumption(cycle.getPreviousconsumption())
				.deviationFactor(cycle.getDeviationfactor()).onePointFiveXFlag(cycle.getOnepointfivexflag())
				.averageCycleCount(cycle.getAveragecyclecount()).provisionalCycleCount(cycle.getProvisionalcyclecount())
				.zroStatus(cycle.getZrostatus() == null ? null : cycle.getZrostatus().toString())
				.zroRemarks(cycle.getZroremarks())
				.correctionStatus(cycle.getCorrectionstatus() == null ? null : cycle.getCorrectionstatus().toString())
				.status(cycle.getStatus() == null ? null : cycle.getStatus().toString())
				.calculationId(cycle.getCalculationid()).demandId(cycle.getDemandid()).billId(cycle.getBillid())
				.createdTime(cycle.getCreatedtime()).lastModifiedTime(cycle.getLastmodifiedtime()).build();
	}

	private boolean isEmployeeRequest(RequestInfo requestInfo) {
		return requestInfo != null && requestInfo.getUserInfo() != null
				&& "EMPLOYEE".equalsIgnoreCase(requestInfo.getUserInfo().getType());
	}

	private Long validTimestamp(Long value) {
		return value == null || value.longValue() <= 0L ? null : value;
	}

	private BigDecimal parseDecimal(String value) {
		if (!StringUtils.hasText(value)) {
			return null;
		}
		try {
			return new BigDecimal(value.trim());
		} catch (NumberFormatException ex) {
			return null;
		}
	}

	private BigDecimal decimal(Double value) {
		return value == null ? null : BigDecimal.valueOf(value);
	}

	/**
	 * Returns the first non-null, non-blank value. Values are trimmed so that
	 * whitespace-only or padded RQC values do not leak into the billing context.
	 */
	private String firstNonBlank(String... values) {
		if (values == null) {
			return null;
		}
		for (String value : values) {
			if (StringUtils.hasText(value)) {
				return value.trim();
			}
		}
		return null;
	}

}
