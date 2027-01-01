package org.egov.inbox.service;

import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.inbox.config.InboxConfiguration;
import org.egov.inbox.repository.ServiceRequestRepository;
import org.egov.inbox.web.model.RequestInfoWrapper;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.ObjectUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.extern.slf4j.Slf4j;

/**
 * Zones of an officer, as set in HRMS. An officer sees only the water applications of these zones.
 */
@Slf4j
@Service
public class EmployeeZoneService {

	@Autowired
	private InboxConfiguration config;

	@Autowired
	private ServiceRequestRepository serviceRequestRepository;

	@Autowired
	private ObjectMapper mapper;

	/**
	 * Empty means no zone filter: the user is not an employee, is a superuser, or has no zone in HRMS while
	 * employee.zone.required is false.
	 *
	 * @throws CustomException when HRMS cannot tell the zones, so that the officer does not see all zones instead
	 */
	public List<String> getEmployeeZones(RequestInfo requestInfo, String tenantId) {
		if (requestInfo == null || requestInfo.getUserInfo() == null)
			return List.of();
		User user = requestInfo.getUserInfo();
		if (!"EMPLOYEE".equalsIgnoreCase(user.getType()) || isSuperUser(user))
			return List.of();

		List<String> zones;
		try {
			List<Map<String, Object>> employees = search("uuids", user.getUuid(), user, tenantId, requestInfo);
			if (employees.isEmpty() && !ObjectUtils.isEmpty(user.getUserName()))
				employees = search("codes", user.getUserName(), user, tenantId, requestInfo);
			zones = employees.stream().flatMap(employee -> list(employee.get("jurisdictions")).stream())
					.filter(area -> area.get("isActive") == null || Boolean.TRUE.equals(area.get("isActive")))
					.map(area -> normalizeZone((String) area.get("zone"))).filter(zone -> !ObjectUtils.isEmpty(zone))
					.distinct().toList();
		} catch (Exception e) {
			log.error("Error fetching employee zones from HRMS: ", e);
			throw new CustomException("EMPLOYEE_ZONE_NOT_AVAILABLE",
					"Your zone could not be checked because the employee service is not answering, please try again");
		}
		if (zones.isEmpty()) {
			log.warn("Employee {} has no active zone in HRMS", user.getUuid());
			if (config.isEmployeeZoneRequired())
				throw new CustomException("EMPLOYEE_ZONE_MISSING",
						"No zone is set for you in the employee details, please contact your administrator");
		}
		return zones;
	}

	/** ZRO-1, zro 1 and 1 are the same zone */
	static String normalizeZone(String zone) {
		return zone == null ? null : zone.toUpperCase().replace("ZRO", "").replaceAll("[^A-Z0-9]", "");
	}

	private static boolean isSuperUser(User user) {
		return user.getRoles() != null
				&& user.getRoles().stream().anyMatch(role -> "SUPERUSER".equalsIgnoreCase(role.getCode()));
	}

	private List<Map<String, Object>> search(String field, String value, User user, String tenantId,
			RequestInfo requestInfo) {
		StringBuilder url = new StringBuilder(config.getHrmsHost()).append(config.getHrmsSearchEndpoint()).append("?")
				.append(field).append("=").append(value);
		String tenant = ObjectUtils.isEmpty(tenantId) ? user.getTenantId() : tenantId;
		if (!ObjectUtils.isEmpty(tenant))
			url.append("&tenantId=").append(tenant);
		Object response = serviceRequestRepository.fetchResult(url,
				RequestInfoWrapper.builder().requestInfo(requestInfo).build());
		return response == null ? List.of() : list(mapper.convertValue(response, Map.class).get("Employees"));
	}

	@SuppressWarnings("unchecked")
	private static List<Map<String, Object>> list(Object value) {
		return Objects.requireNonNullElse((List<Map<String, Object>>) value, List.of());
	}
}
