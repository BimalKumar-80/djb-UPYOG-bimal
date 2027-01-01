package org.egov.report.repository;

import lombok.extern.slf4j.Slf4j;
import org.egov.report.repository.builder.ReportQueryBuilder;
import org.egov.swagger.model.*;
import org.egov.tracer.model.CustomException;
import org.postgresql.util.PSQLException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.*;
import org.springframework.stereotype.Repository;

import jakarta.annotation.PostConstruct;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Repository
public class ReportRepository {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private NamedParameterJdbcTemplate namedParameterJdbcTemplate;

    @Autowired
    private ReportQueryBuilder reportQueryBuilder;

    @Value("${max.sql.execution.time.millisec:45000}")
    private Long maxExecutionTime;

    @Value(("${report.query.timeout}"))
    public int queryExecutionTimeout;

    @PostConstruct
    private void init(){
        this.namedParameterJdbcTemplate = new NamedParameterJdbcTemplate(this.jdbcTemplate);
        jdbcTemplate.setQueryTimeout(queryExecutionTimeout);
    }

    /**
     * The name of a filter becomes part of the query, so only the filters written in the report definition are used.
     */
    private List<SearchParam> getDefinedSearchParams(ReportRequest reportRequest, ReportDefinition reportDefinition) {
        if (reportRequest.getSearchParams() == null)
            return new ArrayList<>();
        Set<String> definedNames = reportDefinition.getSearchParams().stream().map(SearchColumn::getName).collect(Collectors.toSet());
        List<SearchParam> definedParams = reportRequest.getSearchParams().stream()
                .filter(param -> param != null && definedNames.contains(param.getName())).collect(Collectors.toList());
        if (definedParams.size() < reportRequest.getSearchParams().size())
            log.warn("Report {}: filters which are not in the report definition are ignored", reportDefinition.getReportName());
        return definedParams;
    }

    private Map<String, Object>  getQueryParameters(ReportRequest reportRequest, List<SearchParam> searchParams) {
        Map<String, Object> parameters = new HashMap<String, Object>();
        Long userId = reportRequest.getRequestInfo().getUserInfo() == null ? null : reportRequest.getRequestInfo().getUserInfo().getId();

        parameters.put("tenantId", reportRequest.getTenantId());
        parameters.put("userId",  userId);
        parameters.put("currentTime",  System.currentTimeMillis());

        for (SearchParam param : searchParams) {
            parameters.put(param.getName(), param.getInput());
        }

        return parameters;
    }

    public String getQuery(ReportRequest reportRequest, ReportDefinition reportDefinition, String authToken) {
        List<SearchParam> searchParams = getDefinedSearchParams(reportRequest, reportDefinition);
        Map<String, Object> parameters = getQueryParameters(reportRequest, searchParams);
        String query = reportDefinition.getQuery();
        Long userId = reportRequest.getRequestInfo().getUserInfo() == null ? null : reportRequest.getRequestInfo().getUserInfo().getId();

        for (SearchColumn param: reportDefinition.getSearchParams()){
            String value = "";
            if (parameters.containsKey(param.getName()) && param.getSearchClause() != null) {
                value = param.getSearchClause();
            }

            query = query.replaceAll("\\$_" + param.getName(), value.replace("$","\\$"));
        }

        // The definition is shared by all requests, so the changed query is passed on and not stored in it
        return reportQueryBuilder.buildQuery(searchParams, reportRequest.getTenantId(), reportDefinition, query, authToken, userId);
    }

    public List<Map<String, Object>> getData(ReportRequest reportRequest, ReportDefinition reportDefinition, String authToken) throws CustomException {

        Long startTime = new Date().getTime();
        List<Map<String, Object>> maps = null;

        String query = getQuery(reportRequest, reportDefinition, authToken);
        Map<String, Object> parameters = getQueryParameters(reportRequest, getDefinedSearchParams(reportRequest, reportDefinition));

        MapSqlParameterSource params =  new MapSqlParameterSource(parameters);
        log.debug("final query: {}", query);
        try {

            maps = namedParameterJdbcTemplate.queryForList(query, params);
            // convert 'abc, xyz' -> ['abc','xyz'] to allow decryptions of each entity
            convertStringArraystoListForEncryption(maps, reportDefinition.getSourceColumns());
        } catch (DataAccessResourceFailureException | QueryTimeoutException ex) {
            log.error("Report {}: the query failed or took too long", reportDefinition.getReportName(), ex);
            if (isQueryCancelled(ex)) {
                throw new CustomException("QUERY_EXECUTION_TIMEOUT", "Query failed, as it took more than: "+ (queryExecutionTimeout) + " seconds to execute");
            } else {
                throw ex;
            }
        } catch (Exception e) {
            log.error("Report {}: the query failed", reportDefinition.getReportName(), e);
            throw new CustomException("QUERY_EXEC_ERROR", "Error while executing query");
        }

        Long endTime = new Date().getTime();
        Long totalExecutionTime = endTime - startTime;
        log.info("total query execution time taken in millisecount:" + totalExecutionTime);
        if (endTime - startTime > maxExecutionTime)
            log.error("Report {}: the query is taking time", reportDefinition.getReportName());
        return maps;
    }

    private boolean isQueryCancelled(DataAccessException ex) {
        return ex.getCause() instanceof PSQLException && "57014".equals(((PSQLException) ex.getCause()).getSQLState());
    }


    private void convertStringArraystoListForEncryption(List<Map<String, Object>> maps, List<SourceColumn> columns) {
        HashSet<String> arrayColumns = new HashSet<>();
        for (SourceColumn sourceColumn : columns) {
            if (sourceColumn.getType().toString().equals("stringarray")) {
                arrayColumns.add(sourceColumn.getName());
            }
        }
        for (Map<String, Object> fieldValueMap : maps) {
            for (String key : fieldValueMap.keySet()) {
                if (arrayColumns.contains(key)) {
                    if (fieldValueMap.get(key) == null)
                        continue;
                    String values[] = String.valueOf(fieldValueMap.get(key)).split(",");
                    List<String> valueList = Arrays.asList(values).stream().map(value -> value.trim()).collect(Collectors.toList());
                    fieldValueMap.put(key, valueList);
                }
            }
        }
    }
}
