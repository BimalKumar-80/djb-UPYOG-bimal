package org.egov.pt.validator;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.egov.pt.config.PropertyConfiguration;
import org.egov.pt.models.ConstructionDetail;
import org.egov.pt.models.GeoLocation;
import org.egov.pt.models.Institution;
import org.egov.pt.models.Locality;
import org.egov.pt.models.OwnerInfo;
import org.egov.pt.models.Property;
import org.egov.pt.models.PropertyCriteria;
import org.egov.pt.models.Unit;
import org.egov.pt.models.enums.CreationReason;
import org.egov.pt.models.enums.Status;
import org.egov.pt.repository.ServiceRequestRepository;
import org.egov.pt.models.workflow.BusinessService;
import org.egov.pt.models.workflow.ProcessInstance;
import org.egov.pt.models.workflow.State;
import org.egov.pt.service.BoundaryService;
import org.egov.pt.service.DiffService;
import org.egov.pt.service.PropertyService;
import org.egov.pt.service.WorkflowService;
import org.egov.pt.util.EncryptionDecryptionUtil;
import  org.egov.pt.util.PTConstants;
import org.egov.pt.util.PropertyUtil;
import org.egov.pt.web.contracts.PropertyRequest;
import org.egov.pt.web.contracts.RequestInfoWrapper;
import org.egov.tracer.model.CustomException;
import org.egov.tracer.model.ServiceCallException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;
import org.springframework.util.ObjectUtils;
import org.springframework.util.StringUtils;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.common.collect.Sets;
import com.jayway.jsonpath.PathNotFoundException;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class PropertyValidator {


    @Autowired
    private PropertyUtil propertyUtil;

    @Autowired
    private PropertyConfiguration configs;
    
    @Autowired
    private MultiStateInstanceUtil centralInstanceUtil;
    
    @Autowired
    private PropertyService service;
    
    @Autowired
    private ObjectMapper mapper;
    
    
    @Autowired
    private DiffService diffService;
    
    @Autowired
    private WorkflowService workflowService;

	@Autowired
	EncryptionDecryptionUtil encryptionDecryptionUtil;

	@Autowired
	private ServiceRequestRepository serviceRequestRepository;

    /**
     * Validate the masterData and ctizenInfo of the given propertyRequest
     * @param request PropertyRequest for create
     */
	public void validateCreateRequest(PropertyRequest request) {

		String tenantId = request.getProperty().getTenantId();
		if ("dl".equalsIgnoreCase(tenantId)) {
			request.getProperty().setTenantId("dl.djb");
		}

		Map<String, String> errorMap = new HashMap<>();
		
		List<Unit> units 		=	request.getProperty().getUnits();
		List<OwnerInfo> owners 	=	request.getProperty().getOwners();

		if (!CollectionUtils.isEmpty(units))
			while (units.remove(null));
		while (owners.remove(null));

		if(CollectionUtils.isEmpty(request.getProperty().getOwners()))
			throw new CustomException("OWNER INFO ERROR","Owners cannot be empty, please provide at least one owner information");
		
		if (!errorMap.isEmpty())
			throw new CustomException(errorMap);

		validateMasterData(request, errorMap);
		validateMobileNumber(request, errorMap);
		validateFields(request, errorMap);
		validateColonyMcdCategory(request, errorMap);
		validateUnauthorisedColony(request, errorMap);
		if (!CollectionUtils.isEmpty(units))
			validateUnits(request, errorMap);
		
		
		Set<String> uniqueOwnerSet = owners.stream()
				.map(owner -> owner.getName() + owner.getMobileNumber()).collect(Collectors.toSet());
		
		if (uniqueOwnerSet.size() != owners.size())
			throw new CustomException("EG_PT_OWNER INFO ERROR", "Duplicate Owners in the request");
			
		

		if (!errorMap.isEmpty())
			throw new CustomException(errorMap);
	}

	private void validateUnits(PropertyRequest request, Map<String, String> errorMap) {

		Property property = request.getProperty();
		List<Unit> units = property.getUnits();

		for (Unit unit : units) {
			
			ConstructionDetail consDtl = unit.getConstructionDetail();
			
			Boolean isBuiltUpAreaNull = consDtl.getBuiltUpArea() == null;
			
			if (isBuiltUpAreaNull) {

				if (consDtl.getPlinthArea() == null || consDtl.getSuperBuiltUpArea() == null)
					errorMap.put("EG_PT_UNIT_AREA_ERROR",
							"Any one of the following either builtUpArea or (plinthArea + superBuiltUpArea) should be provided");

				if (consDtl.getPlinthArea() != null && consDtl.getSuperBuiltUpArea() != null) {
					consDtl.setBuiltUpArea(consDtl.getSuperBuiltUpArea().subtract(consDtl.getPlinthArea()));
					isBuiltUpAreaNull = false;
					
				}

			} else if(!isBuiltUpAreaNull) {

				if (consDtl.getBuiltUpArea().compareTo(configs.getMinUnitArea()) <= 0)
					errorMap.put("EG_PT_UNIT_BUILTUPAREA_ERROR", "BuiltUpArea cannot be lesser than minimum value of : "
							+ configs.getMinUnitArea() + " " + configs.getLandAreaUnit());

				if (consDtl.getCarpetArea() != null && !property.getPropertyType().contains(PTConstants.PT_TYPE_VACANT)
						&& consDtl.getCarpetArea().compareTo(consDtl.getBuiltUpArea()) >= 0)
					errorMap.put("UNIT INFO ERROR ", "Carpet area cannot be greater or equal than builtUp area");
			}
		}
	}

	/**
     * Validates the masterData,CitizenInfo and the authorization of the assessee for update
     * @param request PropertyRequest for update
     */
    public void validateRequestForUpdate(PropertyRequest request, Property propertyFromSearch){ 
    	
    	Property property = request.getProperty();
    	Map<String, String> errorMap = new HashMap<>();
    	
        if(request.getRequestInfo().getUserInfo().getType().equalsIgnoreCase("CITIZEN"))
            validateAssessees(request,propertyFromSearch, errorMap);

        Boolean isstateUpdatable =  false;

		// third variable is needed only for mutation
		List<String> fieldsUpdated = diffService.getUpdatedFields(property, propertyFromSearch, "");
		
		if (configs.getIsWorkflowEnabled()) {

			if (request.getProperty().getWorkflow() == null)
				throw new CustomException("EG_PT_UPDATE_WF_ERROR", "Workflow information is mandatory for update process");
			
			/*
			 * update and mutation open state are same currently - Creation reason will change for begining of a workflow
			 */
			if (property.getWorkflow().getAction().equalsIgnoreCase(configs.getMutationOpenState())
					&& propertyFromSearch.getStatus().equals(Status.ACTIVE)) {
				fieldsUpdated.remove("creationReason");
				isstateUpdatable = true;

			} else {

				State currentState = workflowService.getCurrentState(request.getRequestInfo(), property.getTenantId(),
						property.getAcknowldgementNumber());
				BusinessService businessService = workflowService.getBusinessService(property.getTenantId(),
						property.getWorkflow().getBusinessService(), request.getRequestInfo());
				isstateUpdatable = workflowService.isStateUpdatable(currentState.getState(), businessService);
			}

		} else {
			/*
			 * Creation reason will always change if worklfow is disabled
			 */
			isstateUpdatable = true;
			fieldsUpdated.remove("creationReason");
		}

		// third variable is needed only for mutation
		List<String> objectsAdded = diffService.getObjectsAdded(property, propertyFromSearch, "");
		objectsAdded.removeAll(Arrays.asList("TextNode", "Role", "NullNode", "LongNode", "JsonNodeFactory", "IntNode",
				"ProcessInstance"));

		if (!isstateUpdatable && (!CollectionUtils.isEmpty(objectsAdded) || !CollectionUtils.isEmpty(fieldsUpdated)))
			throw new CustomException("EG_PT_WF_UPDATE_ERROR",
					"The current state of workflow does not allow changes to property");
		
	    
        /*
         * Blocking owner changes in update flow
         */
		List<String> searchOwnerUuids = propertyFromSearch.getOwners().stream().map(OwnerInfo::getUuid).collect(Collectors.toList());
		List<String> uuidsNotFound = new ArrayList<>();

		if (!CollectionUtils.isEmpty(uuidsNotFound))
			errorMap.put("EG_PT_UPDATE_OWNER_UUID_ERROR", "Invalid owners found in request : " + uuidsNotFound);

		if(searchOwnerUuids.size() != request.getProperty().getOwners().size())
			errorMap.put("EG_PT_UPDATE_OWNER_SIZE_ERROR", "Update request cannot change owner Information please use mutation process");
		
		if (!errorMap.isEmpty())
			throw new CustomException(errorMap);
    }

	/**
	 * Validates common criteria of update and mutation
	 * 
	 * @param request
	 * @return
	 */
	public void validateCommonUpdateInformation(PropertyRequest request, Property propertyFromSearch) {

		Map<String, String> errorMap = new HashMap<>();
		Property property = request.getProperty();
		validateIds(request, errorMap);
		validateMobileNumber(request, errorMap);


		CreationReason reason = property.getCreationReason();
		if (!propertyFromSearch.getStatus().equals(Status.ACTIVE)
				&& !propertyFromSearch.getCreationReason().equals(reason)) {
			throw new CustomException("EG_PT_ERROR_CREATION_REASON",
					"The Creation reason sent in the update Request is Invalid, The Creationg reason can be changed only when a new process is initiated on an ACTIVE record");
		} else if (propertyFromSearch.getStatus().equals(Status.ACTIVE) && reason.equals(CreationReason.CREATE)) {
			throw new CustomException("EG_PT_ERROR_CREATION_REASON",
					"The Creation reason sent in the update Request is Invalid, The Creationg reason cannot be create for an ACTIVE record");
		}
		
		property.getAddress().setId(propertyFromSearch.getAddress().getId());
        validateMasterData(request, errorMap);
        validateColonyMcdCategory(request, errorMap);
        validateUnauthorisedColony(request, errorMap);

		if (propertyFromSearch.getStatus().equals(Status.INWORKFLOW) && (property.getAcknowldgementNumber() == null
				|| (property.getAcknowldgementNumber() != null && !propertyFromSearch.getAcknowldgementNumber()
						.equalsIgnoreCase(property.getAcknowldgementNumber()))))
			errorMap.put("EG_PT_MUTATION_WF_UPDATE_ERROR", "Acknowledgement Number is Invalid OR NULL, Please provide the valid number");

		if (!errorMap.isEmpty())
			throw new CustomException(errorMap);

		validateWaterConnectionPreExistence(request);
	}

	/**
	 * Validates that no applicable New Water Connection application already exists for the property.
	 * If exists, rejects the property update request.
	 *
	 * @param request The PropertyRequest for update
	 */
	public void validateWaterConnectionPreExistence(PropertyRequest request) {
		Property property = request.getProperty();
		if (property == null || StringUtils.isEmpty(property.getPropertyId()) || StringUtils.isEmpty(property.getTenantId()))
			return;

		RequestInfo originalRequestInfo = request.getRequestInfo();
		boolean isCitizen = originalRequestInfo != null
				&& originalRequestInfo.getUserInfo() != null
				&& "CITIZEN".equalsIgnoreCase(originalRequestInfo.getUserInfo().getType());

		// Use a SYSTEM RequestInfo with isInternalCall=true so ws-services skips
		// employee jurisdiction/zone filtering and returns all connections for this property.
		String callerUuid = (originalRequestInfo != null && originalRequestInfo.getUserInfo() != null
				&& !StringUtils.isEmpty(originalRequestInfo.getUserInfo().getUuid()))
						? originalRequestInfo.getUserInfo().getUuid()
						: "SYSTEM";
		User internalUser = User.builder()
				.uuid(callerUuid)
				.type("SYSTEM")
				.tenantId(property.getTenantId())
				.roles(Collections.emptyList())
				.build();
		RequestInfo internalRequestInfo = RequestInfo.builder()
				.apiId(originalRequestInfo != null ? originalRequestInfo.getApiId() : null)
				.ver(originalRequestInfo != null ? originalRequestInfo.getVer() : null)
				.ts(originalRequestInfo != null ? originalRequestInfo.getTs() : null)
				.action(originalRequestInfo != null ? originalRequestInfo.getAction() : null)
				.did(originalRequestInfo != null ? originalRequestInfo.getDid() : null)
				.key(originalRequestInfo != null ? originalRequestInfo.getKey() : null)
				.msgId(originalRequestInfo != null ? originalRequestInfo.getMsgId() : null)
				.authToken(originalRequestInfo != null ? originalRequestInfo.getAuthToken() : null)
				.correlationId(originalRequestInfo != null ? originalRequestInfo.getCorrelationId() : null)
				.userInfo(internalUser)
				.build();

		StringBuilder uri = new StringBuilder(configs.getWsHost())
				.append(configs.getWsSearchEndpoint())
				.append("?tenantId=").append(property.getTenantId())
				.append("&propertyIds=").append(property.getPropertyId())
				.append("&searchType=APPLICATION")
				.append("&isInternalCall=true")
				.append("&skipDetailsEnrichment=true");

		try {
			Optional<Object> response = serviceRequestRepository.fetchResult(uri,
					RequestInfoWrapper.builder().requestInfo(internalRequestInfo).build());
			if (response.isPresent()) {
				Map<String, Object> responseMap = (Map<String, Object>) response.get();
				List<Map<String, Object>> connections = (List<Map<String, Object>>) responseMap.get("WaterConnection");
				if (!CollectionUtils.isEmpty(connections)) {
					for (Map<String, Object> conn : connections) {
						if (conn == null) {
							continue;
						}
						String appType = conn.get("applicationType") != null
								? String.valueOf(conn.get("applicationType")).trim()
								: null;
						String appStatus = conn.get("applicationStatus") != null
								? String.valueOf(conn.get("applicationStatus")).trim()
								: null;
						if (StringUtils.isEmpty(appStatus) && conn.get("status") != null) {
							appStatus = String.valueOf(conn.get("status")).trim();
						}
						boolean isNewConn = StringUtils.isEmpty(appType)
								|| "NEW_WATER_CONNECTION".equalsIgnoreCase(appType);
						if (!isNewConn) {
							continue;
						}

						boolean isTerminated = "REJECTED".equalsIgnoreCase(appStatus)
								|| "CANCELLED".equalsIgnoreCase(appStatus);
						if (isTerminated) {
							continue;
						}

						boolean isActivated = "CONNECTION_ACTIVATED".equalsIgnoreCase(appStatus)
								|| "APPROVED".equalsIgnoreCase(appStatus);
						if (isActivated) {
							throw new CustomException("EG_PT_WATER_CONNECTION_EXISTS",
									"Property cannot be updated because a New Water Connection is already activated for this property.");
						}

						boolean isSentBackToCitizen = appStatus != null
								&& (appStatus.equalsIgnoreCase("PENDING_FOR_CITIZEN_ACTION")
								|| appStatus.equalsIgnoreCase("SEND_BACK_TO_CITIZEN")
								|| appStatus.toUpperCase().contains("CITIZEN_ACTION")
								|| appStatus.toUpperCase().contains("SEND_BACK_TO_CITIZEN"));

						if (isSentBackToCitizen) {
							if (!isCitizen) {
								throw new CustomException("EG_PT_CITIZEN_ONLY_UPDATE",
										"Only citizen can update property when water connection application is sent back to citizen.");
							}
							continue;
						}

						throw new CustomException("EG_PT_WATER_CONNECTION_EXISTS",
								"Property cannot be updated because a New Water Connection application is in progress ("
										+ appStatus + "). Property can only be updated by citizen when sent back to citizen.");
					}
				}
			}
		} catch (CustomException ce) {
			throw ce;
		} catch (ServiceCallException sce) {
			log.error("Service call error checking water connection for property {}: {}", property.getPropertyId(), sce.getMessage());
			throw new CustomException("EG_PT_WS_SEARCH_ERROR",
					"Unable to verify existing water connection status for property " + property.getPropertyId());
		} catch (Exception e) {
			log.error("Error checking water connection for property {}: {}", property.getPropertyId(), e.getMessage());
		}
	}

	/**
	 * Validates unauthorised colony selection against MDMS {@code PropertyTax.UnauthorisedColonies},
	 * ensures {@code colonyMcdCategory} (A-H) is provided, and syncs {@code address.locality}
	 * so DB NOT NULL and plot address hash constraints are satisfied.
	 *
	 * @param request PropertyRequest
	 * @param errorMap Error map to populate
	 */
	public void validateUnauthorisedColony(PropertyRequest request, Map<String, String> errorMap) {
		Property property = request.getProperty();
		if (!BoundaryService.isUnauthorisedColony(property)) {
			return;
		}

		// Colony category (A-H) is mandatory for unauthorised colonies
		String colonyCategory = (property.getAddress() != null) ? property.getAddress().getColonyMcdCategory() : null;
		if (!StringUtils.hasText(colonyCategory)) {
			errorMap.put("EG_PT_COLONY_CATEGORY_REQUIRED",
					"Colony category (A-H) is mandatory for unauthorised colonies");
		}

		JsonNode additionalDetails = property.getAdditionalDetails();
		JsonNode ucNode = (additionalDetails != null && additionalDetails.isObject())
				? additionalDetails.get("unauthorisedColony")
				: null;

		String ucCodeFromDetails = (ucNode != null && ucNode.isObject() && ucNode.hasNonNull("code"))
				? ucNode.get("code").asText().trim()
				: null;
		String ucNameFromDetails = (ucNode != null && ucNode.isObject() && ucNode.hasNonNull("name"))
				? ucNode.get("name").asText().trim()
				: null;
		String localityCode = (property.getAddress() != null
				&& property.getAddress().getLocality() != null
				&& StringUtils.hasText(property.getAddress().getLocality().getCode()))
						? property.getAddress().getLocality().getCode().trim()
						: null;

		if (StringUtils.hasText(ucCodeFromDetails) && StringUtils.hasText(localityCode)
				&& !ucCodeFromDetails.equals(localityCode)) {
			errorMap.put("EG_PT_UNAUTHORISED_COLONY_MISMATCH",
					"address.locality.code '" + localityCode + "' does not match additionalDetails.unauthorisedColony.code '"
							+ ucCodeFromDetails + "'");
			return;
		}

		String targetCode = StringUtils.hasText(ucCodeFromDetails) ? ucCodeFromDetails : localityCode;
		if (!StringUtils.hasText(targetCode)) {
			errorMap.put("EG_PT_UNAUTHORISED_COLONY_REQUIRED",
					"Unauthorised colony code is mandatory when colony type is UNAUTHORISED");
			return;
		}

		List<String> masterNames = Collections.singletonList(PTConstants.MDMS_PT_UNAUTHORISED_COLONIES);
		Map<String, List<String>> codes = propertyUtil.getAttributeValues(
				property.getTenantId(),
				PTConstants.MDMS_PT_MOD_NAME,
				masterNames,
				"$.*.code",
				PTConstants.JSONPATH_CODES,
				request.getRequestInfo());

		if (codes == null || CollectionUtils.isEmpty(codes.get(PTConstants.MDMS_PT_UNAUTHORISED_COLONIES))) {
			errorMap.put("MDMS DATA ERROR",
					"Unable to fetch " + PTConstants.MDMS_PT_UNAUTHORISED_COLONIES + " codes from MDMS");
			return;
		}

		List<String> validCodes = codes.get(PTConstants.MDMS_PT_UNAUTHORISED_COLONIES);
		if (!validCodes.contains(targetCode)) {
			errorMap.put("EG_PT_INVALID_UNAUTHORISED_COLONY",
					"The Unauthorised Colony code '" + targetCode + "' does not exist in MDMS");
			return;
		}

		if (property.getAddress() != null) {
			Locality locality = property.getAddress().getLocality();
			if (locality == null) {
				property.getAddress().setLocality(Locality.builder()
						.code(targetCode)
						.name(StringUtils.hasText(ucNameFromDetails) ? ucNameFromDetails : targetCode)
						.build());
			} else {
				locality.setCode(targetCode);
				if (!StringUtils.hasText(locality.getName())) {
					locality.setName(StringUtils.hasText(ucNameFromDetails) ? ucNameFromDetails : targetCode);
				}
			}
		}
	}

	/**
	 * Validates colony MCD category. Allowed values are from A to H.
	 *
	 * @param request PropertyRequest
	 * @param errorMap Error map to populate
	 */
	public void validateColonyMcdCategory(PropertyRequest request, Map<String, String> errorMap) {
		Property property = request.getProperty();
		if (property != null && property.getAddress() != null) {
			String colonyCategory = property.getAddress().getColonyMcdCategory();
			if (!StringUtils.isEmpty(colonyCategory)) {
				String trimmed = colonyCategory.trim().toUpperCase();
				if (!trimmed.matches("^[A-H]$")) {
					errorMap.put("EG_PT_INVALID_COLONY_CATEGORY", "Invalid colony category");
				} else {
					property.getAddress().setColonyMcdCategory(trimmed);
				}
			}
		}
	}

    /**
     * Validates if the fields in PropertyRequest are present in the MDMS master Data
     *
     * @param request PropertyRequest received for creating or update
     *
     */
    private void validateMasterData(PropertyRequest request,  Map<String,String> errorMap) {
    	
        Property property = request.getProperty();
        String tenantId = property.getTenantId();

		List<String> masterNames = new ArrayList<>(
				Arrays.asList(
				PTConstants.MDMS_PT_PROPERTYTYPE,
				PTConstants.MDMS_PT_PROPERTYTYPE2,
				PTConstants.MDMS_PT_OWNERSHIPCATEGORY,
				PTConstants.MDMS_PT_OWNERTYPE,
				PTConstants.MDMS_PT_USAGECATEGORY,
				PTConstants.MDMS_PT_OCCUPANCYTYPE,
				PTConstants.MDMS_PT_CONSTRUCTIONTYPE,
				PTConstants.MDMS_PT_PROPERTY_NEW_USAGE_TYPE,
				PTConstants.MDMS_PT_NUMBER_FLOOR,
				PTConstants.MDMS_PT_PROPERTY_CATEGORY
						));

		validateInstitution(property, errorMap);
		
		Map<String, List<String>> codes = propertyUtil.getAttributeValues(tenantId, PTConstants.MDMS_PT_MOD_NAME, masterNames,
				"$.*.code", PTConstants.JSONPATH_CODES, request.getRequestInfo());
		
		if (null != codes) {
			// PropertyType2 was introduced for the updated property-type catalogue.
			// Keep it optional for tenants that have not migrated yet, but use it
			// for validation whenever it is populated.
			List<String> requiredMasterNames = new ArrayList<>(masterNames);
			requiredMasterNames.remove(PTConstants.MDMS_PT_PROPERTYTYPE2);
			validateMDMSData(requiredMasterNames, codes);
			validateCodes(property, codes, errorMap);
		} else {
			errorMap.put("MASTER_FETCH_FAILED", "Couldn't fetch master data for validation");
		}

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    private void validateFields(PropertyRequest request, Map<String, String> errorMap) {

    	Property property = request.getProperty();
   	
		if (property.getAddress().getGeoLocation() == null)
			property.getAddress().setGeoLocation(new GeoLocation());

		if (property.getSource() == null)
			errorMap.put("EG_PT_ERROR_SOURCE", "The value given for Source field is either invalid or null");

		if (property.getChannel() == null)
			errorMap.put("EG_PT_ERROR_CHANNEL", "The value given for Channel field is either invalid or null");

		if (!property.getPropertyType().contains(PTConstants.PT_TYPE_SHAREDPROPERTY)) {

			if (property.getLandArea() == null) {

				errorMap.put("EG_PT_ERROR_LAND_AREA",
						"Land Area cannot be null for the property of type  : " + property.getPropertyType());

			} else if (property.getLandArea().compareTo(configs.getMinumumLandArea()) < 0) {

				errorMap.put("EG_PT_ERROR", "Land Area cannot be lesser than minimum value : "
						+ configs.getMinumumLandArea() + " " + configs.getLandAreaUnit());
			}
		}
		
		if (property.getPropertyType().contains(PTConstants.PT_TYPE_BUILTUP)) {

			Long floors = property.getNoOfFloors();

			if (floors == null || (floors != null && floors < 1)) {
				errorMap.put("EG_PT_ERROR_FLOOR_COUNT",
						"No of floors cannot be null or lesser than value one in count for property of type : "
								+ PTConstants.PT_TYPE_BUILTUP);
			}
			
			if (property.getUsageCategory() == null)
				errorMap.put("EG_PT_ERROR_USAGE",
						"Usage Category is mandatory for for property of type : " + PTConstants.PT_TYPE_BUILTUP);
		}
    	
	}

    /**
     *Checks if the codes of all fields are in the list of codes obtain from master data
     *
     * @param property property from PropertyRequest which are to validated
     * @param codes Map of MasterData name to List of codes in that MasterData
     * @param errorMap Map to fill all errors caught to send as custom Exception
     * @return Error map containing error if existed
     *
     */
    private static Map<String,String> validateCodes(Property property, Map<String,List<String>> codes, Map<String,String> errorMap){
    	
		List<String> propertyTypeCodes;
		if (codes.containsKey(PTConstants.MDMS_PT_PROPERTYTYPE2)) {
			propertyTypeCodes = codes.get(PTConstants.MDMS_PT_PROPERTYTYPE2);
		} else {
			propertyTypeCodes = codes.get(PTConstants.MDMS_PT_PROPERTYTYPE);
		}
		if (property.getPropertyType() != null
				&& (CollectionUtils.isEmpty(propertyTypeCodes)
						|| !propertyTypeCodes.contains(property.getPropertyType()))) {
			errorMap.put("Invalid PROPERTYTYPE", "The PropertyType '" + property.getPropertyType()
					+ "' does not exist in the active PropertyType2/PropertyType MDMS master");
		}


		if (property.getOwnershipCategory() != null && !codes.get(PTConstants.MDMS_PT_OWNERSHIPCATEGORY).contains(property.getOwnershipCategory())) {
			errorMap.put("Invalid OWNERSHIPCATEGORY", "The OwnershipCategory '" + property.getOwnershipCategory() + "' does not exists");
		}

//		if (property.getUsageCategory() != null && !codes.get(PTConstants.MDMS_PT_PROPERTY_CATEGORY).contains(property.getUsageCategory())) {
//			errorMap.put("Invalid USageCategory", "The USageCategory '" + property.getUsageCategory() + "' does not exists");
//		}
		
		if (!CollectionUtils.isEmpty(property.getUnits()))
			for (Unit unit : property.getUnits()) {

//				if (ObjectUtils.isEmpty(unit.getUsageCategory()) || unit.getUsageCategory() != null
//						&& !codes.get(PTConstants.MDMS_PT_USAGECATEGORY).contains(unit.getUsageCategory())) {
//					errorMap.put("INVALID USAGE CATEGORY ", "The Usage CATEGORY '" + unit.getUsageCategory()
//							+ "' does not exists for unit of index : " + property.getUnits().indexOf(unit));
//				}

				String constructionType = unit.getConstructionDetail().getConstructionType();
				
				if (!ObjectUtils.isEmpty(constructionType)
						&& !codes.get(PTConstants.MDMS_PT_CONSTRUCTIONTYPE).contains(constructionType)) {
					errorMap.put("INVALID CONSTRUCTION TYPE ", "The CONSTRUCTION TYPE '" + constructionType
							+ "' does not exists for unit of index : " + property.getUnits().indexOf(unit));
				}
				
				if (!ObjectUtils.isEmpty(unit.getOccupancyType())
						&& !codes.get(PTConstants.MDMS_PT_OCCUPANCYTYPE).contains(unit.getOccupancyType())) {
					errorMap.put("INVALID OCCUPANCYTYPE TYPE ", "The OCCUPANCYTYPE TYPE '" + unit.getOccupancyType()
							+ "' does not exists for unit of index : " + property.getUnits().indexOf(unit));
				}

			}

		if (!CollectionUtils.isEmpty(errorMap))
			throw new CustomException(errorMap);

		for (OwnerInfo owner : property.getOwners()) {

			if (owner.getOwnerType() != null
					&& !codes.get(PTConstants.MDMS_PT_OWNERTYPE).contains(owner.getOwnerType())) {

				errorMap.put("INVALID OWNERTYPE", "The OwnerType '" + owner.getOwnerType() + "' does not exists");
			}
		}

		if(!CollectionUtils.isEmpty(property.getDocuments()) && property.getDocuments().contains(null))
			errorMap.put("INVALID ENTRY IN PROPERTY DOCS", " The proeprty documents cannot contain null values");
		
		
		

		return errorMap;

	}

    /**
     * Validates if MasterData is properly fetched for the given MasterData names
     * @param masterNames
     * @param codes
     */
    private void validateMDMSData(List<String> masterNames,Map<String,List<String>> codes){
    	
        Map<String,String> errorMap = new HashMap<>();
        for(String masterName:masterNames){
            if(CollectionUtils.isEmpty(codes.get(masterName))){
                errorMap.put("MDMS DATA ERROR ","Unable to fetch "+masterName+" codes from MDMS");
            }
        }
        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }


	private void validateIds(PropertyRequest request, Map<String, String> errorMap) {

		Property property = request.getProperty();

		if (!(property.getPropertyId() != null || property.getAcknowldgementNumber() != null))
			errorMap.put("INVALID PROPERTY", "Property cannot be updated without propertyId or acknowledgement number");

		if (!errorMap.isEmpty())
			throw new CustomException(errorMap);
	}

    /**
     * Returns PropertyCriteria to search for properties in database with ids set from properties in request
     *
     * @param request PropertyRequest received for update
     * @return PropertyCriteria containg ids of all properties and all its childrens
     */
    public PropertyCriteria getPropertyCriteriaForSearch(PropertyRequest request) {

		Property property = request.getProperty();

		PropertyCriteria propertyCriteria = new PropertyCriteria();
		propertyCriteria.setTenantId(property.getTenantId());
		propertyCriteria.setIsSearchInternal(true);

		if (null != property.getPropertyId()) {

			propertyCriteria.setPropertyIds(Sets.newHashSet(property.getPropertyId()));
		} else if (null != property.getAcknowldgementNumber()) {

			propertyCriteria.setAcknowledgementIds(Sets.newHashSet(property.getAcknowldgementNumber()));
		}

		return propertyCriteria;
	}

    /**
     * Checks if the property ids in search response are same as in request
     * @param responseProperties List of properties received from property Search
     * @return
     */
	public boolean PropertyExists(List<Property> responseProperties) {
		return (!CollectionUtils.isEmpty(responseProperties) && responseProperties.size() == 1);
	}

    /**
     * Validates if institution Object has null InstitutionType
     * @param property PropertyRequest which is to be validated
     * @param errorMap ErrorMap to catch and to throw error using CustomException
     */
    private void validateInstitution(Property property, Map<String,String> errorMap){
    	
		log.debug("contains check: " + property.getOwnershipCategory().contains("INSTITUTIONAL"));
		
		Institution institution = property.getInstitution();
		
		if(ObjectUtils.isEmpty(institution))
			return;
		
		if (!property.getOwnershipCategory().contains("INSTITUTIONAL")) {

			errorMap.put("INVALID INSTITUTION OBJECT",
					"The institution object should be null. OwnershipCategory does not contain Institutional");
			return;
		}


				if (institution.getType() == null)
					errorMap.put(" INVALID INSTITUTION OBJECT ", "The institutionType cannot be null ");
				if (institution.getName() == null)
					errorMap.put("INVALID INSTITUTION OBJECT", "Institution name cannot be null");
				if (institution.getDesignation() == null)
					errorMap.put("INVALID INSTITUTION OBJECT", "Designation cannot be null");
	}

    /**
     * Validates the UserInfo of the the PropertyRequest. Update is allowed only for the user who created the property
     * @param request PropertyRequest received for update
     */
	private void validateAssessees(PropertyRequest request,Property propertyFromSearch, Map<String, String> errorMap) {

		String mobileNumberFromRequestInfo = request.getRequestInfo().getUserInfo().getMobileNumber();
		String uuid = request.getRequestInfo().getUserInfo().getUuid();
		Property property = request.getProperty();

		Set<String> ownerMobileNumbers = propertyFromSearch.getOwners().stream().map(OwnerInfo::getMobileNumber).collect(Collectors.toSet());

		if (!(ownerMobileNumbers.contains(mobileNumberFromRequestInfo) || uuid.equalsIgnoreCase(propertyFromSearch.getAccountId()))) {
			errorMap.put("EG_PT_UPDATE AUTHORIZATION FAILURE",
					"Not Authorized to update property with propertyId " + property.getPropertyId());
		}

		if (!errorMap.isEmpty())
			throw new CustomException(errorMap);
	}


	/**
	 * Validates the mobileNumber of owners
	 * 
	 * @param request The propertyRequest received for create or update
	 */
	private void validateMobileNumber(PropertyRequest request, Map<String, String> errorMap) {

		Property property = request.getProperty();
		List<OwnerInfo> owners = property.getOwners();
		
		if (!property.getOwnershipCategory().contains("INSTITUTIONAL")) {

			owners.forEach(owner -> {
				if (!isMobileNumberValid(owner.getMobileNumber()))
					errorMap.put("INVALID OWNER", "MobileNumber is not valid for user : " + property.getPropertyId());
			});
		} else {
			owners.forEach(owner -> {
				if (owner.getAltContactNumber() == null)
					errorMap.put("INVALID OWNER",
							" Alternate ContactNumber cannot be null for institution : " + owner.getName());
			});
		}

		if (!errorMap.isEmpty())
			throw new CustomException(errorMap);
	}

	/**
	 * Validator for search criteria
	 * 
	 * @param criteria
	 * @param requestInfo
	 */
    public void validatePropertyCriteria(PropertyCriteria criteria,RequestInfo requestInfo) {
    	
		List<String> allowedParams = null;
		
		if (centralInstanceUtil.getIsEnvironmentCentralInstance() && criteria.getTenantId() == null) {
			
			throw new CustomException("EG_PT_INVALID_SEARCH", " TenantId is mandatory for search ");
		} else if (centralInstanceUtil.getIsEnvironmentCentralInstance()
				&& criteria.getTenantId().split("\\.").length < centralInstanceUtil.getStateLevelTenantIdLength()) {
			
			throw new CustomException("EG_PT_INVALID_SEARCH",
					" TenantId should be mandatorily " + centralInstanceUtil.getStateLevelTenantIdLength() + " levels for search");
		}

		User user = requestInfo.getUserInfo();
		String userType = user.getType();
		Boolean isUserCitizen = "CITIZEN".equalsIgnoreCase(userType);

		// Safeguards against the possibility of inbox search being performed when inbox search has been disabled at service level
		if(!configs.getIsInboxSearchAllowed() && criteria.getIsInboxSearch()){
			throw new CustomException("EG_PT_INVALID_SEARCH", "Inbox search has been disabled for property service");
		}
		
		if (propertyUtil.isPropertySearchOpen(user) && !criteria.getIsRequestForCount()) {

			if (StringUtils.isEmpty(criteria.getMobileNumber()) && CollectionUtils.isEmpty(criteria.getPropertyIds()))
				throw new CustomException("EG_PT_INVALID_SEARCH",
						"PropertyId OR MobileNumber are mandatory for open search");
		}

		if ((criteria.getFromDate() != null && criteria.getToDate() == null) || (criteria.getToDate() != null && criteria.getFromDate() == null))
			throw new CustomException("EG_PT_INVALID_SEARCH", "Search is mandatory for both fromDate and toDate : " + userType);

		Boolean isCriteriaEmpty = CollectionUtils.isEmpty(criteria.getOldpropertyids())
				&& CollectionUtils.isEmpty(criteria.getAcknowledgementIds())
				&& CollectionUtils.isEmpty(criteria.getPropertyIds())
				&& CollectionUtils.isEmpty(criteria.getOwnerIds()) 
				&& CollectionUtils.isEmpty(criteria.getUuids())
				&& null == criteria.getMobileNumber()
				&& null == criteria.getName()
				&& null == criteria.getAccountId()
				&& null == criteria.getDocumentNumbers()
				&& null == criteria.getPropertyType()
				&& null == criteria.getDoorNo()
				&& null == criteria.getOldPropertyId()
				&& null == criteria.getLocality()
				&& (null == criteria.getFromDate() && null == criteria.getToDate());
		
		if (isUserCitizen) {
			criteria.setIsCitizen(true);
			
			if (isCriteriaEmpty)
				criteria.setMobileNumber(user.getMobileNumber());
			
			allowedParams = Arrays.asList(configs.getCitizenSearchParams().split(","));
		}
		
		else {
			
			if(criteria.getTenantId() != null && isCriteriaEmpty)
				throw new CustomException("EG_PT_INVALID_SEARCH"," Search is not allowed on empty Criteria, Atleast one criteria should be provided with tenantId for " + userType);
			
			allowedParams = Arrays.asList(configs.getEmployeeSearchParams().split(","));
		}

		if (criteria.getName() != null && !allowedParams.contains("name"))
			throw new CustomException("EG_PT_INVALID_SEARCH", "Search based on name is not available for : " + userType);

        if(criteria.getMobileNumber()!=null && !allowedParams.contains("mobileNumber"))
            throw new CustomException("EG_PT_INVALID_SEARCH","Search based on mobileNumber is not available for : " + userType);

        if(!CollectionUtils.isEmpty(criteria.getPropertyIds()) && !allowedParams.contains("ids"))
            throw new CustomException("EG_PT_INVALID_SEARCH","Search based on ids is not available for : " + userType);

        if(!CollectionUtils.isEmpty(criteria.getOldpropertyids()) && !allowedParams.contains("oldpropertyids"))
            throw new CustomException("EG_PT_INVALID_SEARCH","Search based on oldPropertyId is not available for userType : " + userType);

        if(!CollectionUtils.isEmpty(criteria.getOwnerIds()) && !allowedParams.contains("ownerids"))
            throw new CustomException("EG_PT_INVALID_SEARCH","Search based on ownerId is not available for : " + userType);

        if(criteria.getAccountId() != null && !allowedParams.contains("accountId"))
            throw new CustomException("EG_PT_INVALID_SEARCH","Search based on accountId is not available for : " + userType);
    }

	/**
	 * Validates if the mobileNumber is 10 digit and starts with 5 or greater
	 * 
	 * @param mobileNumber The mobileNumber to be validated
	 * @return True if valid mobileNumber else false
	 */
	private Boolean isMobileNumberValid(String mobileNumber) {

		if (mobileNumber == null)
			return false;
		else if (mobileNumber.length() != 10)
			return false;
		else if (Character.getNumericValue(mobileNumber.charAt(0)) < 5)
			return false;
		else
			return true;
	}
	
	/*
	 * 
	 * Mutation methods
	 */

	public void validateMutation(PropertyRequest request, Property propertyFromSearch) {

		Map<String, String> errorMap = new HashMap<>();
		Property property = request.getProperty();
		ProcessInstance workFlow = property.getWorkflow();

		String reasonForTransfer = null;
		String docNo = null;
		Long docDate = null;
		Double docVal = null;
		Double marketVal = null;
		
		if (!propertyFromSearch.getStatus().equals(Status.INWORKFLOW)) {

			Boolean isBillUnpaid = propertyUtil.isBillUnpaid(propertyFromSearch.getPropertyId(), propertyFromSearch.getTenantId(), request.getRequestInfo());
			if (isBillUnpaid)
				throw new CustomException("EG_PT_MUTATION_UNPAID_ERROR", "Property has to be completely paid for before initiating the mutation process");
		}
		
		List<String> fieldsUpdated = diffService.getUpdatedFields(property, propertyFromSearch, PTConstants.MUTATION_PROCESS_CONSTANT);
		// only editable field in mutation other than owners, additional details.
		fieldsUpdated.remove("ownershipCategory");
		fieldsUpdated.remove("institution");
		
		if (configs.getIsMutationWorkflowEnabled()) {
			if (request.getProperty().getWorkflow() == null)
				throw new CustomException("EG_PT_UPDATE_WF_ERROR", "Workflow information is mandatory for mutation process");

			if (property.getWorkflow().getAction().equalsIgnoreCase(configs.getMutationOpenState())
					&& propertyFromSearch.getStatus().equals(Status.ACTIVE)) {
				fieldsUpdated.remove("creationReason");
			}
		}else {
			/*
			 * if workflow is diabled then creationreason will change for every request
			 */
			fieldsUpdated.remove("creationReason");
		}

		if (!CollectionUtils.isEmpty(fieldsUpdated))
			throw new CustomException("EG_PT_MUTATION_ERROR",
					"The property mutation doesnt allow change of these fields " + fieldsUpdated);

		@SuppressWarnings("unchecked")
		Map<String, Object> additionalDetails = mapper.convertValue(property.getAdditionalDetails(), Map.class);
		try {
			
			reasonForTransfer = (String) additionalDetails.get("reasonForTransfer");
			docNo = (String) additionalDetails.get("documentNumber");
			
			String docDateString = String.valueOf(additionalDetails.get("documentDate"));
			if(!StringUtils.isEmpty(docDateString) && !"null".equalsIgnoreCase(docDateString))
			docDate = Long.valueOf(docDateString);
			
			String docValString = String.valueOf(additionalDetails.get("documentValue"));
			if(!StringUtils.isEmpty(docValString) && !"null".equalsIgnoreCase(docValString))
			docVal = Double.valueOf(docValString);
			
			String marketValString = String.valueOf(additionalDetails.get("marketValue"));
			if(!StringUtils.isEmpty(marketValString) && !"null".equalsIgnoreCase(marketValString))
			marketVal = Double.valueOf(marketValString);
			
		} catch (PathNotFoundException e) {
			throw new CustomException("EG_PT_MUTATION_FIELDS_ERROR", "Mandatory fields Missing for mutation, please provide the following information in additionalDetails : "
							+ "reasonForTransfer, documentNumber, documentDate, documentValue and marketValue");
		} catch (Exception e) {
			throw new CustomException("EG_PT_ADDITIONALDETAILS_PARSING_ERROR", e.toString());
		}

		Boolean isNullStatusFound = false;
		Boolean isNewOWnerAdded = false;
		Boolean isOwnerCancelled = false;
		Set<Status> statusSet = new HashSet<>();
		Set<String> searchOwnerUuids = propertyFromSearch.getOwners().stream().map(OwnerInfo::getUuid).collect(Collectors.toSet());
		List<String> uuidsNotFound = new ArrayList<String>();
		Map<String, Integer> activeMobileNumberPlusNameOwnerMap = new HashMap<>();
		
		for (OwnerInfo owner : property.getOwners()) {

			if (owner.getStatus() == Status.ACTIVE) {

				String key = owner.getMobileNumber() + owner.getName();
				if (activeMobileNumberPlusNameOwnerMap.get(key) == null) {
					activeMobileNumberPlusNameOwnerMap.put(key, 1);
				} else {
					Integer val = activeMobileNumberPlusNameOwnerMap.get(key);
					activeMobileNumberPlusNameOwnerMap.put(key, val++);
				}
			}
			
			if (StringUtils.isEmpty(owner.getStatus())) {
				isNullStatusFound = true;
			}

			statusSet.add(owner.getStatus());
			if (owner.getUuid() == null && owner.getStatus().equals(Status.ACTIVE))
				isNewOWnerAdded = true;
			else if (owner.getStatus().equals(Status.INACTIVE))
				isOwnerCancelled = true;

			if (owner.getUuid() != null && !searchOwnerUuids.contains(owner.getUuid()))
				uuidsNotFound.add(owner.getUuid());
		}
		
		if(activeMobileNumberPlusNameOwnerMap.values().stream().anyMatch(valueCount -> valueCount > 1))
			errorMap.put("EG_PT_MUTATION_DUPLICATE_OWNER_ERROR", "Active Owner object with combination of name and mobilenumber is repated in the update Request");

		if (isNullStatusFound)
			errorMap.put("EG_PT_MUTATION_ALL_OWNER_STATUS_NULL_ERROR", "Status of the owner objects cannot be null, please make the status either ACTIVE or INACTIVE");

		if (!statusSet.contains(Status.ACTIVE))
			errorMap.put("EG_PT_MUTATION_ALL_OWNER_INACTIVE_ERROR", "At the least one owner object should be ACTIVE");

		if (!propertyFromSearch.getStatus().equals(Status.INWORKFLOW)) {
			

			if (!isNewOWnerAdded && !isOwnerCancelled) {
					errorMap.put("EG_PT_MUTATION_OWNER_ERROR", "Mutation request should either add a new owner object or update an existing object to INACTIVE");
			}

			if (isOwnerCancelled && property.getOwners().size() == 1)
				errorMap.put("EG_PT_MUTATION_OWNER_REMOVAL_ERROR", "Single owner of a property cannot be deactivated or removed in a mutation request");
		}
		
		if (StringUtils.isEmpty(reasonForTransfer) || StringUtils.isEmpty(docNo) || ObjectUtils.isEmpty(docDate) || ObjectUtils.isEmpty(docVal) || ObjectUtils.isEmpty(marketVal)) {
				throw new CustomException("EG_PT_MUTATION_FIELDS_ERROR", "mandatory fields Missing for mutation, please provide the following information : "
							+ "reasonForTransfer, documentNumber, documentDate, documentValue and marketValue");
		}
		
		if(configs.getIsMutationWorkflowEnabled() && (ObjectUtils.isEmpty(workFlow.getAction()) || ObjectUtils.isEmpty(workFlow.getModuleName()) ||
				ObjectUtils.isEmpty(workFlow.getBusinessService())))
			errorMap.put("EG_PT_MUTATION_WF_FIELDS_ERROR", "mandatory fields Missing in workflow Object for Mutation please provide the following information : "
					+ "action, moduleName and BusinessService");

		List<String> masterNames = new ArrayList<>(Arrays.asList(PTConstants.MDMS_PT_MUTATIONREASON));
		Map<String, List<String>> codes = propertyUtil.getAttributeValues(property.getTenantId(), PTConstants.MDMS_PT_MOD_NAME,
				masterNames, "$.*.code", PTConstants.JSONPATH_CODES, request.getRequestInfo());

		if (null != codes) {
			validateMDMSData(masterNames, codes);
		} else {
			errorMap.put("MASTER_FETCH_FAILED", "Couldn't fetch master data for validation");
		}

		if (!codes.get(PTConstants.MDMS_PT_MUTATIONREASON).contains(reasonForTransfer))
			errorMap.put("EG_PT_MT_REASON_ERROR",
					"The reason for tranfer provided is invalid, please provide a valid mdms data");
		
		
		Boolean isDocsEmpty = CollectionUtils.isEmpty(property.getDocuments());
		Boolean isTransferDocPresent = false;
		if (!isDocsEmpty) {

			isTransferDocPresent = property.getDocuments().stream().map(doc -> doc.getDocumentType().toUpperCase())
					.collect(Collectors.toSet()).contains(reasonForTransfer.toUpperCase());
		}

		if (isDocsEmpty || !isTransferDocPresent) {

			errorMap.put("EG_PT_MT_DOCS_ERROR",
					"Mandatory documents mising for the muation reason : " + reasonForTransfer);
		}

		if (propertyFromSearch.getStatus().equals(Status.INWORKFLOW)
				&& property.getWorkflow().getAction().equalsIgnoreCase(configs.getMutationOpenState()))
			errorMap.put("EG_PT_MUTATION_WF_ACTION_ERROR", "Invalid action, OPEN action cannot be applied on an active workflow ");

		if (!CollectionUtils.isEmpty(errorMap))
			throw new CustomException(errorMap);
	}

	public void validateAlternateMobileNumberInformation(PropertyRequest request, Property propertyFromSearch) {
		
		Map<String, String> errorMap = new HashMap<>();
		Property property = request.getProperty();
		validateIds(request, errorMap);	
	

		List <String> alternateNumbersinRequest = new ArrayList<String>();
		for(OwnerInfo owner : property.getOwners()) {
			if(owner.getAlternatemobilenumber()!=null) {
				alternateNumbersinRequest.add(owner.getAlternatemobilenumber());
			}
		}
		
		if(alternateNumbersinRequest.isEmpty()) {
			throw new CustomException("EG_PT_ALTERNATE_NUMBERS_NOT_FOUND", "The alternate mobile number details are null");
		}
		
		Map<String, String> userToAlternateNumberMap = new HashMap<String,String>(); 
		
		for(OwnerInfo owner : propertyFromSearch.getOwners()) {
			userToAlternateNumberMap.put(owner.getUuid(), owner.getAlternatemobilenumber());
		}
		
		boolean isAlternateNumberSame = true;
		
		for(OwnerInfo owner : property.getOwners()) {
			if(userToAlternateNumberMap.get(owner.getUuid())!=null && userToAlternateNumberMap.get(owner.getUuid()).equals(owner.getAlternatemobilenumber()) ) {
					isAlternateNumberSame = true;
			}
			
			else {
				isAlternateNumberSame=false;
				break;
			}
		}
		
		if(isAlternateNumberSame) {
			throw new CustomException("EG_PT_ALTERNATE_EXISTS", "The alternate mobile number already exists for the owner");
		}
		
		for(OwnerInfo owner : property.getOwners()) {
			if(!userToAlternateNumberMap.containsKey(owner.getUuid())) {
				throw new CustomException("EG_PT_OWNER_DOES_NOT_EXIST", "New owner can not be added while updating alternate mobile number details");
			}
			
			else {
				
				if(owner.getMobileNumber().equals(owner.getAlternatemobilenumber())) {
					throw new CustomException("EG_PT_ALTERNATE_EXISTS", "The alternate mobile number should not be same as primary number");
				}
			}
		}
		
		if(!property.getStatus().equals(Status.ACTIVE)) {throw new CustomException("EG_PT_ALTERNATE_INACTIVE","Alternate number details cannot be updated if status is not active");}
	}

}
