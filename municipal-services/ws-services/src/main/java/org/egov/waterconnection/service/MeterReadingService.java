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
        try {
            // Use Water Connection's own category only. Never call Property Search or read property fields.
            categoryCode = meterAccountCategoryMapper.toBillingCategory(connection.getConnectionCategory());
        } catch (IllegalArgumentException exception) {
            throw new MeterAccountRegistrationException("Unable to map connectionCategory for connectionNo="
                    + connection.getConnectionNo(), exception);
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
