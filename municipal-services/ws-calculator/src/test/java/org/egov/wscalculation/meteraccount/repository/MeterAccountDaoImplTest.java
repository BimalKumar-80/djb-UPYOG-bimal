package org.egov.wscalculation.meteraccount.repository;

import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.egov.wscalculation.meteraccount.model.MeterAccount;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.wscalculation.meteraccount.repository.rowmapper.MeterAccountRowMapper;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountSearchRequest;
import org.egov.wscalculation.web.models.AuditDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

@ExtendWith(MockitoExtension.class)
class MeterAccountDaoImplTest {

    @Mock
    private JdbcTemplate jdbcTemplate;

    @Mock
    private MeterAccountRowMapper rowMapper;

    private MeterAccountQueryBuilder queryBuilder;
    private MeterAccountDaoImpl dao;

    @BeforeEach
    void setUp() {
        queryBuilder = new MeterAccountQueryBuilder();
        dao = new MeterAccountDaoImpl(jdbcTemplate, queryBuilder, rowMapper, new ObjectMapper());
    }

    @Test
    void searchUsesTenantScopedParameterizedFiltersAndPagination() {
        MeterAccountSearchRequest criteria = new MeterAccountSearchRequest();
        criteria.setTenantId("dl.djb");
        criteria.setConnectionNo("0003351000");
        criteria.setCategoryCode("CAT_I");
        criteria.setAccountStatus("ACTIVE");
        criteria.setZoneLocation("Sangam Vihar");
        criteria.setMeterReaderKey("2250");

        String sql = queryBuilder.searchBase()
                + " AND connectionno = ?"
                + " AND categorycode = ?"
                + " AND accountstatus = ?"
                + " AND meterreaderkey = ?"
                + " AND LOWER(zonelocation) = LOWER(?)"
                + " ORDER BY connectionno ASC LIMIT ? OFFSET ?";
        when(jdbcTemplate.query(eq(sql), eq(rowMapper), eq("dl.djb"), eq("0003351000"), eq("CAT_I"),
                eq("ACTIVE"), eq("2250"), eq("Sangam Vihar"), eq(25), eq(50)))
                .thenReturn(Collections.<MeterAccount>emptyList());

        dao.search(criteria, 25, 50);

        verify(jdbcTemplate).query(eq(sql), eq(rowMapper), eq("dl.djb"), eq("0003351000"), eq("CAT_I"),
                eq("ACTIVE"), eq("2250"), eq("Sangam Vihar"), eq(25), eq(50));

        assertTrue(sql.contains("WHERE tenantid = ?"));
        assertTrue(sql.contains("AND connectionno = ?"));
        assertTrue(sql.contains("AND categorycode = ?"));
        assertTrue(sql.contains("AND accountstatus = ?"));
        assertTrue(sql.contains("AND LOWER(zonelocation) = LOWER(?)"));
        assertTrue(sql.contains("AND meterreaderkey = ?"));
        assertTrue(sql.contains("LIMIT ? OFFSET ?"));
    }

    @Test
    void updateUsesLastModifiedTimeAsOptimisticLockValue() {
        MeterAccount account = MeterAccount.builder().tenantId("dl.djb").connectionNo("ACCT-9")
                .categoryCode("CAT_I").accountStatus("INACTIVE")
                .auditDetails(AuditDetails.builder().lastModifiedBy("operator").lastModifiedTime(300L).build())
                .build();
        when(jdbcTemplate.update(eq(queryBuilder.update()), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), eq("CAT_I"), isNull(), isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                eq("INACTIVE"), eq("operator"), eq(300L), eq("dl.djb"), eq("ACCT-9"), eq(200L))).thenReturn(1);

        int updated = dao.update(account, 200L);

        org.junit.jupiter.api.Assertions.assertEquals(1, updated);
        verify(jdbcTemplate).update(eq(queryBuilder.update()), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), eq("CAT_I"), isNull(), isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                eq("INACTIVE"), eq("operator"), eq(300L), eq("dl.djb"), eq("ACCT-9"), eq(200L));
    }


    @Test
    void searchSupportsOldConnectionNumberFilter() {
        MeterAccountSearchRequest criteria = new MeterAccountSearchRequest();
        criteria.setTenantId("dl.djb");
        criteria.setOldConnectionNo("LEGACY-001");

        String sql = queryBuilder.searchBase() + " AND oldconnectionno = ? ORDER BY connectionno ASC LIMIT ? OFFSET ?";
        when(jdbcTemplate.query(eq(sql), eq(rowMapper), eq("dl.djb"), eq("LEGACY-001"), eq(10), eq(0)))
                .thenReturn(Collections.<MeterAccount>emptyList());

        dao.search(criteria, 10, 0);

        verify(jdbcTemplate).query(eq(sql), eq(rowMapper), eq("dl.djb"), eq("LEGACY-001"), eq(10), eq(0));
    }


    @Test
    void createStatementIncludesNullableOldConnectionNumberColumn() {
        String sql = queryBuilder.insert();
        assertTrue(sql.contains("oldconnectionno"));
        assertEquals(22, sql.chars().filter(ch -> ch == '?').count());
    }

    @Test
    void registerIfAbsentUsesTenantConnectionConflictGuard() {
        String sql = queryBuilder.registerIfAbsent();
        assertTrue(sql.contains("ON CONFLICT (tenantid, connectionno) DO NOTHING"));
        assertTrue(sql.contains("INSERT INTO eg_ws_meteraccount"));
    }

    @Test
    void findReturnsNullWhenNoAccountExists() {
        when(jdbcTemplate.query(eq(queryBuilder.findByTenantAndConnectionNo()), eq(rowMapper),
                eq("dl.djb"), eq("missing-account"))).thenReturn(Collections.<MeterAccount>emptyList());

        MeterAccount result = dao.findByTenantAndConnectionNo("dl.djb", "missing-account");

        assertNull(result);
    }
}
