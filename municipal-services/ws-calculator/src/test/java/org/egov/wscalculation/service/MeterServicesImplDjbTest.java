package org.egov.wscalculation.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.util.Collections;
import java.util.List;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.djbmonthlybilling.service.DJBShadowMeterBillingService;
import org.egov.wscalculation.repository.WSCalculationDao;
import org.egov.wscalculation.validator.WSCalculationValidator;
import org.egov.wscalculation.validator.WSCalculationWorkflowValidator;
import org.egov.wscalculation.web.models.MeterConnectionRequest;
import org.egov.wscalculation.web.models.MeterReading;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class MeterServicesImplDjbTest {

    @Mock
    private EnrichmentService enrichmentService;
    @Mock
    private WSCalculationDao calculationDao;
    @Mock
    private WSCalculationValidator calculationValidator;
    @Mock
    private WSCalculationService calculationService;
    @Mock
    private EstimationService estimationService;
    @Mock
    private DJBShadowMeterBillingService djbShadowMeterBillingService;
    @Mock
    private WSCalculationWorkflowValidator workflowValidator;

    private MeterServicesImpl meterServices;

    @BeforeEach
    void setUp() {
        meterServices = new MeterServicesImpl(enrichmentService);
        ReflectionTestUtils.setField(meterServices, "wSCalculationDao", calculationDao);
        ReflectionTestUtils.setField(meterServices, "wsCalculationValidator", calculationValidator);
        ReflectionTestUtils.setField(meterServices, "wSCalculationService", calculationService);
        ReflectionTestUtils.setField(meterServices, "estimationService", estimationService);
        ReflectionTestUtils.setField(meterServices, "djbShadowMeterBillingService", djbShadowMeterBillingService);
        ReflectionTestUtils.setField(meterServices, "wsCalulationWorkflowValidator", workflowValidator);
    }

    @Test
    void createDjbOpeningReadingValidatesRegistryAndSavesWithoutWorkflowOrBilling() {
        RequestInfo requestInfo = new RequestInfo();
        MeterReading reading = MeterReading.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-OPEN-001")
                .generateDemand(Boolean.FALSE)
                .build();
        MeterConnectionRequest request = MeterConnectionRequest.builder()
                .requestInfo(requestInfo)
                .meterReading(reading)
                .build();

        List<MeterReading> result = meterServices.createMeterReading(request);

        assertEquals(Collections.singletonList(reading), result);
        verify(calculationValidator).validateMeterAccount(requestInfo, reading);
        verify(enrichmentService).enrichMeterReadingRequest(requestInfo, reading);
        verify(calculationDao).saveMeterReading(request);
        verify(workflowValidator, never()).applicationValidation(any(), any(), any(), any());
        verify(calculationValidator, never()).validateMeterReading(any(), any(), anyBoolean());
        verify(djbShadowMeterBillingService, never()).processDjbBilling(any(), any());
        verify(djbShadowMeterBillingService, never()).prepareBillingCycleReservation(any(), any());
    }

    @Test
    void createDjbBillableReadingUsesRegistryReadingValidationAndDjbBillingPath() {
        RequestInfo requestInfo = new RequestInfo();
        MeterReading reading = MeterReading.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-BILL-001")
                .generateDemand(Boolean.TRUE)
                .build();
        MeterConnectionRequest request = MeterConnectionRequest.builder()
                .requestInfo(requestInfo)
                .meterReading(reading)
                .build();

        meterServices.createMeterReading(request);

        verify(djbShadowMeterBillingService).resolveAndApplyLastValidReading(reading);
        verify(djbShadowMeterBillingService).normalizeAverageReadingForPersistence(reading, requestInfo);
        verify(workflowValidator).applicationValidation(requestInfo, "dl.djb", "ACCT-BILL-001", Boolean.TRUE);
        verify(calculationValidator).validateMeterReading(requestInfo, reading, true);
        verify(djbShadowMeterBillingService).prepareBillingCycleReservation(reading, requestInfo);
        verify(calculationDao).saveMeterReading(request);
        verify(djbShadowMeterBillingService).processDjbBilling(reading, requestInfo);
    }
    @Test
    void createDjbBulkOpeningReadingValidatesRegistryAndSavesWithoutDemand() {
        RequestInfo requestInfo = new RequestInfo();
        MeterReading reading = MeterReading.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-BULK-OPEN-001")
                .generateDemand(Boolean.FALSE)
                .build();
        MeterConnectionRequest request = MeterConnectionRequest.builder()
                .requestInfo(requestInfo)
                .meterReadingList(Collections.singletonList(reading))
                .build();
        org.mockito.Mockito.when(calculationValidator.validateMeterAccountBulk(requestInfo, reading))
                .thenReturn(true);

        List<MeterReading> result = meterServices.createMeterReadingBulk(request);

        assertEquals(Collections.singletonList(reading), result);
        verify(calculationValidator).validateMeterAccountBulk(requestInfo, reading);
        verify(enrichmentService).enrichMeterReadingRequest(requestInfo, reading);
        verify(calculationDao).saveMeterReading(request);
        verify(workflowValidator, never()).applicationValidationBulk(any(), any(), any());
        verify(calculationValidator, never()).validateMeterReadingBulk(any(), any(), anyBoolean());
        verify(djbShadowMeterBillingService, never()).createAndCalculate(any());
    }

    @Test
    void invalidDjbBulkOpeningReadingIsNotPersisted() {
        RequestInfo requestInfo = new RequestInfo();
        MeterReading reading = MeterReading.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-BULK-INVALID-001")
                .generateDemand(Boolean.FALSE)
                .build();
        MeterConnectionRequest request = MeterConnectionRequest.builder()
                .requestInfo(requestInfo)
                .meterReadingList(Collections.singletonList(reading))
                .build();
        org.mockito.Mockito.when(calculationValidator.validateMeterAccountBulk(requestInfo, reading))
                .thenReturn(false);

        List<MeterReading> result = meterServices.createMeterReadingBulk(request);

        assertEquals(Collections.singletonList(reading), result);
        verify(calculationValidator).validateMeterAccountBulk(requestInfo, reading);
        verify(calculationDao, never()).saveMeterReading(any());
        verify(enrichmentService, never()).enrichMeterReadingRequest(any(), any());
    }

}
