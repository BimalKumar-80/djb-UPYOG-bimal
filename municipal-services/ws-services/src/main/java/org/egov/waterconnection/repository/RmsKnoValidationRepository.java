package org.egov.waterconnection.repository;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.exception.InvalidTenantIdException;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.egov.tracer.model.CustomException;
import org.postgresql.util.PGobject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Persists DJB RMS KNO validation history and reads existing UPYOG connection status.
 * Queries are schema-aware for multi-state deployments.
 */
@Slf4j
@Repository
public class RmsKnoValidationRepository {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private MultiStateInstanceUtil multiStateInstanceUtil;

    @Data
    @Builder
    @AllArgsConstructor
    public static class ExistingConnectionStatus {
        private String status;
        private String applicationStatus;
        private String applicationNo;
    }

    @Data
    @Builder
    @AllArgsConstructor
    public static class ValidationRecord {
        private String id;
        private String tenantId;
        private String oldKno;
        private String premiseId;
        private String knoFlag;
        private String nonPaymentFlag;
        private Boolean hasPendingDue;
        private String rmsStatus;
        private String existingConnStatus;
        private String existingAppStatus;
        private String applicationNo;
        private String wholeName;
        private String address;
        private String category;
        private Boolean billjjrcolony;
        private String premjjrColony;
        private String rawResponseJson;
        private String userUuid;
        private Long timestamp;
    }

    /**
     * Fetches the latest existing connection status from eg_ws_connection matching
     * either connectionno or oldconnectionno. Returns null if no match exists.
     */
    public ExistingConnectionStatus findExistingConnectionStatus(String tenantId, String kno) {
        String sql = schemaSql(
                "SELECT status, applicationstatus, applicationno FROM {schema}.eg_ws_connection " +
                "WHERE tenantid = ? AND (connectionno = ? OR oldconnectionno = ?) " +
                "ORDER BY COALESCE(isoldapplication, FALSE) ASC, lastmodifiedtime DESC NULLS LAST " +
                "LIMIT 1",
                tenantId);

        List<ExistingConnectionStatus> rows = jdbcTemplate.query(
                sql,
                (rs, rowNum) -> ExistingConnectionStatus.builder()
                        .status(rs.getString("status"))
                        .applicationStatus(rs.getString("applicationstatus"))
                        .applicationNo(rs.getString("applicationno"))
                        .build(),
                tenantId, kno, kno);

        return rows.isEmpty() ? null : rows.get(0);
    }

    /**
     * Upserts a valid RMS KNO record into {schema}.eg_ws_rms_kno_validation without requiring
     * a UNIQUE constraint for ON CONFLICT: updates existing row(s) matching (tenantid, old_kno)
     * first (preserving original id, createdby, createdtime); inserts only if none exist.
     * Returns the persisted row id.
     */
    public String saveValidationRecord(ValidationRecord record) {
        PGobject rawJsonObject = null;
        if (record.getRawResponseJson() != null) {
            try {
                rawJsonObject = new PGobject();
                rawJsonObject.setType("jsonb");
                rawJsonObject.setValue(record.getRawResponseJson());
            } catch (Exception e) {
                log.warn("Unable to serialize raw RMS response to JSONB for KNO {}: {}",
                        record.getOldKno(), e.getMessage());
                rawJsonObject = null;
            }
        }

        long now = record.getTimestamp() != null ? record.getTimestamp() : System.currentTimeMillis();
        String actor = record.getUserUuid() != null ? record.getUserUuid() : "SYSTEM";

        String tenantId = truncate(record.getTenantId(), 250);
        String oldKno = truncate(record.getOldKno(), 64);
        String premiseId = truncate(record.getPremiseId(), 64);
        String knoFlag = truncate(record.getKnoFlag(), 64);
        String nonPaymentFlag = truncate(record.getNonPaymentFlag(), 64);
        String rmsStatus = truncate(record.getRmsStatus(), 64);
        String existingConnStatus = truncate(record.getExistingConnStatus(), 64);
        String existingAppStatus = truncate(record.getExistingAppStatus(), 256);
        String applicationNo = truncate(record.getApplicationNo(), 64);
        String wholeName = truncate(record.getWholeName(), 256);
        String address = truncate(record.getAddress(), 1024);
        String category = truncate(record.getCategory(), 64);
        String premjjrColony = truncate(record.getPremjjrColony(), 16);
        String truncatedActor = truncate(actor, 64);

        // 1. Update existing row if this (tenantid, old_kno) is already present
        String updateSql = schemaSql(
                "UPDATE {schema}.eg_ws_rms_kno_validation SET " +
                "premise_id           = COALESCE(?, premise_id), " +
                "kno_flag             = ?, " +
                "non_payment_flag     = ?, " +
                "has_pending_due      = ?, " +
                "rms_status           = ?, " +
                "existing_conn_status = ?, " +
                "existing_app_status  = ?, " +
                "applicationno        = COALESCE(?, applicationno), " +
                "whole_name           = COALESCE(?, whole_name), " +
                "address              = COALESCE(?, address), " +
                "category             = COALESCE(?, category), " +
                "bill_jjr_colony      = ?, " +
                "prem_jjr_colony      = COALESCE(?, prem_jjr_colony), " +
                "raw_response         = ?, " +
                "lastmodifiedby       = ?, " +
                "lastmodifiedtime     = ? " +
                "WHERE tenantid = ? AND old_kno = ? " +
                "RETURNING id",
                record.getTenantId());

        List<String> updatedIds = jdbcTemplate.query(
                updateSql,
                (rs, rowNum) -> rs.getString("id"),
                premiseId,
                knoFlag,
                nonPaymentFlag,
                record.getHasPendingDue(),
                rmsStatus,
                existingConnStatus,
                existingAppStatus,
                applicationNo,
                wholeName,
                address,
                category,
                record.getBilljjrcolony(),
                premjjrColony,
                rawJsonObject,
                truncatedActor,
                now,
                tenantId,
                oldKno);

        if (!updatedIds.isEmpty()) {
            String existingId = updatedIds.get(0);
            log.info("Updated existing RMS KNO validation record id={} for oldKno={} rmsStatus={}",
                    existingId, oldKno, rmsStatus);
            return existingId;
        }

        // 2. Insert new row when (tenantid, old_kno) does not yet exist
        String insertSql = schemaSql(
                "INSERT INTO {schema}.eg_ws_rms_kno_validation " +
                "(id, tenantid, old_kno, premise_id, kno_flag, non_payment_flag, has_pending_due, " +
                "rms_status, existing_conn_status, existing_app_status, applicationno, whole_name, " +
                "address, category, bill_jjr_colony, prem_jjr_colony, raw_response, " +
                "createdby, createdtime, lastmodifiedby, lastmodifiedtime) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                record.getTenantId());

        jdbcTemplate.update(
                insertSql,
                record.getId(),
                tenantId,
                oldKno,
                premiseId,
                knoFlag,
                nonPaymentFlag,
                record.getHasPendingDue(),
                rmsStatus,
                existingConnStatus,
                existingAppStatus,
                applicationNo,
                wholeName,
                address,
                category,
                record.getBilljjrcolony(),
                premjjrColony,
                rawJsonObject,
                truncatedActor,
                now,
                truncatedActor,
                now);

        log.info("Inserted new RMS KNO validation record id={} for oldKno={} rmsStatus={}",
                record.getId(), oldKno, rmsStatus);
        return record.getId();
    }

    private String schemaSql(String sql, String tenantId) {
        try {
            return multiStateInstanceUtil.replaceSchemaPlaceholder(sql, tenantId);
        } catch (InvalidTenantIdException e) {
            throw new CustomException("WS_RMS_KNO_SCHEMA_ERROR",
                    "Unable to resolve database schema for RMS KNO validation: " + e.getMessage());
        }
    }

    private String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }
}
