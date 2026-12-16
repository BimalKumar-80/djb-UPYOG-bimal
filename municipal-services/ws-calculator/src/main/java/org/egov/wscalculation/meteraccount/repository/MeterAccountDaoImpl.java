package org.egov.wscalculation.meteraccount.repository;

import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.repository.rowmapper.MeterAccountRowMapper;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountSearchRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

@Repository
public class MeterAccountDaoImpl implements MeterAccountDao {

    private final JdbcTemplate jdbcTemplate;
    private final MeterAccountQueryBuilder queryBuilder;
    private final MeterAccountRowMapper rowMapper;
    private final ObjectMapper objectMapper;

    public MeterAccountDaoImpl(JdbcTemplate jdbcTemplate, MeterAccountQueryBuilder queryBuilder,
            MeterAccountRowMapper rowMapper, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.queryBuilder = queryBuilder;
        this.rowMapper = rowMapper;
        this.objectMapper = objectMapper;
    }

    @Override
    public int create(MeterAccount account) {
        return jdbcTemplate.update(queryBuilder.insert(), account.getId(), account.getTenantId(),
                account.getConnectionNo(), account.getOldConnectionNo(), account.getConsumerUuid(), account.getConsumerEmail(),
                account.getConsumerName(), account.getConsumerAddress(), account.getCategoryCode(), account.getMobileNumber(), account.getMeterNumber(),
                account.getMeterModel(), account.getMeterInstallationDate(), account.getAccountActivationDate(),
                account.getZoneLocation(), account.getMeterReaderKey(), account.getAccountStatus(),
                serializeBillingProfile(account), account.getAuditDetails().getCreatedBy(), account.getAuditDetails().getCreatedTime(),
                account.getAuditDetails().getLastModifiedBy(), account.getAuditDetails().getLastModifiedTime());
    }

    @Override
    public int registerIfAbsent(MeterAccount account) {
        return jdbcTemplate.update(queryBuilder.registerIfAbsent(), account.getId(), account.getTenantId(),
                account.getConnectionNo(), account.getOldConnectionNo(), account.getConsumerUuid(), account.getConsumerEmail(),
                account.getConsumerName(), account.getConsumerAddress(), account.getCategoryCode(), account.getMobileNumber(), account.getMeterNumber(),
                account.getMeterModel(), account.getMeterInstallationDate(), account.getAccountActivationDate(),
                account.getZoneLocation(), account.getMeterReaderKey(), account.getAccountStatus(),
                serializeBillingProfile(account), account.getAuditDetails().getCreatedBy(), account.getAuditDetails().getCreatedTime(),
                account.getAuditDetails().getLastModifiedBy(), account.getAuditDetails().getLastModifiedTime());
    }

    @Override
    public int update(MeterAccount account, Long expectedLastModifiedTime) {
        return jdbcTemplate.update(queryBuilder.update(), account.getConsumerName(), account.getConsumerAddress(),
                account.getConsumerUuid(), account.getConsumerEmail(), serializeBillingProfile(account), account.getOldConnectionNo(), account.getCategoryCode(), account.getMobileNumber(), account.getMeterNumber(), account.getMeterModel(),
                account.getMeterInstallationDate(), account.getAccountActivationDate(), account.getZoneLocation(),
                account.getMeterReaderKey(), account.getAccountStatus(), account.getAuditDetails().getLastModifiedBy(),
                account.getAuditDetails().getLastModifiedTime(), account.getTenantId(), account.getConnectionNo(),
                expectedLastModifiedTime);
    }

    @Override
    public MeterAccount findByTenantAndConnectionNo(String tenantId, String connectionNo) {
        List<MeterAccount> accounts = jdbcTemplate.query(queryBuilder.findByTenantAndConnectionNo(), rowMapper,
                tenantId, connectionNo);
        return accounts.isEmpty() ? null : accounts.get(0);
    }

    @Override
    public List<MeterAccount> search(MeterAccountSearchRequest criteria, int limit, int offset) {
        QueryParts query = buildSearchQuery(criteria);
        query.sql.append(" ORDER BY connectionno ASC LIMIT ? OFFSET ?");
        query.arguments.add(limit);
        query.arguments.add(offset);
        return jdbcTemplate.query(query.sql.toString(), rowMapper, query.arguments.toArray());
    }

    @Override
    public long count(MeterAccountSearchRequest criteria) {
        QueryParts query = buildCountQuery(criteria);
        Long count = jdbcTemplate.queryForObject(query.sql.toString(), Long.class, query.arguments.toArray());
        return count == null ? 0L : count.longValue();
    }

    private QueryParts buildSearchQuery(MeterAccountSearchRequest criteria) {
        QueryParts query = new QueryParts(queryBuilder.searchBase(), criteria.getTenantId());
        appendFilters(query, criteria);
        return query;
    }

    private QueryParts buildCountQuery(MeterAccountSearchRequest criteria) {
        QueryParts query = new QueryParts(queryBuilder.countBase(), criteria.getTenantId());
        appendFilters(query, criteria);
        return query;
    }

    private void appendFilters(QueryParts query, MeterAccountSearchRequest criteria) {
        if (StringUtils.hasText(criteria.getConnectionNo())) {
            query.sql.append(" AND connectionno = ?");
            query.arguments.add(criteria.getConnectionNo().trim());
        }
        if (StringUtils.hasText(criteria.getOldConnectionNo())) {
            query.sql.append(" AND oldconnectionno = ?");
            query.arguments.add(criteria.getOldConnectionNo().trim());
        }
        if (StringUtils.hasText(criteria.getCategoryCode())) {
            query.sql.append(" AND categorycode = ?");
            query.arguments.add(criteria.getCategoryCode().trim());
        }
        if (StringUtils.hasText(criteria.getAccountStatus())) {
            query.sql.append(" AND accountstatus = ?");
            query.arguments.add(criteria.getAccountStatus().trim());
        }
        if (StringUtils.hasText(criteria.getMeterNumber())) {
            query.sql.append(" AND meternumber = ?");
            query.arguments.add(criteria.getMeterNumber().trim());
        }
        if (StringUtils.hasText(criteria.getMeterReaderKey())) {
            query.sql.append(" AND meterreaderkey = ?");
            query.arguments.add(criteria.getMeterReaderKey().trim());
        }
        if (StringUtils.hasText(criteria.getZoneLocation())) {
            query.sql.append(" AND LOWER(zonelocation) = LOWER(?)");
            query.arguments.add(criteria.getZoneLocation().trim());
        }
        if (StringUtils.hasText(criteria.getConsumerName())) {
            query.sql.append(" AND LOWER(consumername) LIKE LOWER(?)");
            query.arguments.add("%" + criteria.getConsumerName().trim() + "%");
        }
    }

    private String serializeBillingProfile(MeterAccount account) {
        if (account == null || account.getBillingProfile() == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(account.getBillingProfile());
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException("Unable to serialize Meter Account billingProfile", exception);
        }
    }

    private static class QueryParts {
        private final StringBuilder sql;
        private final List<Object> arguments = new ArrayList<>();

        private QueryParts(String baseSql, String tenantId) {
            this.sql = new StringBuilder(baseSql);
            this.arguments.add(tenantId);
        }
    }
}
