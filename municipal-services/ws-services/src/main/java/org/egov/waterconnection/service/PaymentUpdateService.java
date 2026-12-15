package org.egov.waterconnection.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.DocumentContext;
import com.jayway.jsonpath.JsonPath;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.egov.tracer.model.CustomException;
import org.egov.waterconnection.config.WSConfiguration;
import org.egov.waterconnection.constants.WCConstants;
import org.egov.waterconnection.repository.InfrastructureChargeAssessmentRepository;
import org.egov.waterconnection.repository.ServiceRequestRepository;
import org.egov.waterconnection.repository.WaterDao;
import org.egov.waterconnection.util.NotificationUtil;
import org.egov.waterconnection.util.WaterServicesUtil;
import org.egov.waterconnection.validator.ValidateProperty;
import org.egov.waterconnection.web.models.*;
import org.egov.waterconnection.web.models.collection.PaymentDetail;
import org.egov.waterconnection.web.models.collection.PaymentRequest;
import org.egov.waterconnection.web.models.users.UserDetailResponse;
import org.egov.waterconnection.web.models.workflow.BusinessService;
import org.egov.waterconnection.web.models.workflow.ProcessInstance;
import org.egov.waterconnection.web.models.workflow.State;
import org.egov.waterconnection.workflow.WorkflowIntegrator;
import org.egov.waterconnection.workflow.WorkflowService;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import static org.egov.waterconnection.constants.WCConstants.*;
import static org.egov.waterconnection.constants.WCConstants.PENDING_FOR_PAYMENT_STATUS_CODE;

@Slf4j
@Service
public class PaymentUpdateService {

	@Autowired
	private ObjectMapper mapper;

	@Autowired
	private WSConfiguration config;

	@Autowired
	private WaterServiceImpl waterService;

	@Autowired
	private WorkflowIntegrator wfIntegrator;

	@Autowired
	private WorkflowService workflowService;

	@Autowired
	private WaterDao repo;

	@Autowired
	private ServiceRequestRepository serviceRequestRepository;

	@Autowired
	private ValidateProperty validateProperty;

	@Autowired
	private EnrichmentService enrichmentService;

	@Autowired
	private NotificationUtil notificationUtil;

	@Autowired
	private WorkflowNotificationService workflowNotificationService;

	@Autowired
	private WaterServicesUtil waterServiceUtil;

	@Autowired
	private MultiStateInstanceUtil centralInstanceUtil;

    @Autowired
    private InfrastructureChargeAssessmentRepository infraAssessmentRepository;

	/**
	 * After payment change the application status
	 *
	 * @param record payment request
	 */
	public void process(HashMap<String, Object> record) {
		try {
			PaymentRequest paymentRequest = mapper.convertValue(record, PaymentRequest.class);
			String tenantId = paymentRequest.getPayment().getTenantId();

			// Adding in MDC so that tracer can add it in header
			MDC.put(TENANTID_MDC_STRING, tenantId);

			boolean isServiceMatched = false;
			for (PaymentDetail paymentDetail : paymentRequest.getPayment().getPaymentDetails()) {
				if (WCConstants.WATER_SERVICE_BUSINESS_ID.equals(paymentDetail.getBusinessService()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptBusinessservice()) || 
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptDisconnectionBusinessservice()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getReconnectBusinessServiceName()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationWSBusinessServiceName()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationFeeBusinessServiceName())) {
					isServiceMatched = true;
				}
			}
			if (!isServiceMatched)
				return;
			User requestUser = paymentRequest.getRequestInfo().getUserInfo();
			String userUuid = requestUser != null ? requestUser.getUuid() : null;
			User resolvedUser = null;
			if (!StringUtils.isEmpty(userUuid)) {
				try {
					resolvedUser = fetchUser(userUuid, paymentRequest.getRequestInfo());
				} catch (CustomException ex) {
					log.warn("Failed to fetch user for uuid {}: {}. Falling back to internal microservice user.", userUuid, ex.getMessage());
				}
			}
			if (resolvedUser == null && !StringUtils.isEmpty(config.getEgovInternalMicroserviceUserUuid())
					&& !config.getEgovInternalMicroserviceUserUuid().equals(userUuid)) {
				try {
					resolvedUser = fetchUser(config.getEgovInternalMicroserviceUserUuid(), paymentRequest.getRequestInfo());
				} catch (CustomException ex) {
					log.warn("Failed to fetch fallback internal microservice user {}: {}", config.getEgovInternalMicroserviceUserUuid(), ex.getMessage());
				}
			}
			if (resolvedUser != null) {
				paymentRequest.getRequestInfo().setUserInfo(resolvedUser);
			} else if (requestUser == null) {
				paymentRequest.getRequestInfo().setUserInfo(User.builder()
						.uuid(config.getEgovInternalMicroserviceUserUuid())
						.type("SYSTEM")
						.roles(new ArrayList<>())
						.build());
			}
			for (PaymentDetail paymentDetail : paymentRequest.getPayment().getPaymentDetails()) {
				log.info("Consuming Business Service : {}" , paymentDetail.getBusinessService());
				SearchCriteria criteria = new SearchCriteria();
				if (paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptDisconnectionBusinessservice()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptReconnectionBusinessservice()) || 
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptBusinessservice()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationWSBusinessServiceName()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationFeeBusinessServiceName())) {
					criteria = SearchCriteria.builder()
							.tenantId(paymentRequest.getPayment().getTenantId())
							.applicationNumber(Stream.of(paymentDetail.getBill().getConsumerCode().toString()).collect(Collectors.toSet())).build();
				}
				criteria.setIsInternalCall(Boolean.TRUE);
				List<WaterConnection> waterConnections = waterService.search(criteria,
						paymentRequest.getRequestInfo());
				if (CollectionUtils.isEmpty(waterConnections)) {
					throw new CustomException("INVALID_RECEIPT",
							"No waterConnection found for consumerCode " + criteria.getApplicationNumber());
				}

				WaterConnection connection = waterConnections.get(0);

				WaterConnectionRequest waterConnectionRequest = WaterConnectionRequest.builder()
						.waterConnection(connection).requestInfo(paymentRequest.getRequestInfo()).build();

				Property property = validateProperty.getOrValidateProperty(waterConnectionRequest);
				RequestInfo requestInfo = waterConnectionRequest.getRequestInfo();
				if (requestInfo.getUserInfo().getRoles() == null) {
					requestInfo.getUserInfo().setRoles(new ArrayList<>());
				} else {
					requestInfo.getUserInfo().setRoles(new ArrayList<>(requestInfo.getUserInfo().getRoles()));
				}
				Role role = Role.builder().code("SYSTEM_PAYMENT").tenantId(property.getTenantId()).build();
				requestInfo.getUserInfo().getRoles().add(role);

				if(paymentDetail.getBusinessService().equalsIgnoreCase(config.getReconnectBusinessServiceName()))
					waterConnectionRequest.setReconnectRequest(true);

				String statusBeforePayment = connection.getApplicationStatus();

				waterConnectionRequest.getWaterConnection().getProcessInstance().setAction(WCConstants.ACTION_PAY);
				wfIntegrator.callWorkFlow(waterConnectionRequest, property);
				repo.updateWaterConnection(waterConnectionRequest, true);
				enrichmentService.enrichFileStoreIds(waterConnectionRequest);

				if (paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationWSBusinessServiceName()) || 
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationFeeBusinessServiceName()) || 
						waterServiceUtil.isMutationConnectionRequest(waterConnectionRequest)) {

					Map<String, Object> addDetails = connection.getAdditionalDetails() != null 
							? mapper.convertValue(connection.getAdditionalDetails(), Map.class) : Collections.emptyMap();
					boolean isOtpVerified = Boolean.parseBoolean(String.valueOf(addDetails.get("isOtpVerified")));
					if (isOtpVerified) {
						log.info("Processing OTP-verified mutation auto-activation for application: {}", connection.getApplicationNo());

						// Dynamically fetch roles required for FORWARD_TO_ZRO, APPROVE_MUTATION and ACTIVATE_MUTATION from workflow definition
						if (requestInfo.getUserInfo().getRoles() == null) {
							requestInfo.getUserInfo().setRoles(new ArrayList<>());
						}
						Set<String> requiredRoles = getRolesForActions(property.getTenantId(), requestInfo,
								config.getMutationWSBusinessServiceName(),
								WCConstants.FORWARD_TO_ZRO_CONST,
								WCConstants.APPROVE_MUTATION_CONST,
								WCConstants.ACTIVATE_MUTATION_CONST);
						if (CollectionUtils.isEmpty(requiredRoles)) {
							requiredRoles = new HashSet<>(Arrays.asList("WS_DEALING_CLERK", "WS_ZRO"));
						}
						for (String roleCode : requiredRoles) {
							boolean hasRole = requestInfo.getUserInfo().getRoles().stream()
									.anyMatch(r -> roleCode.equalsIgnoreCase(r.getCode()));
							if (!hasRole) {
								requestInfo.getUserInfo().getRoles().add(Role.builder().code(roleCode).tenantId(property.getTenantId()).build());
							}
						}

						// Step 0: FORWARD_TO_ZRO (PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION -> PENDING_APPROVAL_FOR_MUTATION)
						if (WCConstants.PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION_STATUS_CODE
								.equalsIgnoreCase(waterConnectionRequest.getWaterConnection().getApplicationStatus())) {
							waterConnectionRequest.getWaterConnection().getProcessInstance().setAction(WCConstants.FORWARD_TO_ZRO_CONST);
							wfIntegrator.callWorkFlow(waterConnectionRequest, property);
							repo.updateWaterConnection(waterConnectionRequest, true);
							waitForWorkflowPersistence();
						}

						// Step 1: APPROVE_MUTATION (PENDING_APPROVAL_FOR_MUTATION -> PENDING_FOR_MUTATION_ACTIVATION)
						waterConnectionRequest.getWaterConnection().getProcessInstance().setAction(WCConstants.APPROVE_MUTATION_CONST);
						wfIntegrator.callWorkFlow(waterConnectionRequest, property);
						repo.updateWaterConnection(waterConnectionRequest, true);

						// Step 2: ACTIVATE_MUTATION (PENDING_FOR_MUTATION_ACTIVATION -> CONNECTION_ACTIVATED)
						waitForWorkflowPersistence();
						waterConnectionRequest.getWaterConnection().getProcessInstance().setAction(WCConstants.ACTIVATE_MUTATION_CONST);
						wfIntegrator.callWorkFlow(waterConnectionRequest, property);

						// Step 3: Archive previous connection applications
						waterService.markOldApplication(waterConnectionRequest);

						// Step 4: Set terminal active status and persist
						waterConnectionRequest.getWaterConnection().setApplicationStatus(WCConstants.STATUS_APPROVED);
						waterConnectionRequest.getWaterConnection().setStatus(Connection.StatusEnum.ACTIVE);
						repo.updateWaterConnection(waterConnectionRequest, true);

						log.info("Mutation payment with OTP successful. Connection auto-activated to {} for application {}", 
								WCConstants.STATUS_APPROVED, connection.getApplicationNo());
					} else {
						waterConnectionRequest.getWaterConnection().setApplicationStatus(WCConstants.PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION_STATUS_CODE);
						repo.updateWaterConnection(waterConnectionRequest, true);
						log.info("Mutation payment without OTP successful. Moving to " + WCConstants.PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION_STATUS_CODE);
					}

				} else if (paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptDisconnectionBusinessservice()) ||
						WCConstants.DISCONNECT_WATER_CONNECTION.equalsIgnoreCase(connection.getApplicationType())) {

					waterConnectionRequest.getWaterConnection().setApplicationStatus(WCConstants.PENDING_APPROVAL_FOR_DISCONNECTION);
					repo.updateWaterConnection(waterConnectionRequest, false);
					log.info("Disconnection payment successful. Moving to " + WCConstants.PENDING_APPROVAL_FOR_DISCONNECTION);

				} else if (paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptReconnectionBusinessservice()) ||
						paymentDetail.getBusinessService().equalsIgnoreCase(config.getReconnectBusinessServiceName()) ||
						WCConstants.WATER_RECONNECTION.equalsIgnoreCase(connection.getApplicationType()) ||
						waterConnectionRequest.isReconnectRequest()) {

					waterConnectionRequest.getWaterConnection().setApplicationStatus(WCConstants.PENDING_APPROVAL_FOR_RECONNECTION);
					repo.updateWaterConnection(waterConnectionRequest, false);
					log.info("Reconnection payment successful. Moving to " + WCConstants.PENDING_APPROVAL_FOR_RECONNECTION);

				} else if ("PENDING_FOR_PAYMENT".equalsIgnoreCase(statusBeforePayment)) {
                    // The workflow transition for action 'PAY' in NewWS1 dynamically sets the applicationStatus 
					// (e.g., PENDING_FOR_EE_APPROVAL) inside wfIntegrator.callWorkFlow(). 
				    // Removed hardcoded 'PENDING_FOR_DOCUMENT_VERIFICATION' override so that the status returned by the workflow engine is preserved. 
					repo.updateWaterConnection(waterConnectionRequest, true);
                   log.info("First payment successful. Moving to " + waterConnectionRequest.getWaterConnection().getApplicationStatus());   
                } else if (WCConstants.PENDING_FOR_INFRA_PAYMENT_EE_STATUS_CODE.equalsIgnoreCase(statusBeforePayment)
                        || WCConstants.PENDING_FOR_INFRA_PAYMENT_ZRO_STATUS_CODE.equalsIgnoreCase(statusBeforePayment)) {
                    // PAY workflow transition should return the application to the reviewer
                    // encoded by NewWS1. Do not use the final-payment auto-activation path.
                    repo.updateWaterConnection(waterConnectionRequest, true);
                    InfrastructureChargeAssessment assessment = infraAssessmentRepository.findByApplication(
                            connection.getTenantId(), connection.getApplicationNo());
                    if (assessment != null && "PAYMENT_PENDING".equalsIgnoreCase(assessment.getStatus())) {
                        assessment.setStatus("ASSESSED");
                        assessment.setPendingAdditionalAmount(java.math.BigDecimal.ZERO.setScale(2));
                        assessment.setLastModifiedBy("SYSTEM_PAYMENT");
                        infraAssessmentRepository.save(assessment);
                    }
                    log.info("Additional infrastructure payment successful. applicationNo={}, resumedStatus={}",
                            connection.getApplicationNo(), waterConnectionRequest.getWaterConnection().getApplicationStatus());
                } else if ("PENDING_FOR_FINAL_PAYMENT".equalsIgnoreCase(statusBeforePayment) || "PENDING_FOR_ADDITIONAL_PAYMENT".equalsIgnoreCase(statusBeforePayment)) {

					waterConnectionRequest.getWaterConnection().setApplicationStatus("PENDING_FOR_CONNECTION_ACTIVATION");

					if ("NEW_WATER_CONNECTION".equalsIgnoreCase(connection.getApplicationType())) {
						repo.updateWaterConnection(waterConnectionRequest, true); // Still updatable

						Role clerkRole = Role.builder().code("WS_CLERK").tenantId(property.getTenantId()).build();
						requestInfo.getUserInfo().getRoles().add(clerkRole);

						waterConnectionRequest.getWaterConnection().getProcessInstance().setAction(WCConstants.ACTIVATE_CONNECTION_CONST);
						waterConnectionRequest.getWaterConnection().getProcessInstance().setComment("Auto Activation after Manual Payment");

						enrichmentService.postStatusEnrichment(waterConnectionRequest); // Generates K-Number
						wfIntegrator.callWorkFlow(waterConnectionRequest, property);

						waterConnectionRequest.getWaterConnection().setApplicationStatus("CONNECTION_ACTIVATED");
						waterConnectionRequest.getWaterConnection().setStatus(Connection.StatusEnum.ACTIVE);
						repo.updateWaterConnection(waterConnectionRequest, false); // Terminal state
						log.info("Final payment successful. Auto-Activated and K-Number generated.");
					} else {
						repo.updateWaterConnection(waterConnectionRequest, false);
					}
				}
			}
			sendNotificationForPayment(paymentRequest);
		} catch (Exception ex) {
			log.error("Failed to process payment topic message. Exception: ", ex);
		}
	}

	/**
	 *
	 * @param uuid
	 * @param requestInfo
	 * @return User
	 */
	private User fetchUser(String uuid, RequestInfo requestInfo) {
		StringBuilder uri = new StringBuilder();
		uri.append(config.getUserHost()).append(config.getUserSearchEndpoint());
		Map<String, Object> userSearchRequest = new HashMap<>();
		List<String> uuids = Arrays.asList(uuid);
		userSearchRequest.put("RequestInfo", requestInfo);
		userSearchRequest.put("uuid", uuids);
		Object response = serviceRequestRepository.fetchResult(uri, userSearchRequest);
		List<Object> users = new ArrayList<>();
		try {
			log.info("user info response" + mapper.writeValueAsString(response));
			DocumentContext context = JsonPath.parse(mapper.writeValueAsString(response));
			users = context.read("$.user");
		} catch (JsonProcessingException e) {
			log.error("error occured while parsing user info", e);
		}
		if (CollectionUtils.isEmpty(users)) {
			throw new CustomException("INVALID_SEARCH_ON_USER", "No user found on given criteria!!!");
		}
		return mapper.convertValue(users.get(0), User.class);
	}

	/**
	 *
	 * @param paymentRequest
	 */
	public void sendNotificationForPayment(PaymentRequest paymentRequest) {
		try {
			log.info("Payment Notification consumer :");
			boolean isServiceMatched = false;
			for (PaymentDetail paymentDetail : paymentRequest.getPayment().getPaymentDetails()) {
				String businessservice = paymentDetail.getBusinessService();
				if (WCConstants.WATER_SERVICE_BUSINESS_ID.equals(businessservice) 
						|| WATER_SERVICE_ONE_TIME_FEE_BUSINESS_ID.equals(businessservice)
						|| businessservice.equalsIgnoreCase(config.getMutationWSBusinessServiceName())
						|| businessservice.equalsIgnoreCase(config.getMutationFeeBusinessServiceName())
						|| businessservice.equalsIgnoreCase(config.getReceiptDisconnectionBusinessservice())) {
					isServiceMatched = true;
				}
			}
			if (!isServiceMatched)
				return;
			for (PaymentDetail paymentDetail : paymentRequest.getPayment().getPaymentDetails()) {
				log.info("Consuming Business Service : {}", paymentDetail.getBusinessService());
				if (WCConstants.WATER_SERVICE_BUSINESS_ID.equals(paymentDetail.getBusinessService())
						|| config.getReceiptBusinessservice().equals(paymentDetail.getBusinessService())
						|| paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationWSBusinessServiceName())
						|| paymentDetail.getBusinessService().equalsIgnoreCase(config.getMutationFeeBusinessServiceName())
						|| paymentDetail.getBusinessService().equalsIgnoreCase(config.getReceiptDisconnectionBusinessservice())) {
					SearchCriteria criteria = new SearchCriteria();
					if (WCConstants.WATER_SERVICE_BUSINESS_ID.equals(paymentDetail.getBusinessService())) {
						criteria = SearchCriteria.builder()
								.tenantId(paymentRequest.getPayment().getTenantId())
								.connectionNumber(Stream.of(paymentDetail.getBill().getConsumerCode().toString()).collect(Collectors.toSet())).build();
					} else {
						criteria = SearchCriteria.builder()
								.tenantId(paymentRequest.getPayment().getTenantId())
								.applicationNumber(Stream.of(paymentDetail.getBill().getConsumerCode().toString()).collect(Collectors.toSet())).build();
					}
					criteria.setIsInternalCall(Boolean.TRUE);
					List<WaterConnection> waterConnections = waterService.search(criteria,
							paymentRequest.getRequestInfo());
					if (CollectionUtils.isEmpty(waterConnections)) {
						throw new CustomException("INVALID_RECEIPT", "No waterConnection found for the consumerCode "
								+ paymentDetail.getBill().getConsumerCode());
					}
					Collections.sort(waterConnections,
							Comparator.comparing(wc -> wc.getAuditDetails().getLastModifiedTime()));
					long count = waterConnections.stream().count();
					Optional<WaterConnection> connections = Optional
							.of(waterConnections.stream().skip(count - 1).findFirst().get());
					WaterConnectionRequest waterConnectionRequest = WaterConnectionRequest.builder()
							.waterConnection(connections.get()).requestInfo(paymentRequest.getRequestInfo())
							.build();
					if(!(waterConnectionRequest.getWaterConnection().getApplicationType().equalsIgnoreCase(WCConstants.WATER_RECONNECTION)) && !(waterConnectionRequest.getWaterConnection().getApplicationType().equalsIgnoreCase(WCConstants.DISCONNECT_WATER_CONNECTION)) )
						sendPaymentNotification(waterConnectionRequest, paymentDetail);
				}
			}
		} catch (Exception ex) {
			log.error("Failed to process payment topic message. Exception: ", ex);
		}
	}

	/**
	 *
	 * @param waterConnectionRequest
	 */
	public void sendPaymentNotification(WaterConnectionRequest waterConnectionRequest, PaymentDetail paymentDetail) {
		User userInfoCopy = waterConnectionRequest.getRequestInfo().getUserInfo();
		User userInfo = notificationUtil.getInternalMicroserviceUser(waterConnectionRequest.getWaterConnection().getTenantId());
		waterConnectionRequest.getRequestInfo().setUserInfo(userInfo);

		Property property = validateProperty.getOrValidateProperty(waterConnectionRequest);

		waterConnectionRequest.getRequestInfo().setUserInfo(userInfoCopy);
		List<String> configuredChannelNames =  notificationUtil.fetchChannelList(waterConnectionRequest.getRequestInfo(), waterConnectionRequest.getWaterConnection().getTenantId(), WATER_SERVICE_BUSINESS_ID, waterConnectionRequest.getWaterConnection().getProcessInstance().getAction());
		String tenantId = centralInstanceUtil.getStateLevelTenant(property.getTenantId());

		if (configuredChannelNames.contains(CHANNEL_NAME_EVENT)) {
			if (config.getIsUserEventsNotificationEnabled() != null && config.getIsUserEventsNotificationEnabled()) {
				EventRequest eventRequest = getEventRequest(waterConnectionRequest, property, paymentDetail);
				if (eventRequest != null) {
					notificationUtil.sendEventNotification(eventRequest, tenantId);
				}
			}
		}

		if (configuredChannelNames.contains(CHANNEL_NAME_SMS)) {
			if (config.getIsSMSEnabled() != null && config.getIsSMSEnabled()) {
				List<SMSRequest> smsRequests = getSmsRequest(waterConnectionRequest, property, paymentDetail);
				if (!CollectionUtils.isEmpty(smsRequests)) {
					notificationUtil.sendSMS(smsRequests, tenantId);
				}

			}
		}

		if (config.getWhatsappNotificationsEnabled() != null && config.getWhatsappNotificationsEnabled()) {
			List<WhatsAppRequest> whatsappRequests = getWhatsAppRequest(waterConnectionRequest, property, paymentDetail);
			if (!CollectionUtils.isEmpty(whatsappRequests)) {
				notificationUtil.sendWhatsApp(whatsappRequests, tenantId);
			}
		}


		if(configuredChannelNames.contains(CHANNEL_NAME_EMAIL)) {
			if (config.getIsEmailNotificationEnabled() != null && config.getIsEmailNotificationEnabled()) {
				List<EmailRequest> emailRequests = getEmailRequest(waterConnectionRequest, property, paymentDetail);
				if (!CollectionUtils.isEmpty(emailRequests)) {
					notificationUtil.sendEmail(emailRequests, tenantId);
				}
			}
		}

	}

	/**
	 *
	 * @param request
	 * @param property
	 * @return
	 */
	private EventRequest getEventRequest(WaterConnectionRequest request, Property property, PaymentDetail paymentDetail) {

		if(paymentDetail.getTotalAmountPaid().intValue() == 0)
			return null;

		String localizationMessage = notificationUtil
				.getLocalizationMessages(property.getTenantId(), request.getRequestInfo());

		String applicationStatus = request.getWaterConnection().getApplicationStatus();
		String notificationTemplate = WCConstants.PAYMENT_NOTIFICATION_APP;
		ProcessInstance workflow = request.getWaterConnection().getProcessInstance();
		StringBuilder builder = new StringBuilder();
		int reqType;

		//Condition to assign Disconnection application Payment Notification code
		if ((!workflow.getAction().equalsIgnoreCase(WCConstants.ACTIVATE_CONNECTION)) &&
				(!workflow.getAction().equalsIgnoreCase(APPROVE_CONNECTION)) && waterServiceUtil.isDisconnectConnectionRequest(request)) {
			reqType = DISCONNECT_CONNECTION;
			notificationTemplate = notificationUtil.getCustomizedMsgForInAppForPayment(workflow.getAction(), applicationStatus, reqType);
		}

		String message = notificationUtil.getMessageTemplate(notificationTemplate, localizationMessage);

		if (message == null) {
			log.info("No message template found for, {} " + WCConstants.PAYMENT_NOTIFICATION_APP);
			return null;
		}
		Map<String, String> mobileNumbersAndNames = new HashMap<>();
		Map<String, String> mapOfPhnoAndUUIDs = new HashMap<>();

		Set<String> ownersMobileNumbers = new HashSet<>();

		property.getOwners().forEach(owner -> {
			if (owner.getMobileNumber() != null)
				ownersMobileNumbers.add(owner.getMobileNumber());
		});
		//send the notification to the connection holders
		if (!CollectionUtils.isEmpty(request.getWaterConnection().getConnectionHolders())) {
			request.getWaterConnection().getConnectionHolders().forEach(holder -> {
				if (!StringUtils.isEmpty(holder.getMobileNumber())) {
					ownersMobileNumbers.add(holder.getMobileNumber());
				}
			});
		}

		for(String mobileNumber:ownersMobileNumbers) {
			UserDetailResponse userDetailResponse = workflowNotificationService.fetchUserByUsername(mobileNumber, request.getRequestInfo(), request.getWaterConnection().getTenantId());
			if(!CollectionUtils.isEmpty(userDetailResponse.getUser()))
			{
				OwnerInfo user = userDetailResponse.getUser().get(0);
				mobileNumbersAndNames.put(user.getMobileNumber(),user.getName());
				mapOfPhnoAndUUIDs.put(user.getMobileNumber(),user.getUuid());
			}
			else
			{	log.info("No User for mobile {} skipping event", mobileNumber);}

		}

		//Send the notification to applicant
		if(!org.apache.commons.lang.StringUtils.isEmpty(request.getRequestInfo().getUserInfo().getMobileNumber()))
		{
			mobileNumbersAndNames.put(request.getRequestInfo().getUserInfo().getMobileNumber(), request.getRequestInfo().getUserInfo().getName());
			mapOfPhnoAndUUIDs.put(request.getRequestInfo().getUserInfo().getMobileNumber(), request.getRequestInfo().getUserInfo().getUuid());
		}
		Map<String, String> getReplacedMessage = workflowNotificationService.getMessageForMobileNumber(mobileNumbersAndNames, request,
				message, property);
		Map<String, String> mobileNumberAndMesssage = replacePaymentInfo(getReplacedMessage, paymentDetail);
		Set<String> mobileNumbers = mobileNumberAndMesssage.keySet().stream().collect(Collectors.toSet());
		if (CollectionUtils.isEmpty(mapOfPhnoAndUUIDs.keySet())) {
			log.info("UUID search failed!");
		}
		List<Event> events = new ArrayList<>();
		for (String mobile : mobileNumbers) {
			if (null == mapOfPhnoAndUUIDs.get(mobile) || null == mobileNumberAndMesssage.get(mobile)) {
				log.error("No UUID/SMS for mobile {} skipping event", mobile);
				continue;
			}
			List<String> toUsers = new ArrayList<>();
			toUsers.add(mapOfPhnoAndUUIDs.get(mobile));
			Recepient recepient = Recepient.builder().toUsers(toUsers).toRoles(null).build();
			Action action = workflowNotificationService.getActionForEventNotification(mobileNumberAndMesssage, mobile, request, property);
			events.add(Event.builder().tenantId(property.getTenantId())
					.description(mobileNumberAndMesssage.get(mobile)).eventType(WCConstants.USREVENTS_EVENT_TYPE)
					.name(WCConstants.USREVENTS_EVENT_NAME).postedBy(WCConstants.USREVENTS_EVENT_POSTEDBY)
					.source(Source.WEBAPP).recepient(recepient).eventDetails(null).actions(action).build());
		}
		if (!CollectionUtils.isEmpty(events)) {
			return EventRequest.builder().requestInfo(request.getRequestInfo()).events(events).build();
		} else {
			return null;
		}
	}

	/**
	 *
	 * @param waterConnectionRequest
	 * @param property
	 * @return
	 */
	private List<SMSRequest> getSmsRequest(WaterConnectionRequest waterConnectionRequest,
										   Property property, PaymentDetail paymentDetail) {

		if(paymentDetail.getTotalAmountPaid().intValue() == 0)
			return null;

		String localizationMessage = notificationUtil.getLocalizationMessages(property.getTenantId(),
				waterConnectionRequest.getRequestInfo());

		String applicationStatus = waterConnectionRequest.getWaterConnection().getApplicationStatus();
		String notificationTemplate = WCConstants.PAYMENT_NOTIFICATION_SMS;
		ProcessInstance workflow = waterConnectionRequest.getWaterConnection().getProcessInstance();
		StringBuilder builder = new StringBuilder();
		int reqType;

		//Condition to assign Disconnection application Payment Notification code
		if ((!workflow.getAction().equalsIgnoreCase(WCConstants.ACTIVATE_CONNECTION)) &&
				(!workflow.getAction().equalsIgnoreCase(APPROVE_CONNECTION)) && waterServiceUtil.isDisconnectConnectionRequest(waterConnectionRequest)) {
			reqType = DISCONNECT_CONNECTION;
			notificationTemplate = notificationUtil.getCustomizedMsgForSMSForPayment(workflow.getAction(), applicationStatus, reqType);
		}

		String message = notificationUtil.getMessageTemplate(notificationTemplate, localizationMessage);

		if (message == null) {
			log.info("No message template found for, {} " + WCConstants.PAYMENT_NOTIFICATION_SMS);
			return Collections.emptyList();
		}
		Map<String, String> mobileNumbersAndNames = new HashMap<>();
		property.getOwners().forEach(owner -> {
			if (owner.getMobileNumber() != null)
				mobileNumbersAndNames.put(owner.getMobileNumber(), owner.getName());
		});
		//send the notification to the connection holders
		if (!CollectionUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionHolders())) {
			waterConnectionRequest.getWaterConnection().getConnectionHolders().forEach(holder -> {
				if (!StringUtils.isEmpty(holder.getMobileNumber())) {
					mobileNumbersAndNames.put(holder.getMobileNumber(), holder.getName());
				}
			});
		}

		//Send the notification to applicant
		if(!org.apache.commons.lang.StringUtils.isEmpty(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber()))
		{
			mobileNumbersAndNames.put(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber(), waterConnectionRequest.getRequestInfo().getUserInfo().getName());
		}

		Map<String, String> getReplacedMessage = workflowNotificationService.getMessageForMobileNumber(mobileNumbersAndNames,
				waterConnectionRequest, message, property);
		Map<String, String> mobileNumberAndMessage = replacePaymentInfo(getReplacedMessage, paymentDetail);
		List<SMSRequest> smsRequest = new ArrayList<>();
		mobileNumberAndMessage.forEach((mobileNumber, msg) -> {
			SMSRequest req = SMSRequest.builder().mobileNumber(mobileNumber).message(msg).category(Category.TRANSACTION).build();
			smsRequest.add(req);
		});
		return smsRequest;
	}


	/**
	 * Creates email request for each owner
	 *
	 * @param waterConnectionRequest Water Connection Request
	 * @param property Property Object
	 * @param paymentDetail Payment Detail Object
	 * @return List of EmailRequest
	 */
	private List<EmailRequest> getEmailRequest(WaterConnectionRequest waterConnectionRequest,
											   Property property, PaymentDetail paymentDetail) {

		if(paymentDetail.getTotalAmountPaid().intValue() == 0)
			return null;

		String localizationMessage = notificationUtil.getLocalizationMessages(property.getTenantId(),
				waterConnectionRequest.getRequestInfo());

		String applicationStatus = waterConnectionRequest.getWaterConnection().getApplicationStatus();
		String notificationTemplate = PAYMENT_NOTIFICATION_EMAIL;
		ProcessInstance workflow = waterConnectionRequest.getWaterConnection().getProcessInstance();
		StringBuilder builder = new StringBuilder();
		int reqType;

		//Condition to assign Disconnection application Payment Notification code
		if ((!workflow.getAction().equalsIgnoreCase(WCConstants.ACTIVATE_CONNECTION)) &&
				(!workflow.getAction().equalsIgnoreCase(APPROVE_CONNECTION)) && waterServiceUtil.isDisconnectConnectionRequest(waterConnectionRequest)) {
			reqType = DISCONNECT_CONNECTION;
			notificationTemplate = notificationUtil.getCustomizedMsgForEmailForPayment(workflow.getAction(), applicationStatus, reqType);
		}

		String message = notificationUtil.getMessageTemplate(notificationTemplate, localizationMessage);

		if (message == null) {
			log.info("No message template found for, {} " + WCConstants.PAYMENT_NOTIFICATION_EMAIL);
			return Collections.emptyList();
		}

		Map<String, String> mobileNumbersAndNames = new HashMap<>();
		Set<String> mobileNumbers = new HashSet<>();

		//Send the notification to all owners
		Set<String> ownersUuids = new HashSet<>();

		property.getOwners().forEach(owner -> {
			if (owner.getUuid() != null)
				ownersUuids.add(owner.getUuid());
		});

		//send the notification to the connection holders
		if (!CollectionUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionHolders())) {
			waterConnectionRequest.getWaterConnection().getConnectionHolders().forEach(holder -> {
				if (!org.apache.commons.lang.StringUtils.isEmpty(holder.getUuid())) {
					ownersUuids.add(holder.getUuid());
				}
			});
		}

		UserDetailResponse userDetailResponse = workflowNotificationService.fetchUserByUUID(ownersUuids, waterConnectionRequest.getRequestInfo(), waterConnectionRequest.getWaterConnection().getTenantId());
		for (OwnerInfo user : userDetailResponse.getUser()) {
			mobileNumbersAndNames.put(user.getMobileNumber(), user.getName());
		}

		mobileNumbers.addAll(mobileNumbersAndNames.keySet());

		Map<String, String> mobileNumberAndEmailId = new HashMap<>();
		for (OwnerInfo user : userDetailResponse.getUser()) {
			mobileNumberAndEmailId.put(user.getMobileNumber(), user.getEmailId());
		}

		//Send the notification to applicant
		if (!StringUtils.isEmpty(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber())) {
			mobileNumbersAndNames.put(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber(), waterConnectionRequest.getRequestInfo().getUserInfo().getName());
			mobileNumbers.add(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber());
			mobileNumberAndEmailId.put(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber(), waterConnectionRequest.getRequestInfo().getUserInfo().getEmailId());
		}

		Map<String, String> getReplacedMessage = workflowNotificationService.getMessageForMobileNumber(mobileNumbersAndNames,
				waterConnectionRequest, message, property);

		Map<String, String> mobileNumberAndMessage =replacePaymentInfo(getReplacedMessage, paymentDetail);
		List<EmailRequest> emailRequest = new LinkedList<>();
		for (Map.Entry<String, String> entryset : mobileNumberAndEmailId.entrySet()) {
			String customizedMsg = mobileNumberAndMessage.get(entryset.getKey());
			String subject = customizedMsg.substring(customizedMsg.indexOf("<h2>")+4,customizedMsg.indexOf("</h2>"));
			String body = customizedMsg.substring(customizedMsg.indexOf("</h2>")+5);
			Email emailobj = Email.builder().emailTo(Collections.singleton(entryset.getValue())).isHTML(true).body(body).subject(subject).build();
			EmailRequest email = new EmailRequest(waterConnectionRequest.getRequestInfo(),emailobj);
			emailRequest.add(email);
		}
		return emailRequest;

	}

	/**
	 *
	 * @param mobileAndMessage
	 * @param paymentDetail
	 * @return replaced message
	 */
	private Map<String, String> replacePaymentInfo(Map<String, String> mobileAndMessage, PaymentDetail paymentDetail) {
		Map<String, String> messageToReturn = new HashMap<>();
		for (Map.Entry<String, String> mobAndMesg : mobileAndMessage.entrySet()) {
			String message = mobAndMesg.getValue();
			if (message.contains("{Amount paid}")) {
				message = message.replace("{Amount paid}", paymentDetail.getTotalAmountPaid().toString());
			}
			if (message.contains("{Billing Period}")) {
				int fromDateLength = (int) (Math.log10(paymentDetail.getBill().getBillDetails().get(0).getFromPeriod()) + 1);
				LocalDate fromDate = Instant
						.ofEpochMilli(fromDateLength > 10 ? paymentDetail.getBill().getBillDetails().get(0).getFromPeriod() :
								paymentDetail.getBill().getBillDetails().get(0).getFromPeriod() * 1000)
						.atZone(ZoneId.systemDefault()).toLocalDate();
				int toDateLength = (int) (Math.log10(paymentDetail.getBill().getBillDetails().get(0).getToPeriod()) + 1);
				LocalDate toDate = Instant
						.ofEpochMilli(toDateLength > 10 ? paymentDetail.getBill().getBillDetails().get(0).getToPeriod() :
								paymentDetail.getBill().getBillDetails().get(0).getToPeriod() * 1000)
						.atZone(ZoneId.systemDefault()).toLocalDate();
				StringBuilder builder = new StringBuilder();
				DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy");
				String billingPeriod = builder.append(fromDate.format(formatter)).append(" - ").append(toDate.format(formatter)).toString();
				message = message.replace("{Billing Period}", billingPeriod);
			}

			if (message.contains("{receipt download link}")){
				String link = config.getNotificationUrl() + config.getMyPaymentsLink();
				link = link.replace("$consumerCode", paymentDetail.getBill().getConsumerCode());
				link = link.replace("$tenantId", paymentDetail.getTenantId());
				link = link.replace("$businessService", paymentDetail.getBusinessService());
				link = link.replace("$receiptNumber", paymentDetail.getReceiptNumber());
				link = link.replace("$mobile", mobAndMesg.getKey());
				link = waterServiceUtil.getShortnerURL(link);
				message = message.replace("{receipt download link}",link);
			}

			messageToReturn.put(mobAndMesg.getKey(), message);
		}
		return messageToReturn;
	}

	private List<WhatsAppRequest> getWhatsAppRequest(WaterConnectionRequest waterConnectionRequest,
										   Property property, PaymentDetail paymentDetail) {
		if(paymentDetail.getTotalAmountPaid().intValue() == 0)
			return null;

		Map<String, String> mobileNumbersAndNames = new HashMap<>();
		Set<String> mobileNumbers = new HashSet<>();
		Set<String> ownersUuids = new HashSet<>();

		property.getOwners().forEach(owner -> {
			if (owner.getUuid() != null)
				ownersUuids.add(owner.getUuid());
		});
		if (!CollectionUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionHolders())) {
			waterConnectionRequest.getWaterConnection().getConnectionHolders().forEach(holder -> {
				if (!org.apache.commons.lang.StringUtils.isEmpty(holder.getUuid())) {
					ownersUuids.add(holder.getUuid());
				}
			});
		}

		UserDetailResponse userDetailResponse = workflowNotificationService.fetchUserByUUID(ownersUuids, waterConnectionRequest.getRequestInfo(), waterConnectionRequest.getWaterConnection().getTenantId());
		if (userDetailResponse != null && !CollectionUtils.isEmpty(userDetailResponse.getUser())) {
			for (OwnerInfo user : userDetailResponse.getUser()) {
				mobileNumbersAndNames.put(user.getMobileNumber(), user.getName());
			}
		}

		mobileNumbers.addAll(mobileNumbersAndNames.keySet());

		if (waterConnectionRequest.getRequestInfo().getUserInfo() != null && 
			!org.apache.commons.lang.StringUtils.isEmpty(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber())) {
			mobileNumbersAndNames.put(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber(), waterConnectionRequest.getRequestInfo().getUserInfo().getName());
			mobileNumbers.add(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber());
		}

		List<WhatsAppRequest> whatsappRequests = new ArrayList<>();
		mobileNumbersAndNames.forEach((mobileNumber, name) -> {
			String citizenName = name != null ? name : "Citizen";

			String appType = waterConnectionRequest.getWaterConnection().getApplicationType();
			String serviceName = "Water Connection";
			if (NEW_WATER_CONNECTION.equalsIgnoreCase(appType)) {
				serviceName = "New Water Connection";
			} else if (MODIFY_WATER_CONNECTION.equalsIgnoreCase(appType)) {
				serviceName = "Modify Water Connection";
			} else if (MUTATION_WATER_CONNECTION.equalsIgnoreCase(appType)) {
				serviceName = "Water Connection Mutation";
			} else if (DISCONNECT_WATER_CONNECTION.equalsIgnoreCase(appType)) {
				serviceName = "Water Connection Disconnection";
			} else if (WATER_RECONNECTION.equalsIgnoreCase(appType)) {
				serviceName = "Water Connection Reconnection";
			} else if (appType != null) {
				serviceName = appType;
			}

			String knoOrSrn = !StringUtils.isEmpty(waterConnectionRequest.getWaterConnection().getConnectionNo())
					? waterConnectionRequest.getWaterConnection().getConnectionNo()
					: waterConnectionRequest.getWaterConnection().getApplicationNo();

			String amount = paymentDetail.getTotalAmountPaid() != null
					? paymentDetail.getTotalAmountPaid().toPlainString()
					: "0";

			Long receiptTimestamp = paymentDetail.getReceiptDate() != null ? paymentDetail.getReceiptDate() : System.currentTimeMillis();
			LocalDate paymentDate = Instant.ofEpochMilli(receiptTimestamp)
					.atZone(ZoneId.systemDefault()).toLocalDate();
			DateTimeFormatter dateFormatter = DateTimeFormatter.ofPattern("dd-MMM-yyyy", Locale.ENGLISH);
			String formattedDate = paymentDate.format(dateFormatter);

			List<String> parameters = Arrays.asList(
					citizenName,
					serviceName,
					knoOrSrn,
					amount,
					formattedDate
			);

			WhatsAppRequest req = WhatsAppRequest.builder()
					.mobileNumber(mobileNumber)
					.templateName(config.getPaymentTemplateName())
					.parameters(parameters)
					.build();
			whatsappRequests.add(req);
		});
		return whatsappRequests;
	}

	public void noPaymentWorkflow(WaterConnectionRequest request, Property property, RequestInfo requestInfo) {
		if (!"NEW_WATER_CONNECTION".equalsIgnoreCase(request.getWaterConnection().getApplicationType())) {
			return;
		}

		WaterConnection waterRequest = request.getWaterConnection();

		// Action APPROVE_FOR_CONNECTION already transitioned workflow to PENDING_FOR_CONNECTION_ACTIVATION.
		// Directly trigger ACTIVATE_CONNECTION with WS_CLERK role to auto-activate and generate K-Number.
		waterRequest.getProcessInstance().setAction(WCConstants.ACTIVATE_CONNECTION_CONST);
		waterRequest.getProcessInstance().setComment("Auto Activation for Zero Balance");

		Role clerkRole = Role.builder().code("WS_CLERK").tenantId(property.getTenantId()).build();
		requestInfo.getUserInfo().getRoles().add(clerkRole);

		enrichmentService.postStatusEnrichment(request);
		wfIntegrator.callWorkFlow(request, property);

		waterRequest.setApplicationStatus("CONNECTION_ACTIVATED");
		waterRequest.setStatus(Connection.StatusEnum.ACTIVE);
		repo.updateWaterConnection(request, true);
	}

	/**
	 * Dynamically extracts authorized roles for the specified workflow actions from the BusinessService definition.
	 *
	 * @param tenantId Tenant ID
	 * @param requestInfo RequestInfo
	 * @param businessServiceName Workflow Business Service name (e.g. mutationWSConnection)
	 * @param actions Target actions (e.g. APPROVE_MUTATION, ACTIVATE_MUTATION)
	 * @return Set of role codes configured in workflow for the given actions
	 */
	private void waitForWorkflowPersistence() {
		try {
			Thread.sleep(10000);
		} catch (InterruptedException e) {
			log.error("Interrupted while waiting for workflow persistence", e);
			Thread.currentThread().interrupt();
		}
	}

	private Set<String> getRolesForActions(String tenantId, RequestInfo requestInfo, String businessServiceName, String... actions) {
		Set<String> roles = new HashSet<>();
		try {
			BusinessService businessService = workflowService.getBusinessService(tenantId, requestInfo, businessServiceName);
			if (businessService != null && !CollectionUtils.isEmpty(businessService.getStates())) {
				Set<String> targetActions = new HashSet<>(Arrays.asList(actions));
				for (State state : businessService.getStates()) {
					if (!CollectionUtils.isEmpty(state.getActions())) {
						for (org.egov.waterconnection.web.models.workflow.Action action : state.getActions()) {
							if (targetActions.contains(action.getAction()) && !CollectionUtils.isEmpty(action.getRoles())) {
								roles.addAll(action.getRoles());
							}
						}
					}
				}
			}
		} catch (Exception e) {
			log.error("Failed to dynamically fetch workflow roles for businessService: {}", businessServiceName, e);
		}
		return roles;
	}
}
