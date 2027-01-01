package org.egov.common.persistence.repository;

import org.egov.common.domain.exception.InvalidDataException;
import org.egov.egf.master.persistence.entity.FinancialYearEntity;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Duration;
import java.util.Date;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

public class JdbcRepositoryFieldTest {

    private final JdbcRepository repository = new JdbcRepository() {
    };

    @Test
    public void readsAFieldOfTheEntity() {
        Date date = new Date();
        FinancialYearEntity entity = FinancialYearEntity.builder().startingDate(date).build();

        assertEquals(date, JdbcRepository.getValue(JdbcRepository.getField(entity, "startingDate"), entity));
    }

    @Test
    public void anUnknownFieldGivesAnErrorAndDoesNotRunForEver() {
        FinancialYearEntity entity = new FinancialYearEntity();

        assertTimeoutPreemptively(Duration.ofSeconds(5), () -> assertThrows(IllegalArgumentException.class,
                () -> JdbcRepository.getValue(JdbcRepository.getField(entity, "startingdate"), entity)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"id", "id asc", "id DESC", "id,finYearRange desc"})
    public void sortByAcceptsFieldsWithADirection(String sortBy) {
        assertDoesNotThrow(() -> repository.validateSortByOrder(sortBy));
    }

    @ParameterizedTest
    @ValueSource(strings = {"id up", "id limit 1 desc", "id; select 1 desc", "id (select 1) asc"})
    public void sortByRefusesAnyOtherText(String sortBy) {
        assertThrows(InvalidDataException.class, () -> repository.validateSortByOrder(sortBy));
    }
}
