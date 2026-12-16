package org.egov.wscalculation.meteraccount.repository.rowmapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.io.IOException;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.wscalculation.meteraccount.model.MeterAccountBillingProfile;

import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.web.models.AuditDetails;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

@Component
public class MeterAccountRowMapper implements RowMapper<MeterAccount> {

    private final ObjectMapper objectMapper;

    public MeterAccountRowMapper(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public MeterAccount mapRow(ResultSet rs, int rowNum) throws SQLException {
        AuditDetails auditDetails = AuditDetails.builder()
                .createdBy(rs.getString("createdby"))
                .createdTime(nullableLong(rs, "createdtime"))
                .lastModifiedBy(rs.getString("lastmodifiedby"))
                .lastModifiedTime(nullableLong(rs, "lastmodifiedtime"))
                .build();

        return MeterAccount.builder()
                .id(rs.getString("id"))
                .tenantId(rs.getString("tenantid"))
                .connectionNo(rs.getString("connectionno"))
                .oldConnectionNo(rs.getString("oldconnectionno"))
                .consumerUuid(rs.getString("consumeruuid"))
                .consumerEmail(rs.getString("consumeremail"))
                .consumerName(rs.getString("consumername"))
                .consumerAddress(rs.getString("consumeraddress"))
                .categoryCode(rs.getString("categorycode"))
                .mobileNumber(rs.getString("mobilenumber"))
                .meterNumber(rs.getString("meternumber"))
                .meterModel(rs.getString("metermodel"))
                .meterInstallationDate(nullableLong(rs, "meterinstallationdate"))
                .accountActivationDate(nullableLong(rs, "accountactivationdate"))
                .zoneLocation(rs.getString("zonelocation"))
                .meterReaderKey(rs.getString("meterreaderkey"))
                .accountStatus(rs.getString("accountstatus"))
                .billingProfile(readBillingProfile(rs.getString("billingprofile")))
                .auditDetails(auditDetails)
                .build();
    }

    private MeterAccountBillingProfile readBillingProfile(String json) throws SQLException {
        if (json == null || json.trim().isEmpty()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, MeterAccountBillingProfile.class);
        } catch (IOException exception) {
            throw new SQLException("Unable to deserialize eg_ws_meteraccount.billingprofile", exception);
        }
    }

    private Long nullableLong(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
        return rs.wasNull() ? null : value;
    }
}
