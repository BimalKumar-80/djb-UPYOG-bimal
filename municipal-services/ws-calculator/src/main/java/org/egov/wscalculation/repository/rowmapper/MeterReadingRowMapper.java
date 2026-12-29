package org.egov.wscalculation.repository.rowmapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.egov.wscalculation.web.models.AuditDetails;
import org.egov.wscalculation.web.models.MeterReading;
import org.egov.wscalculation.web.models.MeterReading.MeterStatusEnum;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.stereotype.Component;

@Component
public class MeterReadingRowMapper implements ResultSetExtractor<List<MeterReading>> {

	@Autowired
	private ObjectMapper objectMapper;

	@Override
	public List<MeterReading> extractData(ResultSet rs) throws SQLException, DataAccessException {
		List<MeterReading> meterReadingLists = new ArrayList<>();
		
		while (rs.next()) {
			MeterReading meterReading = new MeterReading();
			meterReading.setId(rs.getString("id"));
			meterReading.setConnectionNo(rs.getString("connectionId"));
			meterReading.setBillingPeriod(rs.getString("billingPeriod"));
			double currentReading = rs.getDouble("currentReading");
			meterReading.setCurrentReading(rs.wasNull() ? null : currentReading);
			meterReading.setCurrentReadingDate(rs.getLong("currentReadingDate"));
			meterReading.setLastReading(rs.getDouble("lastReading"));
			meterReading.setLastReadingDate(rs.getLong("lastReadingDate"));
			meterReading.setMeterStatus(MeterStatusEnum.fromValue(rs.getString("meterStatus")));
			meterReading.setReadingQualityCode(rs.getString("mr_readingQualityCode"));
			double consumption = rs.getDouble("mr_consumption");
			meterReading.setConsumption(rs.wasNull() ? null : consumption);
			meterReading.setBillingCycleId(rs.getString("mr_billingCycleId"));
			meterReading.setStatus(rs.getString("mr_billingCycleStatus"));
			meterReading.setTenantId(rs.getString("tenantid"));
			meterReading.setConsumerStatus(rs.getString("mr_consumerStatus"));
			double latitude = rs.getDouble("mr_latitude");
			meterReading.setLat(rs.wasNull() ? null : latitude);
			double longitude = rs.getDouble("mr_longitude");
			meterReading.setLon(rs.wasNull() ? null : longitude);
			meterReading.setReqNo(rs.getString("mr_reqNo"));
			meterReading.setEditReason(rs.getString("mr_editReason"));
			meterReading.setBillRound(rs.getString("mr_billRound"));
			short billRoundStartDay = rs.getShort("mr_billRoundStartDay");
			meterReading.setBillRoundStartDay(rs.wasNull() ? null : billRoundStartDay);
			String fileDetails = rs.getString("mr_fileDetails");
			if (fileDetails != null) {
				try {
					meterReading.setFileDetails(objectMapper.readValue(fileDetails,
							new TypeReference<Map<String, Object>>() { }));
				} catch (Exception exception) {
					throw new SQLException("Unable to parse meter-reading fileDetails JSON", exception);
				}
			}
			AuditDetails auditdetails = AuditDetails.builder().createdBy(rs.getString("mr_createdBy"))
					.createdTime(rs.getLong("mr_createdTime")).lastModifiedBy(rs.getString("mr_lastModifiedBy"))
					.lastModifiedTime(rs.getLong("mr_lastModifiedTime")).build();
			meterReading.setAuditDetails(auditdetails);
			meterReadingLists.add(meterReading);
		}
		return meterReadingLists;
	}
}
