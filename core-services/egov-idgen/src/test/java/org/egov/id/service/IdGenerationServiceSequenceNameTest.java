package org.egov.id.service;

import org.egov.id.model.IdRequest;
import org.egov.id.model.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class IdGenerationServiceSequenceNameTest {

    private final IdGenerationService service = new IdGenerationService();
    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(service, "jdbcTemplate", jdbcTemplate);
    }

    @ParameterizedTest
    @ValueSource(strings = {"seq_a'b", "seq_a b", "seq_a;b", "seq_a)b", "seq-a", "seq_a.b.c", ""})
    void unsafeNameNeverReachesTheDatabase(String name) {
        CustomException ex = assertThrows(CustomException.class, () -> generate(name));
        assertEquals("INVALID_SEQ_NAME", ex.getCode());
        verifyNoInteractions(jdbcTemplate);
    }

    @ParameterizedTest
    @ValueSource(strings = {"SEQ_WS_APP_DL_DJB", "seq_egbs_billnumber", "SEQ_EGOV_COMMONDL_DJB", "public.seq_a"})
    void normalNamesStillWork(String name) {
        when(jdbcTemplate.queryForList(anyString(), any(Object[].class), eq(String.class)))
                .thenReturn(Collections.singletonList("7"));
        assertEquals(Collections.singletonList("000007"), generate(name));
    }

    private List<String> generate(String name) {
        return ReflectionTestUtils.invokeMethod(service, "generateSequenceNumber", name,
                new RequestInfo(), new IdRequest(), false);
    }
}
