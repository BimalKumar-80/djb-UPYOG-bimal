package org.egov.wscalculation.repository.builder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;

import org.egov.wscalculation.config.WSCalculationConfiguration;
import org.egov.wscalculation.web.models.MeterReadingSearchCriteria;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class WSCalculatorQueryBuilderMeterAccountTest {

    private WSCalculatorQueryBuilder queryBuilder;

    @BeforeEach
    void setUp() {
        queryBuilder = new WSCalculatorQueryBuilder();
        WSCalculationConfiguration configuration = new WSCalculationConfiguration();
        configuration.setMeterReadingDefaultLimit(100);
        configuration.setMeterReadingDefaultOffset(0);
        ReflectionTestUtils.setField(queryBuilder, "config", configuration);
    }

    @Test
    void djbLocalitySearchUsesMeterAccountAndDoesNotJoinPropertyOrWaterConnection() {
        MeterReadingSearchCriteria criteria = MeterReadingSearchCriteria.builder()
                .tenantId("dl.djb").locality("Sangam Vihar").offset(10).limit(20).build();
        List<Object> parameters = new ArrayList<>();

        String query = queryBuilder.getSearchQueryString(criteria, parameters);

        assertTrue(query.contains("eg_ws_meteraccount"));
        assertTrue(query.contains("ma.zonelocation"));
        assertTrue(query.contains("ma.accountstatus = 'ACTIVE'"));
        assertFalse(query.contains("eg_ws_connection"));
        assertFalse(query.contains("eg_pt_property"));
        assertFalse(query.contains("eg_pt_address"));
        assertEquals(java.util.Arrays.asList("dl.djb", "Sangam Vihar", 10, 20), parameters);
        assertTrue(query.endsWith("OFFSET ? LIMIT ?"));
    }

    @Test
    void djbLocalitySearchRejectsNegativePagination() {
        MeterReadingSearchCriteria criteria = MeterReadingSearchCriteria.builder()
                .tenantId("dl.djb").locality("Sangam Vihar").offset(-1).build();
        List<Object> parameters = new ArrayList<>();

        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class,
                () -> queryBuilder.getSearchQueryString(criteria, parameters));
    }

    @Test
    void nonDjbLocalitySearchRetainsExistingWaterAndPropertyLookup() {
        MeterReadingSearchCriteria criteria = MeterReadingSearchCriteria.builder()
                .tenantId("some.other").locality("Some Locality").build();
        List<Object> parameters = new ArrayList<>();

        String query = queryBuilder.getSearchQueryString(criteria, parameters);

        assertTrue(query.contains("eg_ws_connection"));
        assertTrue(query.contains("eg_pt_property"));
        assertTrue(query.contains("eg_pt_address"));
        assertFalse(query.contains("eg_ws_meteraccount"));
    }
}
