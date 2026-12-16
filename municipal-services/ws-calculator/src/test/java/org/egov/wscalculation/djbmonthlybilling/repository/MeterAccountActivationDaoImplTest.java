package org.egov.wscalculation.djbmonthlybilling.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

@ExtendWith(MockitoExtension.class)
class MeterAccountActivationDaoImplTest {

    @Mock
    private JdbcTemplate jdbcTemplate;

    private MeterAccountActivationDaoImpl dao;

    @BeforeEach
    void setUp() {
        dao = new MeterAccountActivationDaoImpl(jdbcTemplate);
    }

    @Test
    void readsActivationDateOnlyFromMeterAccountRegistry() {
        when(jdbcTemplate.query(anyString(), any(RowMapper.class), eq("dl.djb"), eq("ACCT-100")))
                .thenReturn(Collections.singletonList(Long.valueOf(1700000000000L)));

        Long activationDate = dao.findActivationDate("dl.djb", "ACCT-100");

        assertEquals(Long.valueOf(1700000000000L), activationDate);
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(jdbcTemplate).query(sql.capture(), any(RowMapper.class), eq("dl.djb"), eq("ACCT-100"));
        assertTrue(sql.getValue().contains("FROM eg_ws_meteraccount"));
        assertTrue(sql.getValue().contains("WHERE tenantid = ? AND connectionno = ?"));
        org.junit.jupiter.api.Assertions.assertFalse(sql.getValue().contains("eg_ws_connection"));
        org.junit.jupiter.api.Assertions.assertFalse(sql.getValue().contains("eg_ws_service"));
        org.junit.jupiter.api.Assertions.assertFalse(sql.getValue().contains("eg_pt_property"));
    }

    @Test
    void returnsNullWhenAccountActivationDateDoesNotExist() {
        when(jdbcTemplate.query(anyString(), any(RowMapper.class), eq("dl.djb"), eq("ACCT-101")))
                .thenReturn(Collections.<Long>singletonList(null));

        assertNull(dao.findActivationDate("dl.djb", "ACCT-101"));
    }
}
