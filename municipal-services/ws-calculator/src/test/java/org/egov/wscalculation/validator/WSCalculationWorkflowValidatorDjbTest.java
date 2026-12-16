package org.egov.wscalculation.validator;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.util.CalculatorUtil;
import org.egov.wscalculation.web.models.MeterReading;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class WSCalculationWorkflowValidatorDjbTest {

    @Mock
    private CalculatorUtil calculatorUtil;

    private WSCalculationWorkflowValidator validator;

    @BeforeEach
    void setUp() {
        validator = new WSCalculationWorkflowValidator();
        ReflectionTestUtils.setField(validator, "util", calculatorUtil);
    }

    @Test
    void singleDjbValidationDoesNotCallWaterConnectionOrPropertyServices() {
        assertTrue(validator.applicationValidation(new RequestInfo(), "dl.djb", "ACCT-001", Boolean.TRUE));
        verify(calculatorUtil, never()).getWaterConnection(org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString());
        verify(calculatorUtil, never()).getProperty(org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void bulkDjbValidationDoesNotCallWaterConnectionOrPropertyServices() {
        MeterReading reading = MeterReading.builder().tenantId("dl.djb").connectionNo("ACCT-001").build();
        assertTrue(validator.applicationValidationBulk(new RequestInfo(), reading, Boolean.TRUE));
        verify(calculatorUtil, never()).getWaterConnection(org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString());
        verify(calculatorUtil, never()).getProperty(org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString());
    }
}
