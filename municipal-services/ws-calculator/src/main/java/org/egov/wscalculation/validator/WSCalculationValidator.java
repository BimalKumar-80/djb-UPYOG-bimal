package org.egov.wscalculation.validator;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.egov.wscalculation.constants.WSCalculationConstant;
import org.egov.wscalculation.repository.WSCalculationDao;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.service.MeterAccountService;
import org.egov.wscalculation.service.MasterDataService;
import org.egov.wscalculation.util.CalculatorUtil;
import org.egov.wscalculation.web.models.MeterReading;
import org.egov.wscalculation.web.models.MeterReadingSearchCriteria;
import org.egov.wscalculation.web.models.WaterConnection;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;
import org.springframework.util.StringUtils;

import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
public class WSCalculationValidator {

	@Autowired
	private WSCalculationDao wSCalculationDao;
	
	@Autowired
	private CalculatorUtil calculationUtil;
	
	@Autowired
	private MasterDataService masterDataService;

	@Autowired
	private MeterAccountService meterAccountService;

	private static final String DJB_TENANT_ID = "dl.djb";

	/**
	 * 
	 * @param meterConnectionRequest
	 *            meterReadingConnectionRequest is request for create or update
	 *            meter reading connection
	 * @param isUpdate
	 *            True for create
	 */
	public void validateMeterReading(RequestInfo requestInfo,MeterReading meterReading, boolean isUpdate) {
		Map<String, String> errorMap = new HashMap<>();

		// Future Billing Period Check
		validateBillingPeriod(meterReading.getBillingPeriod());
  
		if (isDjbTenant(meterReading.getTenantId())) {
			String accountError = getDjbMeterAccountValidationError(requestInfo, meterReading);
			if (accountError != null) {
				errorMap.put("INVALID_METER_ACCOUNT", accountError);
			}
		} else {
			List<WaterConnection> waterConnectionList = calculationUtil.getWaterConnection(requestInfo,
					meterReading.getConnectionNo(), meterReading.getTenantId());
			WaterConnection connection = null;
			if (waterConnectionList != null && !waterConnectionList.isEmpty()) {
				connection = waterConnectionList.get(waterConnectionList.size() - 1);
			}

			if (!Boolean.FALSE.equals(meterReading.getGenerateDemand()) && connection == null) {
				errorMap.put("INVALID_METER_READING_CONNECTION_NUMBER", "Invalid water connection number");
			}
			if (connection != null
					&& !WSCalculationConstant.meteredConnectionType.equalsIgnoreCase(connection.getConnectionType())) {
				errorMap.put("INVALID_WATER_CONNECTION_TYPE",
						"Meter reading can not be create for : " + connection.getConnectionType() + " connection");
			}
		}
		Set<String> connectionNos = new HashSet<>();
		connectionNos.add(meterReading.getConnectionNo());
		MeterReadingSearchCriteria criteria = MeterReadingSearchCriteria.builder().
				connectionNos(connectionNos).tenantId(meterReading.getTenantId()).build();
		List<MeterReading> previousMeterReading = wSCalculationDao.searchCurrentMeterReadings(criteria);
		if (meterReading.getCurrentReading() != null && !CollectionUtils.isEmpty(previousMeterReading)) {
			Double currentMeterReading = previousMeterReading.get(0).getCurrentReading();
			if (currentMeterReading != null && meterReading.getCurrentReading() < currentMeterReading) {
				errorMap.put("INVALID_METER_READING_CONNECTION_NUMBER",
						"Current meter reading has to be greater than the past last readings in the meter reading!");
			}
		}

		if (meterReading.getCurrentReading() != null && meterReading.getLastReading() != null
				&& meterReading.getCurrentReading() < meterReading.getLastReading()) {
			errorMap.put("INVALID_METER_READING_LAST_READING",
					"Current Meter Reading cannot be less than last meter reading");
		}

		if (StringUtils.isEmpty(meterReading.getMeterStatus())) {
			errorMap.put("INVALID_METER_READING_STATUS", "Meter status can not be null");
		}

		if (isUpdate && requiresCurrentReading(meterReading) && (meterReading.getCurrentReading() == null)
				&& !allowsDjbAverageReadingWithoutCurrentValue(meterReading)) {
			errorMap.put("INVALID_CURRENT_METER_READING",
					"Current Meter Reading cannot be update without current meter reading");
		}

		if (isUpdate && !StringUtils.isEmpty(meterReading.getId())) {
			int n = wSCalculationDao.isMeterReadingConnectionExist(Arrays.asList(meterReading.getId()));
			if (n > 0) {
				errorMap.put("INVALID_METER_READING_CONNECTION", "Meter reading Id already present");
			}
		}
		if (StringUtils.isEmpty(meterReading.getBillingPeriod())) {
			errorMap.put("INVALID_BILLING_PERIOD", "Meter Reading cannot be updated without billing period");
		}

		int billingPeriodNumber = wSCalculationDao.isBillingPeriodExists(meterReading.getConnectionNo(),
				meterReading.getBillingPeriod());
		if (billingPeriodNumber > 0)
			errorMap.put("INVALID_METER_READING_BILLING_PERIOD", "Billing Period Already Exists");

		if (!errorMap.isEmpty()) {
			throw new CustomException(errorMap);
		}
	}
	
	
	public Boolean validateMeterReadingBulk(RequestInfo requestInfo,MeterReading meterReading, boolean isUpdate) {
		Map<String, String> errorMap = new HashMap<>();

		// Future Billing Period Check
		validateBillingPeriod(meterReading.getBillingPeriod());
		String errorMessage="";
		if (isDjbTenant(meterReading.getTenantId())) {
			String accountError = getDjbMeterAccountValidationError(requestInfo, meterReading);
			if (accountError != null) {
				errorMessage = appendError(errorMessage, accountError);
				errorMap.put("INVALID_METER_ACCOUNT", accountError);
			}
		} else {
			List<WaterConnection> waterConnectionList = calculationUtil.getWaterConnection(requestInfo,
					meterReading.getConnectionNo(), meterReading.getTenantId());
			WaterConnection connection = null;
			if (waterConnectionList != null && !waterConnectionList.isEmpty()) {
				connection = waterConnectionList.get(waterConnectionList.size() - 1);
			}

			if (!Boolean.FALSE.equals(meterReading.getGenerateDemand()) && connection == null) {
				errorMessage = appendError(errorMessage, "Invalid water connection number");
				errorMap.put("INVALID_METER_READING_CONNECTION_NUMBER", "Invalid water connection number");
			}
			if (connection != null
					&& !WSCalculationConstant.meteredConnectionType.equalsIgnoreCase(connection.getConnectionType())) {
				errorMessage = appendError(errorMessage, "Meter reading can not be create for : "
						+ connection.getConnectionType() + " connection");
				errorMap.put("INVALID_WATER_CONNECTION_TYPE",
						"Meter reading can not be create for : " + connection.getConnectionType() + " connection");
			}
		}
		Set<String> connectionNos = new HashSet<>();
		connectionNos.add(meterReading.getConnectionNo());
		MeterReadingSearchCriteria criteria = MeterReadingSearchCriteria.builder().
				connectionNos(connectionNos).tenantId(meterReading.getTenantId()).build();
		List<MeterReading> previousMeterReading = wSCalculationDao.searchCurrentMeterReadings(criteria);
		if (meterReading.getCurrentReading() != null && !CollectionUtils.isEmpty(previousMeterReading)) {
			Double currentMeterReading = previousMeterReading.get(0).getCurrentReading();
			if (currentMeterReading != null && meterReading.getCurrentReading() < currentMeterReading) {
				
				errorMessage=errorMessage.equalsIgnoreCase("")?errorMessage.concat("Current meter reading has to be greater than the past last readings in the meter reading!"):errorMessage.concat(", Current meter reading has to be greater than the past last readings in the meter reading!");

				errorMap.put("INVALID_METER_READING_CONNECTION_NUMBER",
						"Current meter reading has to be greater than the past last readings in the meter reading!");
			}
		}

		if (meterReading.getCurrentReading() != null && meterReading.getLastReading() != null
				&& meterReading.getCurrentReading() < meterReading.getLastReading()) {
			errorMessage=errorMessage.equalsIgnoreCase("")?errorMessage.concat("Current Meter Reading cannot be less than last meter reading"):
				errorMessage.concat(", Current Meter Reading cannot be less than last meter reading");

			errorMap.put("INVALID_METER_READING_LAST_READING",
					"Current Meter Reading cannot be less than last meter reading");
		}

		if (StringUtils.isEmpty(meterReading.getMeterStatus())) {
			errorMessage=errorMessage.equalsIgnoreCase("")?errorMessage.concat("Meter status can not be null"):
				errorMessage.concat(", Meter status can not be null");
			errorMap.put("INVALID_METER_READING_STATUS", "Meter status can not be null");
		}

		if (isUpdate && requiresCurrentReading(meterReading) && (meterReading.getCurrentReading() == null)
				&& !allowsDjbAverageReadingWithoutCurrentValue(meterReading)) {
			errorMessage=errorMessage.equalsIgnoreCase("")?errorMessage.concat("Current Meter Reading cannot be update without current meter reading"):
				errorMessage.concat(", Current Meter Reading cannot be update without current meter reading");
			errorMap.put("INVALID_CURRENT_METER_READING",
					"Current Meter Reading cannot be update without current meter reading");
		}

		if (isUpdate && !StringUtils.isEmpty(meterReading.getId())) {
			int n = wSCalculationDao.isMeterReadingConnectionExist(Arrays.asList(meterReading.getId()));
			if (n > 0) {
				errorMessage=errorMessage.equalsIgnoreCase("")?errorMessage.concat("Meter reading Id already present"):
					errorMessage.concat(", Meter reading Id already present");
				errorMap.put("INVALID_METER_READING_CONNECTION", "Meter reading Id already present");
			}
		}
		if (StringUtils.isEmpty(meterReading.getBillingPeriod())) {
			errorMessage=errorMessage.equalsIgnoreCase("")?errorMessage.concat("Meter Reading cannot be updated without billing period"):
				errorMessage.concat(", Meter Reading cannot be updated without billing period");
			errorMap.put("INVALID_BILLING_PERIOD", "Meter Reading cannot be updated without billing period");
		}

		int billingPeriodNumber = wSCalculationDao.isBillingPeriodExists(meterReading.getConnectionNo(),
				meterReading.getBillingPeriod());
		if (billingPeriodNumber > 0)
		{
			errorMessage=errorMessage.equalsIgnoreCase("")?errorMessage.concat("Billing Period Already Exists"):
				errorMessage.concat(", Billing Period Already Exists");
		
			errorMap.put("INVALID_METER_READING_BILLING_PERIOD", "Billing Period Already Exists");
		}
		if (!errorMap.isEmpty()) {
			meterReading.setStatus(errorMessage);
			return false;
		}
		
		return true;
	}
	
	/**
	 * Validates the independent DJB Meter Account before recording a reading.
	 * This is also called for opening readings where generateDemand=false.
	 */
	public void validateMeterAccount(RequestInfo requestInfo, MeterReading meterReading) {
		String error = getDjbMeterAccountValidationError(requestInfo, meterReading);
		if (error != null) {
			Map<String, String> errors = new HashMap<>();
			errors.put("INVALID_METER_ACCOUNT", error);
			throw new CustomException(errors);
		}
	}

	/** Returns true when the DJB account is usable, while retaining a row-level bulk error. */
	public boolean validateMeterAccountBulk(RequestInfo requestInfo, MeterReading meterReading) {
		if (meterReading == null) {
			return false;
		}
		String error = getDjbMeterAccountValidationError(requestInfo, meterReading);
		if (error == null) {
			return true;
		}
		meterReading.setStatus(error);
		return false;
	}

	private String getDjbMeterAccountValidationError(RequestInfo requestInfo, MeterReading meterReading) {
		if (meterReading == null || !StringUtils.hasText(meterReading.getTenantId())
				|| !StringUtils.hasText(meterReading.getConnectionNo())) {
			return "tenantId and connectionNo are required to identify the Meter Account";
		}
		if (!isDjbTenant(meterReading.getTenantId())) {
			return null;
		}

		MeterAccount account = meterAccountService.getByTenantAndConnectionNo(
				meterReading.getTenantId(), meterReading.getConnectionNo(), requestInfo);
		if (account == null) {
			return "Meter Account not found for connectionNo: " + meterReading.getConnectionNo();
		}
		if (!"ACTIVE".equalsIgnoreCase(account.getAccountStatus())) {
			return "Meter Account is not active for connectionNo: " + meterReading.getConnectionNo();
		}
		if (!"CAT_I".equalsIgnoreCase(account.getCategoryCode())
				&& !"CAT_II".equalsIgnoreCase(account.getCategoryCode())) {
			return "Meter Account has an invalid billing category for connectionNo: " + meterReading.getConnectionNo();
		}
		if (!StringUtils.hasText(account.getMeterNumber())) {
			return "Meter number is missing in Meter Account for connectionNo: " + meterReading.getConnectionNo();
		}
		return null;
	}

	private boolean isDjbTenant(String tenantId) {
		return DJB_TENANT_ID.equalsIgnoreCase(tenantId);
	}

	private String appendError(String existing, String next) {
		return StringUtils.hasText(existing) ? existing + ", " + next : next;
	}

	private boolean requiresCurrentReading(MeterReading meterReading) {
		if (meterReading == null || StringUtils.isEmpty(meterReading.getReadingQualityCode())) {
			return true;
		}
		String code = meterReading.getReadingQualityCode();
		return !("MLOC".equalsIgnoreCase(code) || "PLOC".equalsIgnoreCase(code)
				|| "RDDT".equalsIgnoreCase(code) || "ADF".equalsIgnoreCase(code));
	}

	private boolean allowsDjbAverageReadingWithoutCurrentValue(MeterReading meterReading) {
		return meterReading != null
				&& "dl.djb".equalsIgnoreCase(meterReading.getTenantId())
				&& StringUtils.hasText(meterReading.getReadingQualityCode())
				&& !"OK".equalsIgnoreCase(meterReading.getReadingQualityCode());
	}

	/**
	 * Billing Period Validation
	 */
	private void validateBillingPeriod(String billingPeriod) {
		if (StringUtils.isEmpty(billingPeriod))
			 throw new CustomException("BILLING_PERIOD_PARSING_ISSUE", "Billing can not empty!!");
		try {
			SimpleDateFormat sdf = new SimpleDateFormat("dd/MM/yyyy");
			ZoneId defaultZoneId = ZoneId.systemDefault();
			Date billingDate = sdf.parse(billingPeriod.split("-")[1].trim());
			Instant instant = billingDate.toInstant();
			LocalDate billingLocalDate = instant.atZone(defaultZoneId).toLocalDate();
			LocalDate localDateTime = LocalDate.now();
			if ((billingLocalDate.getYear() == localDateTime.getYear())
					&& (billingLocalDate.getMonthValue() > localDateTime.getMonthValue())) {
				throw new CustomException("BILLING_PERIOD_ISSUE", "Billing period can not be in future!!");
			}
			if ((billingLocalDate.getYear() > localDateTime.getYear())) {
				throw new CustomException("BILLING_PERIOD_ISSUE", "Billing period can not be in future!!");
			}

		} catch (CustomException | ParseException ex) {
			log.error("", ex);
			if (ex instanceof CustomException)
				throw new CustomException("BILLING_PERIOD_ISSUE", "Billing period can not be in future!!");
			throw new CustomException("BILLING_PERIOD_PARSING_ISSUE", "Billing period can not parsed!!");
		}
	}
}
