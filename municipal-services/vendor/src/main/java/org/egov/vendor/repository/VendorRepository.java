package org.egov.vendor.repository;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.egov.tracer.model.CustomException;
import org.egov.vendor.config.VendorConfiguration;
import org.egov.vendor.driver.web.model.Driver;
import org.egov.vendor.driver.web.model.DriverRequest;
import org.egov.vendor.producer.Producer;
import org.egov.vendor.repository.querybuilder.VendorQueryBuilder;
import org.egov.vendor.repository.rowmapper.VendorRowMapper;
import org.egov.vendor.web.model.Vendor;
import org.egov.vendor.web.model.VendorRequest;
import org.egov.vendor.web.model.VendorResponse;
import org.egov.vendor.web.model.VendorSearchCriteria;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.SingleColumnRowMapper;
import org.springframework.stereotype.Repository;

import lombok.extern.slf4j.Slf4j;
import org.springframework.util.CollectionUtils;

@Repository
@Slf4j
public class VendorRepository {

	@Autowired
	private Producer producer;

	@Autowired
	private VendorConfiguration configuration;

	@Autowired
	private VendorQueryBuilder vendorQueryBuilder;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private VendorRowMapper vendorrowMapper;

	public void save(VendorRequest vendorRequest) {
		producer.push(configuration.getSaveTopic(), vendorRequest);
	}

	public void update(VendorRequest vendorRequest) {
		producer.push(configuration.getUpdateTopic(), vendorRequest);
	}


	public void updateVendorDriver(VendorRequest vendorRequest) {
		producer.push(configuration.getSaveVendorDriverMappingTopic(), vendorRequest);
	}


	public void updateVendorVehicleDriver(VendorRequest vendorRequest) {
		producer.push(configuration.getSaveVendorVehicleDriverTopic(), vendorRequest);
	}
	private static final String INSERT_VENDOR_DRIVER_HISTORY =
			"INSERT INTO eg_vendor_driver_history " +
					"(id, vendor_id, driver_id, vendordriverstatus, createdby, createdtime, lastmodifiedby, lastmodifiedtime) " +
					"SELECT ?, vendor_id, driver_id, vendordriverstatus, ?, ?, ?, ? " +
					"FROM eg_vendor_driver " +
					"WHERE driver_id = ?";


	private static final String CHECK_VENDOR_DRIVER_MAPPING =
			"SELECT COUNT(*) FROM eg_vendor_driver WHERE driver_id = ?";


	private static final String DELETE_VENDOR_DRIVER_MAPPING =
			"DELETE FROM eg_vendor_driver WHERE driver_id = ?";


	private static final String INSERT_VENDOR_DRIVER_MAPPING =
			"INSERT INTO eg_vendor_driver(vendor_id, driver_id, vendordriverstatus) " +
					"VALUES (?, ?, ?)";

	private static final String GET_VENDOR_BY_DRIVER =
			"SELECT vendor_id FROM eg_vendor_driver WHERE driver_id = ?";

	public boolean  updateVendorDriverHistory(VendorRequest vendorRequest) {

		boolean mappingDeleted = false;
		Vendor vendor = vendorRequest.getVendor();
		if (vendor == null || CollectionUtils.isEmpty(vendor.getDrivers())) {
			return false;
		}

		for (Driver driver : vendor.getDrivers()) {
			if (driver == null || driver.getId() == null) {
				continue;
			}

			String existingVendorId = null;

			try {
				existingVendorId = jdbcTemplate.queryForObject(
						GET_VENDOR_BY_DRIVER,
						String.class,
						driver.getId()
				);
			} catch (EmptyResultDataAccessException e) {
				existingVendorId = null;
			}

			// No existing mapping, no history/delete needed
			if (existingVendorId == null) {
				continue;
			}

			// Same vendor already mapped, no history/delete/insert needed
			if (existingVendorId.equals(vendor.getId())) {
				continue;
			}

			// Different vendor mapped, save old mapping in history
			jdbcTemplate.update(
					INSERT_VENDOR_DRIVER_HISTORY,
					UUID.randomUUID().toString(),
					vendor.getAuditDetails().getCreatedBy(),
					vendor.getAuditDetails().getCreatedTime(),
					vendor.getAuditDetails().getLastModifiedBy(),
					vendor.getAuditDetails().getLastModifiedTime(),
					driver.getId()
			);

			// Delete old mapping
			jdbcTemplate.update(
					DELETE_VENDOR_DRIVER_MAPPING,
					driver.getId()
			);

			mappingDeleted = true;
		}
		return mappingDeleted;
}

	public VendorResponse getVendorData(VendorSearchCriteria criteria) {
		List<Object> preparedStmtList = new ArrayList<>();
		// Get Data
		String query = vendorQueryBuilder.getVendorSearchQuery(criteria, preparedStmtList);
		List<Vendor> vendors = jdbcTemplate.query(query, preparedStmtList.toArray(), vendorrowMapper);

		// Get Accurate Count
		List<Object> countPreparedStmtList = new ArrayList<>();
		String countQuery = vendorQueryBuilder.getSearchCountQuery(criteria, countPreparedStmtList);
		Integer totalCount = jdbcTemplate.queryForObject(countQuery, countPreparedStmtList.toArray(), Integer.class);

		return VendorResponse.builder()
				.vendor(vendors)
				.totalCount(totalCount)
				.build();
	}
	public List<String> getDrivers(String id, String status) {
		List<String> ids = null;
		List<Object> preparedStmtList = new ArrayList<>();
		preparedStmtList.add(id);
		preparedStmtList.add(status);
		ids = jdbcTemplate.queryForList(vendorQueryBuilder.getDriverSearchQuery(), preparedStmtList.toArray(),
				String.class);
		return ids;
	}

	public List<String> getVehicles(String id, String status) {
		List<String> ids = null;
		List<Object> preparedStmtList = new ArrayList<>();
		preparedStmtList.add(id);
		preparedStmtList.add(status);
		ids = jdbcTemplate.queryForList(vendorQueryBuilder.getVehicleSearchQuery(), preparedStmtList.toArray(),
				String.class);
		return ids;
	}

	public List<String> getVendorWithVehicles(VendorSearchCriteria vendorSearchCriteria) {
		List<String> vendorIds = null;
		List<Object> preparedStmtList = new ArrayList<>();
		vendorIds = jdbcTemplate.queryForList(
				vendorQueryBuilder.vendorsForVehicles(vendorSearchCriteria, preparedStmtList),
				preparedStmtList.toArray(), String.class);
		return vendorIds;
	}



	public List<String> getVendorWithDrivers(VendorSearchCriteria vendorSearchCriteria) {
		List<String> vendorIds = null;
		List<Object> preparedStmtList = new ArrayList<>();
		vendorIds = jdbcTemplate.queryForList(
				vendorQueryBuilder.vendorsForDrivers(vendorSearchCriteria, preparedStmtList),
				preparedStmtList.toArray(), String.class);
		return vendorIds;
	}

	public List<String> fetchVendorIds(@Valid VendorSearchCriteria criteria) {
		List<Object> preparedStmtList = new ArrayList<>();
		preparedStmtList.add(criteria.getOffset());
		preparedStmtList.add(criteria.getLimit());
		return jdbcTemplate.query("SELECT id from eg_vendor ORDER BY createdtime offset " + " ? " + "limit ? ",
				preparedStmtList.toArray(), new SingleColumnRowMapper<>(String.class));
	}

	public List<Vendor> getVendorPlainSearch(VendorSearchCriteria criteria) {

		if (criteria.getIds() == null || criteria.getIds().isEmpty())
			throw new CustomException("PLAIN_SEARCH_ERROR", "Search only allowed by ids!");

		List<Object> preparedStmtList = new ArrayList<>();
		String query = vendorQueryBuilder.getVendorLikeQuery(criteria, preparedStmtList);
		log.info("Query: " + query);
		log.info("PS: " + preparedStmtList);
		return jdbcTemplate.query(query, preparedStmtList.toArray(), vendorrowMapper);
	}

	public int getExistingVenodrsCount(List<String> ownerIdList) {
		List<Object> preparedStmtList = new ArrayList<>();

		String query = vendorQueryBuilder.getvendorCount(ownerIdList, preparedStmtList);

		return jdbcTemplate.queryForObject(query, preparedStmtList.toArray(), Integer.class);

	}

}
