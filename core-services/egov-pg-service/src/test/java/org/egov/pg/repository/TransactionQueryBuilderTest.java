package org.egov.pg.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.egov.pg.web.models.TransactionCriteria;
import org.junit.jupiter.api.Test;

class TransactionQueryBuilderTest {

    private final List<Object> values = new ArrayList<>();

    @Test
    void aCitizenLimitIsAddedToTheOtherConditions() {
        String query = query(TransactionCriteria.builder().txnId("T1").visibleTo("citizen").limit(5).build());

        assertTrue(query.contains("WHERE pg.txn_id = ?  AND (pg.user_uuid = ? OR pg.created_by = ?)"));
        assertEquals(Arrays.asList("T1", "citizen", "citizen", 5), values);
    }

    @Test
    void aCitizenLimitWorksAlone() {
        assertTrue(query(TransactionCriteria.builder().visibleTo("citizen").build())
                .contains("WHERE (pg.user_uuid = ? OR pg.created_by = ?)"));
    }

    @Test
    void thereIsNoLimitForOthers() {
        assertFalse(query(TransactionCriteria.builder().txnId("T1").build()).contains("OR"  + " pg."));
    }

    private String query(TransactionCriteria criteria) {
        return TransactionQueryBuilder.getPaymentSearchQueryByCreatedTimeRange(criteria, values);
    }
}
