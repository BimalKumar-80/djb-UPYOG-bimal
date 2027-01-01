package org.egov.wscalculation.service;

import java.text.DateFormat;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.Map.Entry;

import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.egov.wscalculation.config.WSCalculationConfiguration;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.service.MeterAccountService;
import org.egov.wscalculation.constants.WSCalculationConstant;
import org.egov.wscalculation.repository.ServiceRequestRepository;
import org.egov.wscalculation.util.CalculatorUtil;
import org.egov.wscalculation.util.NotificationUtil;
import org.egov.wscalculation.util.WSCalculationUtil;
import org.egov.wscalculation.web.models.*;
import org.egov.wscalculation.web.models.users.User;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;
import org.springframework.util.StringUtils;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.DocumentContext;
import com.jayway.jsonpath.JsonPath;

import lombok.extern.slf4j.Slf4j;

import static org.egov.wscalculation.constants.WSCalculationConstant.*;
import static org.egov.wscalculation.constants.WSCalculationConstant.ACTION_FOR_DEMAND;
import static org.springframework.util.StringUtils.capitalize;

@Component
@Slf4j
public class PaymentNotificationService {

	@Autowired
	private CalculatorUtil calculatorUtil;

	@Autowired
	private NotificationUtil notificationUtil;

	@Autowired
	private WSCalculationConfiguration config;

	@Autowired
	private ServiceRequestRepository serviceRequestRepository;

	@Autowired
	private ObjectMapper mapper;

	@Autowired
	private WSCalculationUtil wSCalculationUtil;

	/** Independent DJB recipient/account lookup. Non-DJB notifications retain the legacy flow. */
	@Autowired
	private MeterAccountService meterAccountService;


	String tenantId = "tenantId";
	String serviceName = "serviceName";
	String consumerCode = "consumerCode";
	String totalBillAmount = "billAmount";
	String dueDate = "dueDate";

	String applicationNumberReplacer = "$applicationNumber";

	/**
	 * @param record record is bill response.
	 * @param topic  topic is bill generation topic for water.
	 */
	@SuppressWarnings("unchecked")
	public void process(HashMap<String, Object> record, String topic) {
		try {
			HashMap<String, Object> billRes = (HashMap<String, Object>) record.get("billResponse");
			String jsonString = new JSONObject(billRes).toString();
			DocumentContext context = JsonPath.parse(jsonString);
			HashMap<String, String> mappedRecord = mapRecords(context);
			Map<String, Object> info = (Map<String, Object>) record.get("requestInfo");
			RequestInfo requestInfo = mapper.convertValue(info, RequestInfo.class);

			if (requestInfo == null) {
				log.warn("Skipping bill notification: RequestInfo is missing");
				return;
			}

			if (ONE_TIME_FEE_SERVICE_FIELD.equalsIgnoreCase(mappedRecord.get(serviceName))
					|| (mappedRecord.get(consumerCode) != null
					&& mappedRecord.get(consumerCode).startsWith("WS_AP/"))) {
				log.info("Skipping connection-level bill notification for application {}",
						mappedRecord.get(consumerCode));
				return;
			}

			org.egov.common.contract.request.User userInfoCopy = requestInfo.getUserInfo();
			String userTenantId = userInfoCopy != null && StringUtils.hasText(userInfoCopy.getTenantId())
					? userInfoCopy.getTenantId() : mappedRecord.get(tenantId);
			if (StringUtils.hasText(userTenantId) && userTenantId.contains(".")) {
				userTenantId = userTenantId.substring(0, userTenantId.indexOf('.'));
			}
			org.egov.common.contract.request.User userInfo =
					notificationUtil.getInternalMicroserviceUser(userTenantId);
			requestInfo.setUserInfo(userInfo);

			/*
			 * DJB Meter Accounts are independent of Water Connection and Property records.
			 * Route their bill notifications through the account registry and return before
			 * the legacy Water Connection/Property lookup below. Other tenants continue to
			 * use the existing workflow-based notification path unchanged.
			 */
			if (isDjbTenant(mappedRecord.get(tenantId))) {
				processDjbMeterAccountNotification(mappedRecord, topic, requestInfo, userInfoCopy);
				return;
			}

			List<WaterConnection> waterConnectionList = calculatorUtil.getWaterConnection(requestInfo,
					mappedRecord.get(consumerCode), mappedRecord.get(tenantId));
			if (CollectionUtils.isEmpty(waterConnectionList)) {
				log.warn("No Water Connection found for connection number {}", mappedRecord.get(consumerCode));
				return;
			}
			WaterConnection waterConnection = waterConnectionList.get(waterConnectionList.size() - 1);
			if (waterConnection == null) {
				log.warn("Water Connection search returned a null record for {}", mappedRecord.get(consumerCode));
				return;
			}
			WaterConnectionRequest waterConnectionRequest = WaterConnectionRequest.builder()
					.waterConnection(waterConnection).requestInfo(requestInfo).build();

			Property property = wSCalculationUtil.getProperty(waterConnectionRequest);

			waterConnectionRequest.getRequestInfo().setUserInfo(userInfoCopy);

			List<String> configuredChannelNames = notificationUtil.fetchChannelList(waterConnectionRequest.getRequestInfo(), waterConnectionRequest.getWaterConnection().getTenantId(), "WS", waterConnectionRequest.getWaterConnection().getProcessInstance().getAction());

			if (configuredChannelNames.contains(CHANNEL_NAME_EVENT)) {
				if (config.getIsUserEventsNotificationEnabled() != null && config.getIsUserEventsNotificationEnabled()) {
					if (mappedRecord.get(serviceName).equalsIgnoreCase(WSCalculationConstant.SERVICE_FIELD_VALUE_WS)) {
						if (waterConnection == null) {
							throw new CustomException("EG_WS_WATER_CONNECTION_NOT_FOUND",
									"Water Connection are not present for " + mappedRecord.get(consumerCode)
											+ " connection no");
						}
						EventRequest eventRequest = getEventRequest(mappedRecord, waterConnectionRequest, topic, property);
						if (eventRequest != null) {
							log.info("In App Notification :: -> " + mapper.writeValueAsString(eventRequest));
							notificationUtil.sendEventNotification(eventRequest);
						}
					}
				}
			}

			if (configuredChannelNames.contains(CHANNEL_NAME_SMS)) {
				if (config.getIsSMSEnabled() != null && config.getIsSMSEnabled()) {
					if (mappedRecord.get(serviceName).equalsIgnoreCase(WSCalculationConstant.SERVICE_FIELD_VALUE_WS)) {
						if (waterConnection == null) {
							throw new CustomException("EG_WS_WATER_CONNECTION_NOT_FOUND",
									"Water Connection are not present for " + mappedRecord.get(consumerCode)
											+ " connection no");
						}
						List<SMSRequest> smsRequests = getSmsRequest(mappedRecord, waterConnectionRequest, topic, property);
						if (!CollectionUtils.isEmpty(smsRequests)) {
							log.info("SMS Notification :: -> " + mapper.writeValueAsString(smsRequests));
							notificationUtil.sendSMS(smsRequests);
						}
					}
				}
			}

		} catch (Exception ex) {
			log.error("Error occurred while processing the record: ", ex);
		}
	}
	private boolean isDjbTenant(String tenantId) {
		return StringUtils.hasText(tenantId)
				&& ("dl.djb".equalsIgnoreCase(tenantId.trim())
				|| tenantId.trim().toLowerCase(Locale.ROOT).startsWith("dl.djb."));
	}

	/**
	 * Sends bill-generation notifications using the independent Meter Account.
	 * This method must not call Water Connection Search or Property Search.
	 */
	private void processDjbMeterAccountNotification(HashMap<String, String> mappedRecord, String topic,
			RequestInfo requestInfo, org.egov.common.contract.request.User originalUserInfo) {
		String service = mappedRecord.get(serviceName);
		if (!StringUtils.hasText(service) || !SERVICE_FIELD_VALUE_WS.equalsIgnoreCase(service)) {
			log.info("Skipping DJB meter-account notification for non-WS business service: {}", service);
			return;
		}

		if (isZeroOrMissingBillAmount(mappedRecord.get(totalBillAmount))) {
			log.info("Skipping DJB meter-account notification for zero or missing bill amount");
			return;
		}

		String accountTenantId = mappedRecord.get(tenantId);
		String connectionNo = mappedRecord.get(consumerCode);
		if (!StringUtils.hasText(accountTenantId) || !StringUtils.hasText(connectionNo)) {
			log.warn("Skipping DJB bill notification: tenantId and consumerCode are required");
			return;
		}

		RequestInfo accountLookupRequestInfo = mapper.convertValue(requestInfo, RequestInfo.class);
		org.egov.common.contract.request.User accountLookupUser =
				notificationUtil.getInternalMicroserviceUser(accountTenantId);
		// MeterAccountService enforces an exact tenant match on RequestInfo.userInfo.tenantId.
		accountLookupUser.setTenantId(accountTenantId);
		accountLookupRequestInfo.setUserInfo(accountLookupUser);

		MeterAccount account = meterAccountService.getByTenantAndConnectionNo(
				accountTenantId, connectionNo, accountLookupRequestInfo);
		if (account == null) {
			log.warn("Skipping DJB bill notification: no Meter Account found for tenantId={}, connectionNo={}",
					accountTenantId, connectionNo);
			return;
		}

		String resolvedTenantId = StringUtils.hasText(account.getTenantId())
				? account.getTenantId() : accountTenantId;
		RequestInfo notificationRequestInfo = mapper.convertValue(requestInfo, RequestInfo.class);
		// Preserve the original request user; use the internal caller when Kafka has no userInfo.
		notificationRequestInfo.setUserInfo(originalUserInfo != null ? originalUserInfo : requestInfo.getUserInfo());

		List<String> configuredChannelNames = notificationUtil.fetchChannelList(
				notificationRequestInfo, resolvedTenantId, SERVICE_FIELD_VALUE_WS, ACTION_FOR_BILL);
		if (CollectionUtils.isEmpty(configuredChannelNames)) {
			log.info("No notification channels configured for DJB bill generation, tenantId={}", resolvedTenantId);
			return;
		}

		boolean eventNotificationEnabled = configuredChannelNames.contains(CHANNEL_NAME_EVENT)
				&& Boolean.TRUE.equals(config.getIsUserEventsNotificationEnabled());
		boolean smsNotificationEnabled = configuredChannelNames.contains(CHANNEL_NAME_SMS)
				&& Boolean.TRUE.equals(config.getIsSMSEnabled());
		DjbNotificationContact contact = resolveDjbNotificationContact(
				account, notificationRequestInfo, resolvedTenantId, eventNotificationEnabled, smsNotificationEnabled);
		if (contact == null) {
			log.warn("Skipping DJB bill notification: account {} has no resolvable consumer contact", connectionNo);
			return;
		}

		if (eventNotificationEnabled) {
			try {
				EventRequest eventRequest = getDjbEventRequest(mappedRecord, account, contact,
						notificationRequestInfo, topic, resolvedTenantId);
				if (eventRequest != null) {
					log.info("DJB Meter Account in-app notification prepared for connectionNo={}", connectionNo);
					notificationUtil.sendEventNotification(eventRequest);
				}
			} catch (Exception exception) {
				log.error("Unable to prepare/send DJB Meter Account in-app notification for {}", connectionNo, exception);
			}
		}

		if (smsNotificationEnabled) {
			try {
				List<SMSRequest> smsRequests = getDjbSmsRequests(mappedRecord, account, contact,
						notificationRequestInfo, topic, resolvedTenantId);
				if (!CollectionUtils.isEmpty(smsRequests)) {
					log.info("DJB Meter Account SMS notification prepared for connectionNo={}", connectionNo);
					notificationUtil.sendSMS(smsRequests);
				}
			} catch (Exception exception) {
				log.error("Unable to prepare/send DJB Meter Account SMS notification for {}", connectionNo, exception);
			}
		}
	}

	private boolean isZeroOrMissingBillAmount(String amount) {
		if (!StringUtils.hasText(amount)) {
			return true;
		}
		try {
			return new java.math.BigDecimal(amount.trim()).compareTo(java.math.BigDecimal.ZERO) == 0;
		} catch (NumberFormatException exception) {
			log.warn("Skipping bill notification because bill amount is not numeric: {}", amount);
			return true;
		}
	}

	private DjbNotificationContact resolveDjbNotificationContact(MeterAccount account,
			RequestInfo requestInfo, String tenantId, boolean eventNotificationEnabled,
			boolean smsNotificationEnabled) {
		String mobileNumber = StringUtils.hasText(account.getMobileNumber())
				? account.getMobileNumber().trim() : null;
		String consumerName = StringUtils.hasText(account.getConsumerName())
				? account.getConsumerName().trim() : null;
		String consumerUuid = StringUtils.hasText(account.getConsumerUuid())
				? account.getConsumerUuid().trim() : null;

		// Only resolve a user profile when SMS needs a phone number that the account lacks.
		if (smsNotificationEnabled && !StringUtils.hasText(mobileNumber) && StringUtils.hasText(consumerUuid)) {
			User user = notificationUtil.fetchUserByUUID(consumerUuid, requestInfo, tenantId);
			if (user != null && StringUtils.hasText(user.getMobileNumber())) {
				mobileNumber = user.getMobileNumber().trim();
			}
			if (!StringUtils.hasText(consumerName) && user != null && StringUtils.hasText(user.getName())) {
				consumerName = user.getName().trim();
			}
		}
		if (!StringUtils.hasText(consumerName)) {
			consumerName = StringUtils.hasText(mobileNumber) ? mobileNumber : "Consumer";
		}

		// User lookup is needed only when an in-app event is enabled and no UUID was migrated.
		if (eventNotificationEnabled && !StringUtils.hasText(consumerUuid) && StringUtils.hasText(mobileNumber)) {
			Map<String, String> uuids = fetchUserUUIDs(Collections.singleton(mobileNumber), requestInfo, tenantId);
			consumerUuid = uuids.get(mobileNumber);
		}
		if (!StringUtils.hasText(mobileNumber) && !StringUtils.hasText(consumerUuid)) {
			return null;
		}
		return new DjbNotificationContact(mobileNumber, consumerName, consumerUuid);
	}

	private EventRequest getDjbEventRequest(HashMap<String, String> mappedRecord, MeterAccount account,
			DjbNotificationContact contact, RequestInfo requestInfo, String topic, String tenantId) {
		if (!StringUtils.hasText(contact.getConsumerUuid())) {
			log.info("Skipping DJB in-app notification because consumer UUID is unavailable for {}",
					account.getConnectionNo());
			return null;
		}
		String localizationMessage = notificationUtil.getLocalizationMessages(tenantId, requestInfo);
		String message = notificationUtil.getCustomizedMsgForInApp(topic, localizationMessage);
		if (!StringUtils.hasText(message)) {
			log.info("No in-app message template found for DJB bill topic {}", topic);
			return null;
		}
		message = applyDjbMessagePlaceholders(message, mappedRecord, contact.getConsumerName());

		String actionLink = config.getBillDetailsLink()
				.replace("$consumerCode", account.getConnectionNo().replace("/", "+"))
				.replace("$tenantId", tenantId)
				.replace("$consumerName", contact.getConsumerName());
		actionLink = config.getNotificationUrl() + actionLink;
		ActionItem item = ActionItem.builder().actionUrl(actionLink).code(config.getPayCode()).build();
		Action action = Action.builder().actionUrls(Collections.singletonList(item)).build();
		Recipient recipient = Recipient.builder().toUsers(Collections.singletonList(contact.getConsumerUuid()))
				.toRoles(null).build();
		Event event = Event.builder().tenantId(tenantId)
				.description(message)
				.eventType(WSCalculationConstant.USREVENTS_EVENT_TYPE)
				.name(WSCalculationConstant.USREVENTS_EVENT_NAME)
				.postedBy(WSCalculationConstant.USREVENTS_EVENT_POSTEDBY)
				.source(Source.WEBAPP).recepient(recipient).eventDetails(null).actions(action).build();
		return EventRequest.builder().requestInfo(requestInfo).events(Collections.singletonList(event)).build();
	}

	private List<SMSRequest> getDjbSmsRequests(HashMap<String, String> mappedRecord, MeterAccount account,
			DjbNotificationContact contact, RequestInfo requestInfo, String topic, String tenantId) {
		if (!StringUtils.hasText(contact.getMobileNumber())) {
			log.info("Skipping DJB SMS notification because consumer mobile number is unavailable for {}",
					account.getConnectionNo());
			return Collections.emptyList();
		}
		String localizationMessage = notificationUtil.getLocalizationMessages(tenantId, requestInfo);
		String message = notificationUtil.getCustomizedMsgForSMS(topic, localizationMessage);
		if (!StringUtils.hasText(message)) {
			log.info("No SMS message template found for DJB bill topic {}", topic);
			return Collections.emptyList();
		}
		message = applyDjbMessagePlaceholders(message, mappedRecord, contact.getConsumerName());
		if (message.contains("{Link to Bill}")) {
			String actionLink = config.getBillDetailsLink()
					.replace("$consumerCode", account.getConnectionNo().replace("/", "+"))
					.replace("$tenantId", tenantId)
					.replace("$consumerName", contact.getConsumerName());
			actionLink = config.getNotificationUrl() + actionLink;
			actionLink = notificationUtil.getShortnerURL(actionLink);
			message = message.replace("{Link to Bill}", actionLink);
		}
		SMSRequest request = SMSRequest.builder().mobileNumber(contact.getMobileNumber()).message(message)
				.category(Category.TRANSACTION).build();
		return Collections.singletonList(request);
	}

	private String applyDjbMessagePlaceholders(String message, HashMap<String, String> mappedRecord,
			String consumerName) {
		if (message == null) {
			return null;
		}
		if (message.contains("{Owner Name}")) {
			message = message.replace("{Owner Name}", consumerName == null ? "" : consumerName);
		}
		if (message.contains("{Service}")) {
			message = message.replace("{Service}", WSCalculationConstant.SERVICE_FIELD_VALUE_WS);
		}
		if (message.contains("{bill amount}")) {
			message = message.replace("{bill amount}", mappedRecord.get(totalBillAmount) == null ? "" : mappedRecord.get(totalBillAmount));
		}
		if (message.contains("{Due Date}")) {
			message = message.replace("{Due Date}", mappedRecord.get(dueDate) == null ? "" : mappedRecord.get(dueDate));
		}
		return message;
	}

	private static class DjbNotificationContact {
		private final String mobileNumber;
		private final String consumerName;
		private final String consumerUuid;

		private DjbNotificationContact(String mobileNumber, String consumerName, String consumerUuid) {
			this.mobileNumber = mobileNumber;
			this.consumerName = consumerName;
			this.consumerUuid = consumerUuid;
		}

		private String getMobileNumber() { return mobileNumber; }
		private String getConsumerName() { return consumerName; }
		private String getConsumerUuid() { return consumerUuid; }
	}

	/**
	 * @param mappedRecord           List of events
	 * @param waterConnectionRequest WaterConnectionRequest
	 * @param topic                  Name of the Topic
	 * @param property               Property Object
	 * @return returns the EventRequest
	 */
	private EventRequest getEventRequest(HashMap<String, String> mappedRecord, WaterConnectionRequest waterConnectionRequest, String topic,
										 Property property) {

		//If bill amount is 0 then do not send any notification
		Double zero = Double.valueOf(0);
		if(Double.parseDouble(mappedRecord.get(totalBillAmount)) == zero)
			return null;

		String localizationMessage = notificationUtil.getLocalizationMessages(mappedRecord.get(tenantId), waterConnectionRequest.getRequestInfo());
		String message = notificationUtil.getCustomizedMsgForInApp(topic, localizationMessage);
		if (message == null) {
			log.info("No message Found For Topic : " + topic);
			return null;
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
		if(!org.apache.commons.lang3.StringUtils.isEmpty(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber()))
		{
			mobileNumbersAndNames.put(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber(), waterConnectionRequest.getRequestInfo().getUserInfo().getName());
		}

		Map<String, String> mobileNumberAndMessage = getMessageForMobileNumber(mobileNumbersAndNames, mappedRecord,
				message);
		Set<String> mobileNumbers = new HashSet<>(mobileNumberAndMessage.keySet());
		Map<String, String> mapOfPhoneNoAndUUIDs = fetchUserUUIDs(mobileNumbers, waterConnectionRequest.getRequestInfo(),
				property.getTenantId());
		if (CollectionUtils.isEmpty(mapOfPhoneNoAndUUIDs.keySet())) {
			log.info("UUID search failed!");
		}
		List<Event> events = new ArrayList<>();
		for (String mobile : mobileNumbers) {
			if (null == mapOfPhoneNoAndUUIDs.get(mobile) || null == mobileNumberAndMessage.get(mobile)) {
				log.error("No UUID/SMS for mobile {} skipping event", mobile);
				continue;
			}
			List<String> toUsers = new ArrayList<>();
			toUsers.add(mapOfPhoneNoAndUUIDs.get(mobile));
			Recipient recepient = Recipient.builder().toUsers(toUsers).toRoles(null).build();
			List<ActionItem> items = new ArrayList<>();
			String connectionNo = waterConnectionRequest.getWaterConnection().getConnectionNo();
			String actionLink = config.getBillDetailsLink()
					.replace("$consumerCode", connectionNo.replace("/", "+"))
					.replace("$tenantId", property.getTenantId())
					.replace("$consumerName", mobileNumbersAndNames.get(mobile));

			actionLink = config.getNotificationUrl() + actionLink;
			ActionItem item = ActionItem.builder().actionUrl(actionLink).code(config.getPayCode()).build();
			items.add(item);
			Action action = Action.builder().actionUrls(items).build();
			events.add(Event.builder().tenantId(property.getTenantId())
					.description(mobileNumberAndMessage.get(mobile))
					.eventType(WSCalculationConstant.USREVENTS_EVENT_TYPE)
					.name(WSCalculationConstant.USREVENTS_EVENT_NAME)
					.postedBy(WSCalculationConstant.USREVENTS_EVENT_POSTEDBY).source(Source.WEBAPP).recepient(recepient)
					.eventDetails(null).actions(action).build());
		}
		if (!CollectionUtils.isEmpty(events)) {
			return EventRequest.builder().requestInfo(waterConnectionRequest.getRequestInfo()).events(events).build();
		} else {
			return null;
		}
	}

	/**
	 * @param mappedRecord           List of MapperRecord
	 * @param waterConnectionRequest WaterCs connectionRequest Object
	 * @param topic                  Name of the Topic
	 * @param property               Property object
	 * @return Returns theList of MSM[[ ss]
	 */
	private List<SMSRequest> getSmsRequest(HashMap<String, String> mappedRecord, WaterConnectionRequest waterConnectionRequest, String topic,
										   Property property) {

		//If bill amount is 0 then do not send any notification
		Double zero = Double.valueOf(0);
		if(Double.parseDouble(mappedRecord.get(totalBillAmount)) == zero)
			return null;

		String localizationMessage = notificationUtil.getLocalizationMessages(mappedRecord.get(tenantId), waterConnectionRequest.getRequestInfo());
		String message = notificationUtil.getCustomizedMsgForSMS(topic, localizationMessage);
		if (message == null) {
			log.info("No message Found For Topic : " + topic);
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
		if(!org.apache.commons.lang3.StringUtils.isEmpty(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber()))
		{
			mobileNumbersAndNames.put(waterConnectionRequest.getRequestInfo().getUserInfo().getMobileNumber(), waterConnectionRequest.getRequestInfo().getUserInfo().getName());
		}
		Map<String, String> mobileNumberAndMessage = getMessageForMobileNumber(mobileNumbersAndNames, mappedRecord,
				message);
		List<SMSRequest> smsRequest = new ArrayList<>();
		String connectionNo = waterConnectionRequest.getWaterConnection().getConnectionNo();

		mobileNumberAndMessage.forEach((mobileNumber, msg) -> {
			if (msg.contains("{Link to Bill}")) {
				String actionLink = config.getBillDetailsLink()
						.replace("$consumerCode", connectionNo.replace("/", "+"))
						.replace("$tenantId", property.getTenantId())
						.replace("$consumerName", mobileNumbersAndNames.get(mobileNumber));
				actionLink = config.getNotificationUrl() + actionLink;
				actionLink = notificationUtil.getShortnerURL(actionLink);
				msg = msg.replace("{Link to Bill}", actionLink);
			}
			SMSRequest req = SMSRequest.builder().mobileNumber(mobileNumber).message(msg).category(Category.TRANSACTION).build();
			smsRequest.add(req);
		});
		return smsRequest;
	}

	public Map<String, String> getMessageForMobileNumber(Map<String, String> mobileNumbersAndNames,
														 HashMap<String, String> mapRecords, String message) {
		Map<String, String> messageToReturn = new HashMap<>();
		for (Entry<String, String> mobileAndName : mobileNumbersAndNames.entrySet()) {
			String messageToReplace = message;
			if (messageToReplace.contains("{Owner Name}"))
				messageToReplace = messageToReplace.replace("{Owner Name}", mobileAndName.getValue());
			if (messageToReplace.contains("{Service}"))
				messageToReplace = messageToReplace.replace("{Service}", WSCalculationConstant.SERVICE_FIELD_VALUE_WS);
			if (messageToReplace.contains("{bill amount}"))
				messageToReplace = messageToReplace.replace("{bill amount}", mapRecords.get(totalBillAmount));
			if (messageToReplace.contains("{Due Date}"))
				messageToReplace = messageToReplace.replace("{Due Date}", mapRecords.get(dueDate));
			messageToReturn.put(mobileAndName.getKey(), messageToReplace);
		}
		return messageToReturn;
	}


	/**
	 * @param context - DocumentContext object
	 * @return - Returns Map of records
	 */
	public HashMap<String, String> mapRecords(DocumentContext context) {
		try {
			HashMap<String, String> mappedRecord = new HashMap<>();
			mappedRecord.put(tenantId, context.read("$.Bill[0].billDetails[0].tenantId"));
			mappedRecord.put(serviceName, context.read("$.Bill[0].businessService"));
			mappedRecord.put(consumerCode, context.read("$.Bill[0].consumerCode"));
			mappedRecord.put(totalBillAmount, context.read("$.Bill[0].totalAmount").toString());
			mappedRecord.put(dueDate, getLatestBillDetails(mapper.writeValueAsString(context.read("$.Bill[0].billDetails"))));
			return mappedRecord;
		} catch (Exception ex) {
			log.error("", ex);
			throw new CustomException("EG_WS_BILLING_SERVER_ERROR", "Unable to fetch values from billing service");
		}
	}

	private String getLatestBillDetails(String billDetails) {
		DateFormat formatter = new SimpleDateFormat("dd/MM/yyyy");
		log.info("Bill Details : -> " + billDetails);
		JSONArray jsonArray = new JSONArray(billDetails);
		ArrayList<Long> billDates = new ArrayList<>();
		for (int i = 0; i < jsonArray.length(); i++) {
			JSONObject jsonObj = jsonArray.getJSONObject(i);
			billDates.add((Long) jsonObj.get("expiryDate"));
		}
		billDates.sort(Collections.reverseOrder());

		return formatter.format(billDates.get(0));
	}

	/**
	 * Fetches UUIDs of CITIZEN based on the phone number.
	 *
	 * @param mobileNumbers - Mobile Number
	 * @param requestInfo   - Request Info Object
	 * @param tenantId      - Tenant Id
	 * @return - Returns map of User Details
	 */
	private Map<String, String> fetchUserUUIDs(Set<String> mobileNumbers, RequestInfo requestInfo, String tenantId) {
		Map<String, String> mapOfPhoneNoAndUUIDs = new HashMap<>();
		StringBuilder uri = new StringBuilder();
		uri.append(config.getUserHost()).append(config.getUserSearchEndpoint());
		Map<String, Object> userSearchRequest = new HashMap<>();
		userSearchRequest.put("RequestInfo", requestInfo);
		userSearchRequest.put("tenantId", tenantId);
		userSearchRequest.put("userType", "CITIZEN");
		for (String mobileNo : mobileNumbers) {
			userSearchRequest.put("userName", mobileNo);
			try {
				Object user = serviceRequestRepository.fetchResult(uri, userSearchRequest);
				if (null != user) {
					String uuid = JsonPath.read(user, "$.user[0].uuid");
					mapOfPhoneNoAndUUIDs.put(mobileNo, uuid);
				} else {
					log.error("Service returned null while fetching user");
				}
			} catch (Exception e) {
				log.error("Exception trace: ", e);
			}
		}
		return mapOfPhoneNoAndUUIDs;
	}

	/**
	 * Returns message template with replaced placeholders
	 * for Bill Generation Success/Failure Notification
	 *
	 * @param message - Request Info Object
	 * @param user -User object notification will be sent to
	 * @return message after replacing placeholder with values
	 *
	 */
	public String getBillNotificationMessage(String message, Map<String, Object> masterMap, User user) {
		return getBillNotificationMessage(message, masterMap, user, user == null ? null : user.getTenantId());
	}

	private String getBillNotificationMessage(String message, Map<String, Object> masterMap,
			User user, String serviceTenantId) {
		if (message.contains("{Name}"))
			message = message.replace("{Name}", user == null || user.getName() == null ? "" : user.getName());
		if (message.contains("{Service}"))
			message = message.replace("{Service}", WSCalculationConstant.SERVICE_FIELD_VALUE_WS);
		if (message.contains("{ULB}")) {
			String tenantForUlb = StringUtils.hasText(serviceTenantId) ? serviceTenantId
					: (user == null ? null : user.getTenantId());
			String[] tenantParts = StringUtils.hasText(tenantForUlb) ? tenantForUlb.split("\\.") : new String[0];
			String ulb = tenantParts.length > 1 ? tenantParts[1]
					: (tenantParts.length == 1 ? tenantParts[0] : "");
			message = message.replace("{ULB}", capitalize(ulb));
		}
		if (message.contains("{billing cycle}")) {
			String billingCycle = calculatorUtil.getBillingCycle(masterMap);
			message = message.replace("{billing cycle}", billingCycle);
		}
		return message;
	}


	/**
	 * Sends Bill Generation Success/Failure Notification
	 *
	 * @param requestInfo - Request Info Object
	 * @param uuid - Uuid of the user notification will be sent to
	 * @param tenantId - Tenant Id
	 * @param isSuccess - Whether Bill generation was a success or failure
	 *
	 */
	public void sendBillNotification(RequestInfo requestInfo, String uuid, String tenantId, Map<String, Object> masterMap, Boolean isSuccess) {
log.info("Sending Bill Notification");
		List<String> configuredChannelNames = notificationUtil.fetchChannelList(requestInfo, tenantId, SERVICE_FIELD_VALUE_WS, ACTION_FOR_BILL);

		User user = notificationUtil.fetchUserByUUID(uuid, requestInfo, tenantId);
		if(user == null)
		{
			log.info("No user found for uuid - "+ uuid);
			return;
		}
		if (configuredChannelNames.contains(CHANNEL_NAME_SMS)) {
			if (config.getIsSMSEnabled() != null && config.getIsSMSEnabled()) {
				String localizationMessage = notificationUtil.getLocalizationMessages(tenantId, requestInfo);
				String messageString = null;
				if (isSuccess) {
					 messageString = notificationUtil.getMessageTemplate(BILL_SUCCESS_MESSAGE_SMS, localizationMessage);
				} else {
					 messageString = notificationUtil.getMessageTemplate(BILL_FAILURE_MESSAGE_SMS, localizationMessage);
				}
				if (messageString == null) {
					log.info("EG_WS No message Found For " + WSCalculationConstant.BILL_FAILURE_MESSAGE_SMS+" or "+BILL_SUCCESS_MESSAGE_SMS);
					return;
				}

				messageString = getBillNotificationMessage(messageString, masterMap, user, tenantId);
				log.info(messageString);
				SMSRequest req = SMSRequest.builder().mobileNumber(user.getMobileNumber()).message(messageString).category(Category.NOTIFICATION).build();
				List<SMSRequest> smsRequests = new ArrayList<>();
				smsRequests.add(req);

				if (!CollectionUtils.isEmpty(smsRequests)) {
					log.info("SMS Notification :: -> ");
					notificationUtil.sendSMS(smsRequests);
				}
			}
		}

		if (configuredChannelNames.contains(CHANNEL_NAME_EMAIL)) {
			if (config.getIsEmailEnabled() != null && config.getIsEmailEnabled()) {
				String localizationMessage = notificationUtil.getLocalizationMessages(tenantId, requestInfo);
				String messageString = null;
				if (isSuccess) {
					messageString = notificationUtil.getMessageTemplate(BILL_SUCCESS_MESSAGE_EMAIL, localizationMessage);
				} else {
					messageString = notificationUtil.getMessageTemplate(BILL_FAILURE_MESSAGE_EMAIL, localizationMessage);
				}
				if (messageString == null) {
					log.info("EG_WS No message Found For " + WSCalculationConstant.BILL_SUCCESS_MESSAGE_EMAIL+" or "+BILL_FAILURE_MESSAGE_EMAIL );
					return;
				}
				String customizedMsg = getBillNotificationMessage(messageString, masterMap, user, tenantId);

				String subject = customizedMsg.substring(customizedMsg.indexOf("<h2>")+4,customizedMsg.indexOf("</h2>"));
				String body = customizedMsg.substring(customizedMsg.indexOf("</h2>")+5);
				Email emailobj = Email.builder().emailTo(Collections.singleton(user.getEmailId())).isHTML(true).body(body).subject(subject).build();
				EmailRequest email = new EmailRequest(requestInfo,emailobj);

				List<EmailRequest> emailRequests = new ArrayList<>();
				emailRequests.add(email);

				if (!CollectionUtils.isEmpty(emailRequests)) {
					log.info("Email Notification :: -> ");
					notificationUtil.sendEmail(emailRequests);
				}
			}

		}
	}


}
