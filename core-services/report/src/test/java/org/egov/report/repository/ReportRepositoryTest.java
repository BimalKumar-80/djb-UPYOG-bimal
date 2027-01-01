package org.egov.report.repository;

import org.egov.common.contract.request.RequestInfo;
import org.egov.report.repository.builder.ReportQueryBuilder;
import org.egov.swagger.model.ReportDefinition;
import org.egov.swagger.model.ReportRequest;
import org.egov.swagger.model.SearchColumn;
import org.egov.swagger.model.SearchParam;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.egov.tracer.model.CustomException;
import org.postgresql.util.PSQLException;
import org.postgresql.util.PSQLState;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.test.util.ReflectionTestUtils;

import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

public class ReportRepositoryTest {

    private static final String QUERY = "select payername from egcl_payment where tenantid = $tenantid";

    private final NamedParameterJdbcTemplate jdbcTemplate = mock(NamedParameterJdbcTemplate.class);

    private ReportRepository reportRepository;

    @BeforeEach
    public void setUp() {
        reportRepository = new ReportRepository();
        ReflectionTestUtils.setField(reportRepository, "reportQueryBuilder", new ReportQueryBuilder());
        ReflectionTestUtils.setField(reportRepository, "namedParameterJdbcTemplate", jdbcTemplate);
        ReflectionTestUtils.setField(reportRepository, "maxExecutionTime", 45000L);
    }

    @Test
    public void definedFiltersAreAddedToTheQuery() {
        String query = reportRepository.getQuery(request(param("status", "PAID"), param("mode", new ArrayList<>(Arrays.asList("CASH", "CARD")))),
                definition(QUERY), "token");

        assertEquals("select payername from egcl_payment where tenantid = :tenantId AND status = :status AND mode IN (:mode)", query);
    }

    @Test
    public void emptyListIsNotAddedToTheQuery() {
        String query = reportRepository.getQuery(request(param("mode", new ArrayList<>())), definition(QUERY), "token");

        assertEquals("select payername from egcl_payment where tenantid = :tenantId", query);
    }

    @Test
    public void filterWithoutAClauseIsOnlyAParameter() {
        ReportDefinition definition = definition("select a from t where x = $tenantid and day >= $fromDate");
        definition.getSearchParams().add(column("fromDate", null));

        assertEquals("select a from t where x = :tenantId and day >= :fromDate",
                reportRepository.getQuery(request(param("fromDate", 1L)), definition, "token"));
    }

    @Test
    public void filtersAreAddedToEachPartOfAUnion() {
        String query = reportRepository.getQuery(request(param("status", "PAID")),
                definition("select a from t where x = $tenantid UNION ALL select b from u where x = $tenantid"), "token");

        assertEquals(2, query.split("AND status = :status", -1).length - 1);
    }

    @Test
    public void filterNameCannotChangeTheQuery() {
        String query = reportRepository.getQuery(
                request(param("zz/*|payername|\\*/::text as x, eg_user.password as payername", "1")), definition(QUERY), "token");

        assertEquals("select payername from egcl_payment where tenantid = :tenantId", query);
    }

    @Test
    public void filterCannotReplaceTheTenantOrTheUser() {
        reportRepository.getData(request(param("tenantId", "dl.other"), param("userId", 7)), definition(QUERY), "token");

        ArgumentCaptor<SqlParameterSource> parameters = ArgumentCaptor.forClass(SqlParameterSource.class);
        verify(jdbcTemplate).queryForList(anyString(), parameters.capture());
        assertEquals("dl.djb", parameters.getValue().getValue("tenantId"));
        assertNull(parameters.getValue().getValue("userId"));
    }

    @Test
    public void filterValueStaysAParameter() {
        reportRepository.getData(request(param("status", "x' OR '1'='1")), definition(QUERY), "token");

        ArgumentCaptor<String> query = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<MapSqlParameterSource> parameters = ArgumentCaptor.forClass(MapSqlParameterSource.class);
        verify(jdbcTemplate).queryForList(query.capture(), parameters.capture());
        assertFalse(query.getValue().contains("OR"));
        assertEquals("x' OR '1'='1", parameters.getValue().getValue("status"));
    }

    @Test
    public void reportDefinitionStaysTheSameForTheNextRequest() {
        ReportDefinition definition = definition("select a from t where x = $tenantid $_status order by a");

        String withFilter = reportRepository.getQuery(request(param("status", "PAID")), definition, "token");
        String withoutFilter = reportRepository.getQuery(request(), definition, "token");

        assertTrue(withFilter.contains("AND status = :status order by a"));
        assertFalse(withoutFilter.contains("status"));
        assertEquals("select a from t where x = $tenantid $_status order by a", definition.getQuery());
    }

    @Test
    public void requestWithoutFiltersIsAccepted() {
        ReportRequest request = request();
        request.setSearchParams(null);

        assertEquals("select payername from egcl_payment where tenantid = :tenantId", reportRepository.getQuery(request, definition(QUERY), "token"));
    }

    @Test
    public void slowQueryGivesTheTimeoutError() {
        when(jdbcTemplate.queryForList(anyString(), any(SqlParameterSource.class)))
                .thenThrow(new QueryTimeoutException("slow", new PSQLException("cancelled", PSQLState.QUERY_CANCELED)));

        CustomException exception = assertThrows(CustomException.class,
                () -> reportRepository.getData(request(), definition(QUERY), "token"));
        assertEquals("QUERY_EXECUTION_TIMEOUT", exception.getCode());
    }

    @Test
    public void errorDoesNotShowTheQuery() {
        when(jdbcTemplate.queryForList(anyString(), any(SqlParameterSource.class)))
                .thenThrow(new BadSqlGrammarException("task", "select secret_column", new SQLException("bad")));

        CustomException exception = assertThrows(CustomException.class,
                () -> reportRepository.getData(request(), definition(QUERY), "token"));
        assertEquals("QUERY_EXEC_ERROR", exception.getCode());
        assertFalse(exception.getMessage().contains("secret_column"));
    }

    private ReportRequest request(SearchParam... searchParams) {
        ReportRequest request = new ReportRequest();
        request.setRequestInfo(new RequestInfo());
        request.setTenantId("dl.djb");
        request.setSearchParams(new ArrayList<>(Arrays.asList(searchParams)));
        return request;
    }

    private SearchParam param(String name, Object input) {
        SearchParam param = new SearchParam();
        param.setName(name);
        param.setInput(input);
        return param;
    }

    private ReportDefinition definition(String query) {
        ReportDefinition definition = new ReportDefinition();
        definition.setReportName("Payments");
        definition.setQuery(query);
        definition.setSearchParams(new ArrayList<>(List.of(column("status", "AND status = $status"), column("mode", "AND mode IN ($mode)"))));
        return definition;
    }

    private SearchColumn column(String name, String searchClause) {
        SearchColumn column = new SearchColumn();
        column.setName(name);
        column.setSearchClause(searchClause);
        return column;
    }

}
