package org.egov.wscalculation.djbmonthlybilling.repository;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class MeterAccountActivationDaoImpl implements MeterAccountActivationDao {

    private final JdbcTemplate jdbcTemplate;

    public MeterAccountActivationDaoImpl(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public Long findActivationDate(String tenantId, String connectionNo) {
        String sql = "SELECT accountactivationdate FROM eg_ws_meteraccount "
                + "WHERE tenantid = ? AND connectionno = ? LIMIT 1";

        List<Long> dates = jdbcTemplate.query(sql, (rs, rowNum) -> {
            long value = rs.getLong("accountactivationdate");
            return rs.wasNull() ? null : Long.valueOf(value);
        }, tenantId, connectionNo);

        return dates.isEmpty() ? null : dates.get(0);
    }
}
