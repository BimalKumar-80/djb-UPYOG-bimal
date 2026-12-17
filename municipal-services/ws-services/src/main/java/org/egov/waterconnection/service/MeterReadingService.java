package org.egov.waterconnection.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.waterconnection.constants.WCConstants;
import org.egov.waterconnection.repository.ServiceRequestRepository;
import org.egov.waterconnection.util.WaterServicesUtil;
import org.egov.waterconnection.web.models.MeterConnectionRequest;
import org.egov.waterconnection.web.models.MeterReading;
import org.egov.waterconnection.web.models.MeterReading.MeterStatusEnum;
import org.egov.waterconnection.web.models.MeterReadingResponse;
import org.egov.waterconnection.web.models.OwnerInfo;
import org.egov.waterconnection.web.models.WaterConnection;
import org.egov.waterconnection.web.models.WaterConnectionRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;


@Service
@Slf4j
public class MeterReadingService {

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private ServiceRequestRepository serviceRequestRepository;

    @Autowired
    private WaterServicesUtil waterServiceUtil;

    @Autowired
    private MeterAccountCategoryMapper meterAccountCategoryMapper;

    /**
     * Called from the existing activation Kafka event. First registers the independent Meter Account;
     * then preserves the existing initial meter-reading creation behaviour.
     */
    public void process(WaterConnectionRequest request, String topic) {
        if (request == null || request.getWaterConnection() == null) {
            throw new MeterAccountRegistrationException("Water Connection payload is missing in meter activation event");
        }

        WaterConnection connection = request.getWaterConnection();
        try {
            registerMeterAccount(connection, request);
        } catch (MeterAccountRegistrationException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new MeterAccountRegistrationException("Unable to register Meter Account for connection "
                    + connection.getConnectionNo(), exception);
        }

        // Initial reading remains a separate existing operation. Do not fail account registration
        // when an optional reading API call fails; it is logged and can be reconciled independently.
        try {
            BigDecimal initialMeterReading = getInitialMeterReading(connection.getAdditionalDetails());
            if (initialMeterReading == null) {
                log.info("Initial meter reading not present for connectionNo={}; Meter Account was registered",
                        connection.getConnectionNo());
                return;
            }

            if (connection.getConnectionExecutionDate() == null) {
                log.warn("Connection execution date is missing for connectionNo={}; skipping initial reading",
                        connection.getConnectionNo());
                return;
            }

            long executionDate = connection.getConnectionExecutionDate().longValue();
            MeterConnectionRequest readingRequest = MeterConnectionRequest.builder()
                    .meterReading(MeterReading.builder()
                            .connectionNo(connection.getConnectionNo())
                            .currentReading(initialMeterReading.doubleValue())
                            .currentReadingDate(executionDate)
                            .tenantId(connection.getTenantId())
                            .meterStatus(MeterStatusEnum.WORKING)
                            .billingPeriod(getBillingPeriod(executionDate))
                            .generateDemand(Boolean.FALSE)
                            .lastReading(initialMeterReading.doubleValue())
                            .lastReadingDate(executionDate)
                            .build())
                    .requestInfo(request.getRequestInfo())
                    .build();

            Object readingResponseObject = serviceRequestRepository.fetchResult(
                    waterServiceUtil.getMeterReadingCreateURL(), readingRequest);
            if (readingResponseObject == null) {
                log.error("Initial meter reading API returned an empty response for connectionNo={}",
                        connection.getConnectionNo());
                return;
            }
            MeterReadingResponse readingResponse = mapper.convertValue(readingResponseObject,
                    MeterReadingResponse.class);
            log.info("Initial meter reading created for connectionNo={}; responsePresent={}",
                    connection.getConnectionNo(), readingResponse != null);
        } catch (Exception exception) {
            log.error("Error while creating initial meter reading for connectionNo={}",
                    connection.getConnectionNo(), exception);
        }
    }

    private void registerMeterAccount(WaterConnection connection, WaterConnectionRequest request) {
        if (!StringUtils.hasText(connection.getTenantId())) {
            throw new MeterAccountRegistrationException("tenantId is mandatory for Meter Account registration");
        }
        if (!StringUtils.hasText(connection.getConnectionNo())) {
            throw new MeterAccountRegistrationException("connectionNo is mandatory for Meter Account registration");
        }
        if (!StringUtils.hasText(connection.getMeterId())) {
            throw new MeterAccountRegistrationException("meterId is mandatory for an active metered connection");
        }

        String categoryCode;
        String sourceCategory = resolveConnectionCategory(connection);
        try {
            // Prefer the dedicated Water Connection field. In the current DJB activation payload
            categoryCode = meterAccountCategoryMapper.toBillingCategory(sourceCategory);
        } catch (IllegalArgumentException exception) {
            throw new MeterAccountRegistrationException(
                    "Unable to map billing category for connectionNo=" + connection.getConnectionNo()
                            + "; expected connectionCategory or additionalDetails.categoryType, actual="
                            + sourceCategory,
                    exception);
        }

        Map<String, Object> meterAccount = new LinkedHashMap<String, Object>();
        meterAccount.put("tenantId", connection.getTenantId());
        meterAccount.put("connectionNo", connection.getConnectionNo());
        meterAccount.put("oldConnectionNo", connection.getOldConnectionNo());
        meterAccount.put("categoryCode", categoryCode);
        // WaterConnection stores meterId as its meter identifier. Confirm with DJB that this value
        // is the physical meter number/serial before enabling the integration in production.
        meterAccount.put("meterNumber", connection.getMeterId());
        meterAccount.put("meterInstallationDate", toEpochMillis(connection.getMeterInstallationDate()));
        meterAccount.put("accountActivationDate", toEpochMillis(connection.getConnectionExecutionDate()));
        meterAccount.put("accountStatus", "ACTIVE");

        // Billing demand needs a payer. Copy the existing primary/first connection holder
        // into the independent Meter Account; do not perform a User or Property lookup here.
        OwnerInfo payer = resolvePayerOwner(connection);
        if (payer != null) {
            meterAccount.put("consumerUuid", payer.getUuid());
            meterAccount.put("consumerName", payer.getName());
            meterAccount.put("consumerEmail", payer.getEmailId());
            meterAccount.put("mobileNumber", StringUtils.hasText(payer.getMobileNumber())
                    ? payer.getMobileNumber() : payer.getAltContactNumber());
        }
        String consumerAddress = resolveConsumerAddress(connection, payer);
        if (StringUtils.hasText(consumerAddress)) {
            meterAccount.put("consumerAddress", consumerAddress);
        }

        Map<String, Object> billingProfile = buildBillingProfile(connection);
        if (!billingProfile.isEmpty()) {
            meterAccount.put("billingProfile", billingProfile);
        }

        Map<String, Object> payload = new LinkedHashMap<String, Object>();
        payload.put("RequestInfo", request.getRequestInfo());
        payload.put("meterAccount", meterAccount);

        Object response = serviceRequestRepository.fetchResult(waterServiceUtil.getMeterAccountRegisterURL(), payload);
        if (response == null) {
            throw new MeterAccountRegistrationException("Meter Account Registry returned an empty response for connectionNo="
                    + connection.getConnectionNo());
        }

        Map<String, Object> responseMap = mapper.convertValue(response, Map.class);
        Object accountsObject = responseMap.get("meterAccounts");
        if (!(accountsObject instanceof List) || ((List<?>) accountsObject).isEmpty()) {
            throw new MeterAccountRegistrationException("Meter Account Registry did not confirm registration for connectionNo="
                    + connection.getConnectionNo());
        }

        log.info("Meter Account registered/verified for tenantId={}, connectionNo={}",
                connection.getTenantId(), connection.getConnectionNo());
    }

    /**
     * Current activation payloads may have connectionCategory=null while
     * additionalDetails.categoryType contains values such as DOMESTIC or COMMERCIAL.
     * The dedicated connectionCategory wins when populated; categoryType is the fallback.
     * Property Search and propertyCategory are deliberately not used.
     */
    @SuppressWarnings("unchecked")
    private String resolveConnectionCategory(WaterConnection connection) {
        if (connection == null) {
            return null;
        }

        if (StringUtils.hasText(connection.getConnectionCategory())) {
            return connection.getConnectionCategory();
        }

        Object additionalDetails = connection.getAdditionalDetails();
        if (additionalDetails == null) {
            return null;
        }

        try {
            Map<String, Object> details = mapper.convertValue(additionalDetails, Map.class);
            Object categoryType = details == null ? null : details.get("categoryType");
            if (categoryType == null && details != null) {
                // Accept an explicitly named alternate key if older payloads use it.
                categoryType = details.get("categoryTypeCode");
            }

            if (categoryType instanceof Map) {
                Object code = ((Map<String, Object>) categoryType).get("code");
                if (code != null && StringUtils.hasText(String.valueOf(code))) {
                    return String.valueOf(code).trim();
                }
            }

            return categoryType != null && StringUtils.hasText(String.valueOf(categoryType))
                    ? String.valueOf(categoryType).trim()
                    : null;
        } catch (IllegalArgumentException exception) {
            log.warn("Unable to read categoryType from Water Connection additionalDetails for connectionNo={}",
                    connection.getConnectionNo(), exception);
            return null;
        }
    }

    /**
     * Uses the first available connection holder, matching the legacy UPYOG payer
     * selection order. The holder data is already part of the activation event.
     */
    private String resolveConsumerAddress(WaterConnection connection, OwnerInfo payer) {
        if (payer != null && StringUtils.hasText(payer.getCorrespondenceAddress())) {
            return payer.getCorrespondenceAddress().trim();
        }
        if (payer != null && StringUtils.hasText(payer.getPermanentAddress())) {
            return payer.getPermanentAddress().trim();
        }
        if (connection == null || connection.getAdditionalDetails() == null) {
            return null;
        }

        try {
            Map<String, Object> details = mapper.convertValue(connection.getAdditionalDetails(), Map.class);
            if (details == null || details.isEmpty()) {
                return null;
            }
            Object completeAddress = details.get("completeAddress");
            if (completeAddress != null && StringUtils.hasText(String.valueOf(completeAddress))) {
                return String.valueOf(completeAddress).trim();
            }
            Object addressType = details.get("addressType");
            if (addressType != null && StringUtils.hasText(String.valueOf(addressType))) {
                return String.valueOf(addressType).trim();
            }
        } catch (IllegalArgumentException exception) {
            log.warn("Unable to read consumer address from connection additionalDetails for connectionNo={}",
                    connection.getConnectionNo(), exception);
        }
        return null;
    }

    private OwnerInfo resolvePayerOwner(WaterConnection connection) {
        if (connection == null || connection.getConnectionHolders() == null) {
            return null;
        }
        for (OwnerInfo holder : connection.getConnectionHolders()) {
            if (holder != null && StringUtils.hasText(holder.getName())) {
                return holder;
            }
        }
        return null;
    }

    /**
     * Copies only explicitly supplied optional billing attributes from the connection
     * payload. No Property Search is performed. These are used only for DJB conditional
     * rebates/additional sewerage; the normal CAT I/CAT II tariff does not require them.
     */
    @SuppressWarnings("unchecked")
    private Map<String, Object> buildBillingProfile(WaterConnection connection) {
        Map<String, Object> profile = new LinkedHashMap<String, Object>();
        if (connection == null) {
            return profile;
        }

        String waterSource = connection.getWaterSource();
        if (StringUtils.hasText(waterSource)) {
            String normalized = waterSource.trim().toUpperCase(java.util.Locale.ROOT);
            profile.put("additionalWaterSource", normalized.contains("BORE"));
        }

        if (connection.getAdditionalDetails() == null) {
            return profile;
        }

        final Map<String, Object> details;
        try {
            details = mapper.convertValue(connection.getAdditionalDetails(), Map.class);
        } catch (IllegalArgumentException exception) {
            log.warn("Unable to read optional billing attributes from Water Connection additionalDetails; "
                    + "Meter Account will be registered without those optional values", exception);
            return profile;
        }
        if (details == null || details.isEmpty()) {
            return profile;
        }

        copyBoolean(details, profile, "sewerConnectionAvailable", "sewerConnectionAvailable",
                "isSewerConnectionAvailable", "sewerConnected", "hasSewerConnection", "sewerageConnected");
        copyBoolean(details, profile, "bulkConnection", "bulkConnection", "isBulkConnection", "bulk");
        copyBoolean(details, profile, "functionalRwh", "functionalRwh", "isFunctionalRwh", "rwhFunctional",
                "rainWaterHarvestingFunctional");
        copyBoolean(details, profile, "functionalWastewaterRecycling", "functionalWastewaterRecycling",
                "isFunctionalWastewaterRecycling", "wastewaterRecyclingFunctional",
                "wasteWaterRecyclingFunctional");
        copyBoolean(details, profile, "djbEmployeeEligible", "djbEmployeeEligible", "isDjbEmployeeEligible",
                "employeeRebateEligible");
        copyInteger(details, profile, "functionalSiteCount", "functionalSiteCount", "numberOfFunctionalSites",
                "noOfFunctionalSites");
        copyInteger(details, profile, "numberOfRooms", "numberOfRooms");
        copyInteger(details, profile, "numberOfBeds", "numberOfBeds");
        copyInteger(details, profile, "dwellingUnitCount", "dwellingUnitCount", "numberOfDwellingUnits");
        copyInteger(details, profile, "eligibleConnectionCount", "eligibleConnectionCount",
                "djbEmployeeEligibleConnectionCount", "employeeConnectionCount");
        copyDecimal(details, profile, "propertyAreaSqm", "propertyAreaSqm", "plotAreaSqm", "plotArea");
        copyDecimal(details, profile, "builtUpAreaSqm", "builtUpAreaSqm", "builtUpArea");
        copyText(details, profile, "propertyUsage", "propertyUsage", "usageCategory");
        return profile;
    }

    private void copyBoolean(Map<String, Object> source, Map<String, Object> target, String targetKey,
            String... sourceKeys) {
        Object value = firstValue(source, sourceKeys);
        if (value == null) return;
        if (value instanceof Boolean) {
            target.put(targetKey, value);
            return;
        }
        String normalized = String.valueOf(value).trim().toLowerCase(java.util.Locale.ROOT);
        if ("true".equals(normalized) || "yes".equals(normalized) || "1".equals(normalized)) {
            target.put(targetKey, Boolean.TRUE);
        } else if ("false".equals(normalized) || "no".equals(normalized) || "0".equals(normalized)) {
            target.put(targetKey, Boolean.FALSE);
        } else {
            log.warn("Ignoring invalid optional billing boolean {}={}", targetKey, value);
        }
    }

    private void copyInteger(Map<String, Object> source, Map<String, Object> target, String targetKey,
            String... sourceKeys) {
        Object value = firstValue(source, sourceKeys);
        if (value == null) return;
        try {
            java.math.BigDecimal number = new java.math.BigDecimal(String.valueOf(value).trim());
            target.put(targetKey, Integer.valueOf(number.intValueExact()));
        } catch (RuntimeException exception) {
            log.warn("Ignoring invalid optional billing integer {}={}", targetKey, value);
        }
    }

    private void copyDecimal(Map<String, Object> source, Map<String, Object> target, String targetKey,
            String... sourceKeys) {
        Object value = firstValue(source, sourceKeys);
        if (value == null) return;
        try {
            target.put(targetKey, new java.math.BigDecimal(String.valueOf(value).trim()));
        } catch (NumberFormatException exception) {
            log.warn("Ignoring invalid optional billing decimal {}={}", targetKey, value);
        }
    }

    private void copyText(Map<String, Object> source, Map<String, Object> target, String targetKey,
            String... sourceKeys) {
        Object value = firstValue(source, sourceKeys);
        if (value != null && StringUtils.hasText(String.valueOf(value))) {
            target.put(targetKey, String.valueOf(value).trim());
        }
    }

    private Object firstValue(Map<String, Object> source, String... keys) {
        for (String key : keys) {
            Object value = source.get(key);
            if (value != null) return value;
        }
        return null;
    }

    /** Meter Account dates are stored as epoch milliseconds. WaterConnection data may be seconds or milliseconds. */
    private Long toEpochMillis(Long value) {
        if (value == null) {
            return null;
        }
        if (value.longValue() > 0L && value.longValue() < 100000000000L) {
            return Long.valueOf(value.longValue() * 1000L);
        }
        return value;
    }

    private BigDecimal getInitialMeterReading(Object additionalDetails) {
        if (additionalDetails == null) {
            return null;
        }
        Map<String, Object> details = mapper.convertValue(additionalDetails, Map.class);
        Object raw = details.get(WCConstants.INITIAL_METER_READING_CONST);
        if (raw == null || !StringUtils.hasText(String.valueOf(raw))) {
            return null;
        }
        return new BigDecimal(String.valueOf(raw));
    }

    private String getBillingPeriod(Long connectionExecutionDate) {
        int noLength = String.valueOf(connectionExecutionDate).length();
        LocalDate currentDate = Instant
                .ofEpochMilli(noLength > 10 ? connectionExecutionDate : connectionExecutionDate * 1000)
                .atZone(ZoneId.systemDefault()).toLocalDate();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        return currentDate.format(formatter) + " - " + currentDate.format(formatter);
    }
}
