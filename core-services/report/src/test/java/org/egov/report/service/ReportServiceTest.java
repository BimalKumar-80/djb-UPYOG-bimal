package org.egov.report.service;

import org.egov.ReportApp;
import org.egov.domain.model.ReportDefinitions;
import org.egov.swagger.model.ReportDefinition;
import org.egov.swagger.model.ReportRequest;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

public class ReportServiceTest {

    private final ReportService reportService = new ReportService();

    private Object definitionsBefore;

    @BeforeEach
    public void setUp() {
        definitionsBefore = ReflectionTestUtils.getField(ReportApp.class, "reportDefinitions");
        ReportDefinitions definitions = new ReportDefinitions();
        definitions.setReportDefinitions(Arrays.asList(definition("Receipts"), definition("Defaulters")));
        ReflectionTestUtils.setField(ReportApp.class, "reportDefinitions", definitions);
    }

    @AfterEach
    public void tearDown() {
        ReflectionTestUtils.setField(ReportApp.class, "reportDefinitions", definitionsBefore);
    }

    @Test
    public void sameReportInAddressAndBodyIsAccepted() {
        assertDoesNotThrow(() -> reportService.validateReportName("rainmaker-wns", "Receipts", "Receipts"));
    }

    @Test
    public void otherReportInTheBodyIsRefused() {
        CustomException exception = assertThrows(CustomException.class,
                () -> reportService.validateReportName("rainmaker-wns", "Receipts", "Defaulters"));
        assertEquals("INVALID_REPORT_NAME", exception.getCode());
    }

    @Test
    public void addressWithAVersionIsAccepted() {
        assertDoesNotThrow(() -> reportService.validateReportName("rainmaker-wns", "v1", "Defaulters"));
    }

    @Test
    public void unknownReportGivesAClearError() {
        ReportRequest request = new ReportRequest();
        request.setReportName("Unknown");

        CustomException exception = assertThrows(CustomException.class,
                () -> reportService.getAllReportData(request, "rainmaker-wns", "token"));
        assertEquals("REPORT_CONFIG_ERROR", exception.getCode());
    }

    private ReportDefinition definition(String name) {
        ReportDefinition definition = new ReportDefinition();
        definition.setModuleName("rainmaker-wns");
        definition.setReportName(name);
        return definition;
    }

}
