package org.egov.wscalculation.validator;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Collections;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.service.MeterAccountService;
import org.egov.wscalculation.repository.WSCalculationDao;
import org.egov.wscalculation.util.CalculatorUtil;
import org.egov.wscalculation.web.models.MeterReading;
import org.egov.wscalculation.web.models.MeterReading.MeterStatusEnum;
import org.egov.wscalculation.web.models.WaterConnection;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class WSCalculationValidatorMeterAccountTest {

    @Mock
    private WSCalculationDao dao;
    @Mock
    private CalculatorUtil calculatorUtil;
    @Mock
    private MeterAccountService meterAccountService;

    private WSCalculationValidator validator;

    @BeforeEach
    void setUp() {
        validator = new WSCalculationValidator();
        ReflectionTestUtils.setField(validator, "wSCalculationDao", dao);
        ReflectionTestUtils.setField(validator, "calculationUtil", calculatorUtil);
        ReflectionTestUtils.setField(validator, "meterAccountService", meterAccountService);
    }

    @Test
    void djbReadingUsesActiveMeterAccountAndDoesNotSearchWaterConnection() {
        when(meterAccountService.getByTenantAndConnectionNo(anyString(), anyString(), any(RequestInfo.class)))
                .thenReturn(account("ACTIVE", "CAT_I", "MTR-001"));
        when(dao.searchCurrentMeterReadings(any())).thenReturn(Collections.emptyList());
        when(dao.isBillingPeriodExists(anyString(), anyString())).thenReturn(0);

        assertDoesNotThrow(() -> validator.validateMeterReading(requestInfo(), reading(), true));
        verify(calculatorUtil, never()).getWaterConnection(any(), anyString(), anyString());
        verify(meterAccountService).getByTenantAndConnectionNo(anyString(), anyString(), any(RequestInfo.class));
    }

    @Test
    void djbReadingRejectsMissingMeterAccount() {
        when(meterAccountService.getByTenantAndConnectionNo(anyString(), anyString(), any(RequestInfo.class)))
                .thenReturn(null);

        assertThrows(CustomException.class,
                () -> validator.validateMeterReading(requestInfo(), reading(), true));
        verify(calculatorUtil, never()).getWaterConnection(any(), anyString(), anyString());
    }

    @Test
    void djbOpeningReadingCanValidateAccountWithoutBillingPeriodValidation() {
        when(meterAccountService.getByTenantAndConnectionNo(anyString(), anyString(), any(RequestInfo.class)))
                .thenReturn(account("ACTIVE", "CAT_II", "MTR-002"));

        assertDoesNotThrow(() -> validator.validateMeterAccount(requestInfo(), readingWithoutBillingPeriod()));
        verify(calculatorUtil, never()).getWaterConnection(any(), anyString(), anyString());
        verify(dao, never()).isBillingPeriodExists(anyString(), anyString());
    }

    @Test
    void djbReadingRejectsInactiveAccount() {
        when(meterAccountService.getByTenantAndConnectionNo(anyString(), anyString(), any(RequestInfo.class)))
                .thenReturn(account("INACTIVE", "CAT_I", "MTR-001"));

        assertThrows(CustomException.class,
                () -> validator.validateMeterReading(requestInfo(), reading(), true));
        verify(calculatorUtil, never()).getWaterConnection(any(), anyString(), anyString());
    }

    @Test
    void nonDjbReadingRetainsLegacyWaterConnectionValidation() {
        WaterConnection connection = new WaterConnection();
        connection.setConnectionType("Metered");
        when(calculatorUtil.getWaterConnection(any(), anyString(), anyString()))
                .thenReturn(Collections.singletonList(connection));
        when(dao.searchCurrentMeterReadings(any())).thenReturn(Collections.emptyList());
        when(dao.isBillingPeriodExists(anyString(), anyString())).thenReturn(0);

        MeterReading nonDjbReading = reading();
        nonDjbReading.setTenantId("dl.other");

        assertDoesNotThrow(() -> validator.validateMeterReading(requestInfo(), nonDjbReading, true));
        verify(calculatorUtil).getWaterConnection(any(), anyString(), anyString());
        verify(meterAccountService, never()).getByTenantAndConnectionNo(anyString(), anyString(), any());
    }

    private MeterAccount account(String status, String category, String meterNumber) {
        return MeterAccount.builder().tenantId("dl.djb").connectionNo("ACCT-001")
                .accountStatus(status).categoryCode(category).meterNumber(meterNumber).build();
    }

    private RequestInfo requestInfo() {
        RequestInfo requestInfo = new RequestInfo();
        User user = new User();
        user.setUuid("meter-reader");
        user.setTenantId("dl.djb");
        requestInfo.setUserInfo(user);
        return requestInfo;
    }

    private MeterReading reading() {
        String today = LocalDate.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        long now = System.currentTimeMillis();
        return MeterReading.builder().tenantId("dl.djb").connectionNo("ACCT-001")
                .billingPeriod(today + " - " + today).meterStatus(MeterStatusEnum.WORKING)
                .lastReading(40D).lastReadingDate(now - 86400000L)
                .currentReading(50D).currentReadingDate(now)
                .generateDemand(Boolean.TRUE).build();
    }

    private MeterReading readingWithoutBillingPeriod() {
        return MeterReading.builder().tenantId("dl.djb").connectionNo("ACCT-001")
                .meterStatus(MeterStatusEnum.WORKING).generateDemand(Boolean.FALSE).build();
    }
}
