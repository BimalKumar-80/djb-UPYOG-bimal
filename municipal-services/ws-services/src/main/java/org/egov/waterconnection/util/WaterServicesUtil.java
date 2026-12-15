package org.egov.waterconnection.util;

import com.fasterxml.jackson.databind.ObjectMapper;
import net.minidev.json.JSONObject;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.mdms.model.MasterDetail;
import org.egov.mdms.model.MdmsCriteria;
import org.egov.mdms.model.MdmsCriteriaReq;
import org.egov.mdms.model.ModuleDetail;
import org.egov.tracer.model.CustomException;
import org.egov.waterconnection.config.WSConfiguration;
import org.egov.waterconnection.constants.WCConstants;
import org.egov.waterconnection.repository.ServiceRequestRepository;
import org.egov.waterconnection.web.models.*;
import org.egov.waterconnection.web.models.workflow.BusinessService;
import org.egov.waterconnection.workflow.WorkflowService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;
import org.springframework.util.StringUtils;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Component
public class WaterServicesUtil {

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private WSConfiguration config;

	private ServiceRequestRepository serviceRequestRepository;

	@Value("${egov.property.service.host}")
	private String propertyHost;

	@Value("${egov.property.createendpoint}")
	private String createPropertyEndPoint;

	@Value("${egov.property.searchendpoint}")
	private String searchPropertyEndPoint;


	@Autowired
	public WaterServicesUtil(ServiceRequestRepository serviceRequestRepository) {
		this.serviceRequestRepository = serviceRequestRepository;

	}
	@Autowired
	private WorkflowService workflowService;

	private String tenantId = "tenantId=";
	private String mobileNumber = "mobileNumber=";
	private String propertyIds = "propertyIds=";
	private String uuids = "uuids=";
	private String locality = "locality=";
	private String URL = "url";
	private String localityCode = "locality";
	private String doorNo = "doorNo=";
	private String name = "name=";


	/**
     * Method to return auditDetails for create/update flows
     *
     * @param by
     * @param isCreate
     * @return AuditDetails
     */
    public AuditDetails getAuditDetails(String by, Boolean isCreate) {
        Long time = System.currentTimeMillis();
        if(isCreate)
            return AuditDetails.builder().createdBy(by).lastModifiedBy(by).createdTime(time).lastModifiedTime(time).build();
        else
            return AuditDetails.builder().lastModifiedBy(by).lastModifiedTime(time).build();
    }

	/**
	 *
	 * @param waterConnectionRequest
	 *            WaterConnectionRequest containing property
	 * @return List of Property
	 */
	public List<Property> propertySearch(WaterConnectionRequest waterConnectionRequest) {
		PropertyCriteria propertyCriteria = new PropertyCriteria();
		HashSet<String> propertyIds = new HashSet<>();
		propertyIds.add(waterConnectionRequest.getWaterConnection().getPropertyId());
		propertyCriteria.setPropertyIds(propertyIds);
		if (waterConnectionRequest.getRequestInfo().getUserInfo() != null
				&& "EMPLOYEE".equalsIgnoreCase(waterConnectionRequest.getRequestInfo().getUserInfo().getType())) {
			propertyCriteria.setTenantId(waterConnectionRequest.getWaterConnection().getTenantId());
		}
		if (waterConnectionRequest.getRequestInfo().getUserInfo() != null
				&& "SYSTEM".equalsIgnoreCase(waterConnectionRequest.getRequestInfo().getUserInfo().getType())
		        && "INTERNAL_MICROSERVICE_ROLE".equalsIgnoreCase(waterConnectionRequest.getRequestInfo().getUserInfo().getRoles().get(0).getCode()) )
		{
			propertyCriteria.setTenantId(waterConnectionRequest.getWaterConnection().getTenantId());
		}
		if (waterConnectionRequest.getRequestInfo().getUserInfo() != null
				&& "SYSTEM".equalsIgnoreCase(waterConnectionRequest.getRequestInfo().getUserInfo().getType())
				&& !("INTERNAL_MICROSERVICE_ROLE".equalsIgnoreCase(waterConnectionRequest.getRequestInfo().getUserInfo().getRoles().get(0).getCode()))) {
			waterConnectionRequest.getRequestInfo().getUserInfo().setType("EMPLOYEE");
			List<Role> oldRoles = waterConnectionRequest.getRequestInfo().getUserInfo().getRoles();
			List<Role>  newRoles = new ArrayList<>();
			for(Role role:oldRoles){
				if(!role.getCode().equalsIgnoreCase("ANONYMOUS"))
					newRoles.add(role);
			}
			waterConnectionRequest.getRequestInfo().getUserInfo().setRoles(newRoles);
			HashMap<String, Object> addDetail = objectMapper
					.convertValue(waterConnectionRequest.getWaterConnection().getAdditionalDetails(), HashMap.class);
			propertyCriteria.setTenantId(waterConnectionRequest.getWaterConnection().getTenantId());
			propertyCriteria.setLocality(addDetail.get(localityCode).toString());
		}
		if (waterConnectionRequest.getRequestInfo().getUserInfo() != null
				&& "CITIZEN".equalsIgnoreCase(waterConnectionRequest.getRequestInfo().getUserInfo().getType())) {
			propertyCriteria.setTenantId(waterConnectionRequest.getWaterConnection().getTenantId());
		}
		Object result = serviceRequestRepository.fetchResult(
				getPropertyURL(propertyCriteria),
				RequestInfoWrapper.builder().requestInfo(waterConnectionRequest.getRequestInfo()).build());
		List<Property> propertyList = getPropertyDetails(result);
		if (CollectionUtils.isEmpty(propertyList)) {
			throw new CustomException("INCORRECT_PROPERTY_ID", "Incorrect Property Id. Water Connection cannot be created.");
		}
		return propertyList;
	}

	/**
	 *
	 * @param waterConnectionSearchCriteria
	 *            WaterConnectionSearchCriteria containing search criteria on
	 *            water connection
	 * @param requestInfo
	 * @return List of property matching on given criteria
	 */
	public List<Property> propertySearchOnCriteria(SearchCriteria waterConnectionSearchCriteria,
			RequestInfo requestInfo) {
		if (StringUtils.isEmpty(waterConnectionSearchCriteria.getMobileNumber())
				&& StringUtils.isEmpty(waterConnectionSearchCriteria.getDoorNo())
				&& StringUtils.isEmpty(waterConnectionSearchCriteria.getOwnerName())
				&& StringUtils.isEmpty(waterConnectionSearchCriteria.getPropertyId())) {
			return Collections.emptyList();
		}
		PropertyCriteria propertyCriteria = new PropertyCriteria();
		if (!StringUtils.isEmpty(waterConnectionSearchCriteria.getTenantId())) {
			propertyCriteria.setTenantId(waterConnectionSearchCriteria.getTenantId());
		}
		if (!StringUtils.isEmpty(waterConnectionSearchCriteria.getMobileNumber())) {
			propertyCriteria.setMobileNumber(waterConnectionSearchCriteria.getMobileNumber());
		}
		if (!StringUtils.isEmpty(waterConnectionSearchCriteria.getDoorNo())) {
			propertyCriteria.setDoorNo(waterConnectionSearchCriteria.getDoorNo());
		}
		if (!StringUtils.isEmpty(waterConnectionSearchCriteria.getOwnerName())) {
			propertyCriteria.setName(waterConnectionSearchCriteria.getOwnerName());
		}
		if (!StringUtils.isEmpty(waterConnectionSearchCriteria.getPropertyId())) {
			HashSet<String> propertyIds = new HashSet<>();
			propertyIds.add(waterConnectionSearchCriteria.getPropertyId());
			propertyCriteria.setPropertyIds(propertyIds);
		}
		if (!StringUtils.isEmpty(waterConnectionSearchCriteria.getLocality())) {
			propertyCriteria.setLocality(waterConnectionSearchCriteria.getLocality());
		}
		return getPropertyDetails(serviceRequestRepository.fetchResult(getPropertyURL(propertyCriteria),
				RequestInfoWrapper.builder().requestInfo(requestInfo).build()));
	}

	/**
	 *
	 * @param criteria PropertyCriteria object with Search params
	 * @param requestInfo RequestInfo Object
	 * @return List of Property
	 */
	public List<Property> searchPropertyOnId(PropertyCriteria criteria, RequestInfo requestInfo) {
		return getPropertyDetails(serviceRequestRepository.fetchResult(getPropertyURL(criteria),
				RequestInfoWrapper.builder().requestInfo(requestInfo).build()));
	}

	/**
	 *
	 * @param result
	 *            Response object from property service call
	 * @return List of property
	 */
	public List<Property> getPropertyDetails(Object result) {

		try {
			PropertyResponse propertyResponse = objectMapper.convertValue(result, PropertyResponse.class);
			return propertyResponse.getProperties();
		} catch (Exception ex) {
			throw new CustomException("PARSING_ERROR", "The property json cannot be parsed");
		}
	}

	public StringBuilder getPropertyCreateURL() {
		return new StringBuilder().append(propertyHost).append(createPropertyEndPoint);
	}

	public StringBuilder getPropertyURL() {
		return new StringBuilder().append(propertyHost).append(searchPropertyEndPoint);
	}

	public MdmsCriteriaReq prepareMdMsRequest(String tenantId, String moduleName, List<String> names, String filter,
			RequestInfo requestInfo) {
		List<MasterDetail> masterDetails = new ArrayList<>();
		names.forEach(name -> {
			masterDetails.add(MasterDetail.builder().name(name).filter(filter).build());
		});
		ModuleDetail moduleDetail = ModuleDetail.builder().moduleName(moduleName).masterDetails(masterDetails).build();
		List<ModuleDetail> moduleDetails = new ArrayList<>();
		moduleDetails.add(moduleDetail);
		MdmsCriteria mdmsCriteria = MdmsCriteria.builder().tenantId(tenantId).moduleDetails(moduleDetails).build();
		return MdmsCriteriaReq.builder().requestInfo(requestInfo).mdmsCriteria(mdmsCriteria).build();
	}

	/**
	 *
	 * @param criteria
	 * @return property URL
	 */
	public StringBuilder getPropertyURL(PropertyCriteria criteria) {
		StringBuilder url = new StringBuilder(getPropertyURL());
		boolean isanyparametermatch = false;
		url.append("?");
		if (!StringUtils.isEmpty(criteria.getTenantId())) {
			isanyparametermatch = true;
			url.append(tenantId).append(criteria.getTenantId());
		}
		if (!CollectionUtils.isEmpty(criteria.getPropertyIds())) {
			if (isanyparametermatch)url.append("&");
			isanyparametermatch = true;
			String propertyIdsString = criteria.getPropertyIds().stream().map(propertyId -> propertyId)
					.collect(Collectors.toSet()).stream().collect(Collectors.joining(","));
			url.append(propertyIds).append(propertyIdsString);
		}
		if (!StringUtils.isEmpty(criteria.getMobileNumber())) {
			if (isanyparametermatch)url.append("&");
			isanyparametermatch = true;
			url.append(mobileNumber).append(criteria.getMobileNumber());
		}
		if (!StringUtils.isEmpty(criteria.getDoorNo())) {
			if (isanyparametermatch)url.append("&");
			isanyparametermatch = true;
			url.append(doorNo).append(criteria.getDoorNo());
		}
		if (!StringUtils.isEmpty(criteria.getName())) {
			if (isanyparametermatch)url.append("&");
			isanyparametermatch = true;
			url.append(name).append(criteria.getName());
		}
		if (!StringUtils.isEmpty(criteria.getLocality())) {
			if (isanyparametermatch)url.append("&");
			isanyparametermatch = true;
			url.append(locality).append(criteria.getLocality());
		}
		if (!CollectionUtils.isEmpty(criteria.getUuids())) {
			if (isanyparametermatch)url.append("&");
			isanyparametermatch = true;
			String uuidString = criteria.getUuids().stream().map(uuid -> uuid).collect(Collectors.toSet()).stream()
					.collect(Collectors.joining(","));
			url.append(uuids).append(uuidString);
		}
		if (isanyparametermatch) url.append("&");
		url.append("skipWaterConnection=true");
		return url;
	}


	/**
	 *
	 * @param businessService BusinessService Object
	 * @param applicationStatus ApplicationStatus
	 * @return true if state updatable is true else false
	 */
	public boolean getStatusForUpdate(BusinessService businessService, String applicationStatus) {
		return workflowService.isStateUpdatable(applicationStatus, businessService);
	}
	/**
	 *
	 * @return URL of calculator service
	 */
	public StringBuilder getCalculatorURL() {
		StringBuilder builder = new StringBuilder();
		return builder.append(config.getCalculatorHost()).append(config.getCalculateEndpoint());
	}

	/**
	 *
	 * @return URL of estimation service
	 */
	public StringBuilder getEstimationURL() {
		StringBuilder builder = new StringBuilder();
		return builder.append(config.getCalculatorHost()).append(config.getEstimationEndpoint());
	}


	/**
	 *
	 * @return URL for create meterreading
	 */
	public StringBuilder getMeterReadingCreateURL() {
		StringBuilder builder = new StringBuilder();
		return builder.append(config.getCalculatorHost()).append(config.getCreateMeterReadingEndpoint());
	}

    /** URL for idempotent independent Meter Account registration in ws-calculator. */
    public StringBuilder getMeterAccountRegisterURL() {
        StringBuilder builder = new StringBuilder();
        return builder.append(config.getCalculatorHost()).append(config.getRegisterMeterAccountEndpoint());
    }

	public String getShortnerURL(String actualURL) {
		JSONObject obj = new JSONObject();
		obj.put(URL, actualURL);
		String url = config.getUrlShortnerHost() + config.getShortenerURL();

		Object response = serviceRequestRepository.getShorteningURL(new StringBuilder(url), obj);
		return response.toString();
	}

	public boolean isMutationConnectionRequest(WaterConnectionRequest waterConnectionRequest) {
		if (waterConnectionRequest.getWaterConnection().getApplicationType() != null
				&& waterConnectionRequest.getWaterConnection().getApplicationType().equalsIgnoreCase(WCConstants.MUTATION_WATER_CONNECTION)) {
			return !StringUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionNo());
		}
		return false;
	}

	public boolean isModifyConnectionRequest(WaterConnectionRequest waterConnectionRequest) {
		return !StringUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionNo());
	}

	public boolean isModifyConnectionRequestForNotification(WaterConnectionRequest waterConnectionRequest) {
		if(waterConnectionRequest.getWaterConnection().getApplicationType().equalsIgnoreCase(WCConstants.MODIFY_WATER_CONNECTION))
			return !StringUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionNo());

		return false;
	}

	public boolean isDisconnectConnectionRequest(WaterConnectionRequest waterConnectionRequest) {
		if(waterConnectionRequest.getWaterConnection().getApplicationType().equalsIgnoreCase(WCConstants.DISCONNECT_WATER_CONNECTION))
			return !StringUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionNo());

		return false;
	}

	public boolean isReconnectConnectionRequest(WaterConnectionRequest waterConnectionRequest) {
		if(waterConnectionRequest.getWaterConnection().getApplicationType().equalsIgnoreCase(WCConstants.WATER_RECONNECTION))
			return !StringUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionNo());

		return false;
	}

	public StringBuilder getcollectionURL() {
		StringBuilder builder = new StringBuilder();
		return builder.append(config.getCollectionHost()).append(config.getPaymentSearch());
	}

	/**
	 * Normalizes zone string by stripping suffixes like ZRO, removing non-alphanumeric characters,
	 * converting to uppercase, and stripping spaces.
	 *
	 * @param zone raw zone string
	 * @return canonical normalized zone string
	 */
	public String normalizeZone(String zone) {
		if (StringUtils.isEmpty(zone)) {
			return "";
		}
		String s = zone.toUpperCase().trim();
		s = s.replaceAll("[^A-Z0-9]+", " ").trim();
		s = s.replaceAll("\\bZRO\\b", "").trim();
		s = s.replaceAll("\\s+", "");
		return s;
	}

	/**
	 * Retrieves property zone strictly from address.zone.
	 *
	 * @param property Property object
	 * @return zone string if present, null otherwise
	 */
	public String getPropertyZone(Property property) {
		if (property != null && property.getAddress() != null) {
			return property.getAddress().getZone();
		}
		return null;
	}

	/**
	 * Fetches assigned jurisdiction zones for employee users from HRMS.
	 *
	 * @param requestInfo RequestInfo object
	 * @param tenantId Tenant ID
	 * @return set of normalized employee jurisdiction zones
	 */
	public Set<String> getEmployeeZones(RequestInfo requestInfo, String tenantId) {
		Set<String> zones = new HashSet<>();
		if (requestInfo == null || requestInfo.getUserInfo() == null) {
			return zones;
		}
		org.egov.common.contract.request.User userInfo = requestInfo.getUserInfo();
		if (!"EMPLOYEE".equalsIgnoreCase(userInfo.getType())) {
			return zones;
		}
		// Skip zone filtering for SUPERUSER role
		if (!CollectionUtils.isEmpty(userInfo.getRoles())) {
			boolean isSuperUser = userInfo.getRoles().stream()
					.anyMatch(role -> "SUPERUSER".equalsIgnoreCase(role.getCode()));
			if (isSuperUser) {
				log.info("User is SUPERUSER, skipping employee zone filter.");
				return zones;
			}
		}
		try {
			StringBuilder url = new StringBuilder(config.getHrmsHost())
					.append(config.getHrmsContextPath())
					.append(config.getHrmsSearchEndpoint())
					.append("?uuids=").append(userInfo.getUuid());
			if (!StringUtils.isEmpty(tenantId)) {
				url.append("&tenantId=").append(tenantId);
			} else if (!StringUtils.isEmpty(userInfo.getTenantId())) {
				url.append("&tenantId=").append(userInfo.getTenantId());
			}

			Object response = serviceRequestRepository.fetchResult(url, RequestInfoWrapper.builder().requestInfo(requestInfo).build());

			// Fallback: If search by UUID returns no employees, try searching by employee code (userName)
			if (response == null || isEmployeesListEmpty(response)) {
				if (!StringUtils.isEmpty(userInfo.getUserName())) {
					StringBuilder fallbackUrl = new StringBuilder(config.getHrmsHost())
							.append(config.getHrmsContextPath())
							.append(config.getHrmsSearchEndpoint())
							.append("?codes=").append(userInfo.getUserName());
					if (!StringUtils.isEmpty(tenantId)) {
						fallbackUrl.append("&tenantId=").append(tenantId);
					} else if (!StringUtils.isEmpty(userInfo.getTenantId())) {
						fallbackUrl.append("&tenantId=").append(userInfo.getTenantId());
					}
					log.info("Primary HRMS search by UUID returned empty. Retrying with codes={}", userInfo.getUserName());
					response = serviceRequestRepository.fetchResult(fallbackUrl, RequestInfoWrapper.builder().requestInfo(requestInfo).build());
				}
			}

			if (response != null) {
				Map<String, Object> respMap = objectMapper.convertValue(response, Map.class);
				List<Map<String, Object>> employees = (List<Map<String, Object>>) respMap.get("Employees");
				if (!CollectionUtils.isEmpty(employees)) {
					for (Map<String, Object> emp : employees) {
						List<Map<String, Object>> jurisdictions = (List<Map<String, Object>>) emp.get("jurisdictions");
						if (!CollectionUtils.isEmpty(jurisdictions)) {
							for (Map<String, Object> jur : jurisdictions) {
								Object isActiveObj = jur.get("isActive");
								boolean isActive = isActiveObj == null || Boolean.TRUE.equals(isActiveObj);
								if (isActive) {
									String rawZone = (String) jur.get("zone");
									if (!StringUtils.isEmpty(rawZone)) {
										String normalized = normalizeZone(rawZone);
										if (!StringUtils.isEmpty(normalized)) {
											zones.add(normalized);
										}
									}
								}
							}
						}
					}
				}
			}
		} catch (Exception e) {
			log.error("Error fetching employee zones from HRMS: ", e);
		}
		log.info("Fetched employee zones for uuid {}: {}", userInfo.getUuid(), zones);
		return zones;
	}

	private boolean isEmployeesListEmpty(Object response) {
		try {
			Map<String, Object> respMap = objectMapper.convertValue(response, Map.class);
			List<Map<String, Object>> employees = (List<Map<String, Object>>) respMap.get("Employees");
			return CollectionUtils.isEmpty(employees);
		} catch (Exception e) {
			return true;
		}
	}

	/**
	 * Helper method to search and format property address cleanly without using ObjectMapper conversion
	 */
	public String extractFullAddress(String propertyId, String tenantId, RequestInfo requestInfo, String kno) {
		if (StringUtils.isEmpty(propertyId)) {
			log.warn("Property ID not found for KNO: {}", kno);
			return null;
		}

		try {
			SearchCriteria propertySearchCriteria = SearchCriteria.builder().propertyId(propertyId).tenantId(tenantId).build();
			log.info("Fetching property for propertyId: {}, KNO: {}", propertyId, kno);
			List<Property> properties = propertySearchOnCriteria(propertySearchCriteria,requestInfo);

			if (!CollectionUtils.isEmpty(properties) && properties.get(0) != null) {
				Address address = properties.get(0).getAddress();

				if (address != null) {
					StringBuilder addressBuilder = new StringBuilder();

					appendAddressPart(addressBuilder, address.getDoorNo());
					appendAddressPart(addressBuilder, address.getBuildingName());
					appendAddressPart(addressBuilder, address.getPlotNo());
					appendAddressPart(addressBuilder, address.getStreet());
					appendAddressPart(addressBuilder, address.getLandmark());
					appendAddressPart(addressBuilder, address.getLocality() != null ? address.getLocality().getName() : null);
					appendAddressPart(addressBuilder, address.getDistrict());
					appendAddressPart(addressBuilder, address.getCity());
					appendAddressPart(addressBuilder, address.getState());
					appendAddressPart(addressBuilder, address.getPincode());

					String fullAddress = addressBuilder.length() > 0 ? addressBuilder.toString() : null;
					log.info("Property found. propertyId: {}, fullAddress: {}", propertyId, fullAddress);
					return fullAddress;
				}
			} else {
				log.warn("No property found for propertyId: {}", propertyId);
			}

		} catch (Exception e) {
			log.error("Error fetching property address for propertyId: {}, KNO: {}", propertyId, kno, e);
		}
		return null;
	}

	/**
	 * Helper method to append address parts with comma separation
	 */
	private void appendAddressPart(StringBuilder addressBuilder, Object value) {
		if (value == null) {
			return;
		}

		String part = String.valueOf(value).trim();
		if (part.isEmpty() || "null".equalsIgnoreCase(part)) {
			return;
		}

		if (addressBuilder.length() > 0) {
			addressBuilder.append(", ");
		}
		addressBuilder.append(part);
	}
}
