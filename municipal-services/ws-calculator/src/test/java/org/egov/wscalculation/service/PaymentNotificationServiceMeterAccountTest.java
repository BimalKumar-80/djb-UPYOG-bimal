package org.egov.wscalculation.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.wscalculation.config.WSCalculationConfiguration;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.service.MeterAccountService;
import org.egov.wscalculation.repository.ServiceRequestRepository;
import org.egov.wscalculation.util.CalculatorUtil;
import org.egov.wscalculation.util.NotificationUtil;
import org.egov.wscalculation.util.WSCalculationUtil;
import org.egov.wscalculation.web.models.EventRequest;
import org.egov.wscalculation.web.models.SMSRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

import static org.egov.wscalculation.constants.WSCalculationConstant.ACTION_FOR_BILL;
import static org.egov.wscalculation.constants.WSCalculationConstant.CHANNEL_NAME_SMS;
import static org.egov.wscalculation.constants.WSCalculationConstant.CHANNEL_NAME_EVENT;

@ExtendWith(MockitoExtension.class)
class PaymentNotificationServiceMeterAccountTest {

    @Mock
    private CalculatorUtil calculatorUtil;
    @Mock
    private NotificationUtil notificationUtil;
    @Mock
    private WSCalculationConfiguration config;
    @Mock
    private ServiceRequestRepository serviceRequestRepository;
    @Mock
    private WSCalculationUtil wsCalculationUtil;
    @Mock
    private MeterAccountService meterAccountService;

    private ObjectMapper mapper;
    private PaymentNotificationService service;

    @BeforeEach
    void setUp() {
        mapper = new ObjectMapper();
        service = new PaymentNotificationService();
        ReflectionTestUtils.setField(service, "calculatorUtil", calculatorUtil);
        ReflectionTestUtils.setField(service, "notificationUtil", notificationUtil);
        ReflectionTestUtils.setField(service, "config", config);
        ReflectionTestUtils.setField(service, "serviceRequestRepository", serviceRequestRepository);
        ReflectionTestUtils.setField(service, "mapper", mapper);
        ReflectionTestUtils.setField(service, "wSCalculationUtil", wsCalculationUtil);
        ReflectionTestUtils.setField(service, "meterAccountService", meterAccountService);

        when(notificationUtil.getInternalMicroserviceUser(anyString())).thenAnswer(invocation -> {
            User user = new User();
            user.setUuid("internal-service-user");
            user.setTenantId(invocation.getArgument(0));
            return user;
        });
    }

    @Test
    void djbBillNotificationUsesMeterAccountAndDoesNotCallWaterConnectionOrProperty() {
        MeterAccount account = MeterAccount.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-101")
                .consumerName("DJB Consumer")
                .consumerUuid("citizen-uuid-101")
                .mobileNumber("9811001100")
                .accountStatus("ACTIVE")
                .build();
        when(meterAccountService.getByTenantAndConnectionNo(eq("dl.djb"), eq("ACCT-101"), any(RequestInfo.class)))
                .thenReturn(account);
        when(notificationUtil.fetchChannelList(any(RequestInfo.class), eq("dl.djb"), eq("WS"), eq(ACTION_FOR_BILL)))
                .thenReturn(Collections.<String>emptyList());

        service.process(billGenerationRecord("dl.djb", "ACCT-101", "250.00"), "bill-generation-topic");

        verify(meterAccountService).getByTenantAndConnectionNo(eq("dl.djb"), eq("ACCT-101"), any(RequestInfo.class));
        verify(notificationUtil).fetchChannelList(any(RequestInfo.class), eq("dl.djb"), eq("WS"), eq(ACTION_FOR_BILL));
        verify(calculatorUtil, never()).getWaterConnection(any(RequestInfo.class), anyString(), anyString());
        verify(wsCalculationUtil, never()).getProperty(any());
    }

    @Test
    void djbBillNotificationSkipsWhenMeterAccountIsMissingWithoutLegacyLookup() {
        when(meterAccountService.getByTenantAndConnectionNo(eq("dl.djb"), eq("MISSING-101"), any(RequestInfo.class)))
                .thenReturn(null);

        service.process(billGenerationRecord("dl.djb", "MISSING-101", "250.00"), "bill-generation-topic");

        verify(notificationUtil, never()).fetchChannelList(any(RequestInfo.class), anyString(), anyString(), anyString());
        verify(calculatorUtil, never()).getWaterConnection(any(RequestInfo.class), anyString(), anyString());
        verify(wsCalculationUtil, never()).getProperty(any());
    }

    @Test
    void djbBillNotificationSendsSmsToRegistryConsumer() {
        MeterAccount account = MeterAccount.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-202")
                .consumerName("Migrated Consumer")
                // Wipro legacy migration provides the mobile number, not necessarily a user UUID.
                .mobileNumber("9811222233")
                .accountStatus("ACTIVE")
                .build();
        when(meterAccountService.getByTenantAndConnectionNo(eq("dl.djb"), eq("ACCT-202"), any(RequestInfo.class)))
                .thenReturn(account);
        when(notificationUtil.fetchChannelList(any(RequestInfo.class), eq("dl.djb"), eq("WS"), eq(ACTION_FOR_BILL)))
                .thenReturn(Collections.singletonList(CHANNEL_NAME_SMS));
        when(config.getIsSMSEnabled()).thenReturn(Boolean.TRUE);
        when(notificationUtil.getLocalizationMessages(eq("dl.djb"), any(RequestInfo.class))).thenReturn("{}");
        when(notificationUtil.getCustomizedMsgForSMS(eq("bill-generation-topic"), eq("{}")))
                .thenReturn("Hello {Owner Name}, your bill is {bill amount} due on {Due Date}.");

        service.process(billGenerationRecord("dl.djb", "ACCT-202", "250.00"), "bill-generation-topic");

        ArgumentCaptor<List<SMSRequest>> captor = ArgumentCaptor.forClass((Class) List.class);
        verify(notificationUtil).sendSMS(captor.capture());
        assertEquals(1, captor.getValue().size());
        assertEquals("9811222233", captor.getValue().get(0).getMobileNumber());
        assertEquals("Hello Migrated Consumer, your bill is 250.00 due on 01/01/2027.",
                captor.getValue().get(0).getMessage());
        verify(calculatorUtil, never()).getWaterConnection(any(RequestInfo.class), anyString(), anyString());
        verify(wsCalculationUtil, never()).getProperty(any());
        // SMS delivery uses the Wipro mobile field directly; it does not require User Search.
        verify(serviceRequestRepository, never()).fetchResult(any(StringBuilder.class), any());
    }

    @Test
    void djbBillNotificationCreatesInAppEventForRegisteredConsumerUuid() {
        MeterAccount account = MeterAccount.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-303")
                .consumerName("Event Consumer")
                .consumerUuid("citizen-uuid-303")
                .mobileNumber("9811333344")
                .accountStatus("ACTIVE")
                .build();
        when(meterAccountService.getByTenantAndConnectionNo(eq("dl.djb"), eq("ACCT-303"), any(RequestInfo.class)))
                .thenReturn(account);
        when(notificationUtil.fetchChannelList(any(RequestInfo.class), eq("dl.djb"), eq("WS"), eq(ACTION_FOR_BILL)))
                .thenReturn(Collections.singletonList(CHANNEL_NAME_EVENT));
        when(config.getIsUserEventsNotificationEnabled()).thenReturn(Boolean.TRUE);
        when(config.getBillDetailsLink()).thenReturn("bill/$consumerCode?tenantId=$tenantId&consumerName=$consumerName");
        when(config.getNotificationUrl()).thenReturn("https://dev.example/");
        when(config.getPayCode()).thenReturn("PAY");
        when(notificationUtil.getLocalizationMessages(eq("dl.djb"), any(RequestInfo.class))).thenReturn("{}");
        when(notificationUtil.getCustomizedMsgForInApp(eq("bill-generation-topic"), eq("{}")))
                .thenReturn("Hello {Owner Name}, bill {bill amount} is due on {Due Date}.");

        service.process(billGenerationRecord("dl.djb", "ACCT-303", "300.00"), "bill-generation-topic");

        ArgumentCaptor<EventRequest> captor = ArgumentCaptor.forClass(EventRequest.class);
        verify(notificationUtil).sendEventNotification(captor.capture());
        assertEquals(1, captor.getValue().getEvents().size());
        assertEquals("citizen-uuid-303", captor.getValue().getEvents().get(0).getRecepient().getToUsers().get(0));
        assertEquals("Hello Event Consumer, bill 300.00 is due on 01/01/2027.",
                captor.getValue().getEvents().get(0).getDescription());
        verify(calculatorUtil, never()).getWaterConnection(any(RequestInfo.class), anyString(), anyString());
        verify(wsCalculationUtil, never()).getProperty(any());
    }

    @Test
    void djbInAppNotificationResolvesUuidFromWiproMobileWhenUuidWasNotMigrated() {
        MeterAccount account = MeterAccount.builder()
                .tenantId("dl.djb")
                .connectionNo("ACCT-304")
                .consumerName("Wipro Consumer")
                .mobileNumber("9811444455")
                .accountStatus("ACTIVE")
                .build();
        when(meterAccountService.getByTenantAndConnectionNo(eq("dl.djb"), eq("ACCT-304"), any(RequestInfo.class)))
                .thenReturn(account);
        when(notificationUtil.fetchChannelList(any(RequestInfo.class), eq("dl.djb"), eq("WS"), eq(ACTION_FOR_BILL)))
                .thenReturn(Collections.singletonList(CHANNEL_NAME_EVENT));
        when(config.getIsUserEventsNotificationEnabled()).thenReturn(Boolean.TRUE);
        when(config.getBillDetailsLink()).thenReturn("bill/$consumerCode?tenantId=$tenantId&consumerName=$consumerName");
        when(config.getNotificationUrl()).thenReturn("https://dev.example/");
        when(config.getPayCode()).thenReturn("PAY");
        when(notificationUtil.getLocalizationMessages(eq("dl.djb"), any(RequestInfo.class))).thenReturn("{}");
        when(notificationUtil.getCustomizedMsgForInApp(eq("bill-generation-topic"), eq("{}")))
                .thenReturn("Hello {Owner Name}, bill {bill amount} is due on {Due Date}.");
        Map<String, Object> userRecord = new LinkedHashMap<>();
        userRecord.put("uuid", "resolved-citizen-uuid-304");
        Map<String, Object> userResponse = new LinkedHashMap<>();
        userResponse.put("user", Collections.singletonList(userRecord));
        when(serviceRequestRepository.fetchResult(any(StringBuilder.class), any())).thenReturn(userResponse);

        service.process(billGenerationRecord("dl.djb", "ACCT-304", "350.00"), "bill-generation-topic");

        ArgumentCaptor<EventRequest> captor = ArgumentCaptor.forClass(EventRequest.class);
        verify(notificationUtil).sendEventNotification(captor.capture());
        assertEquals("resolved-citizen-uuid-304",
                captor.getValue().getEvents().get(0).getRecepient().getToUsers().get(0));
        verify(serviceRequestRepository).fetchResult(any(StringBuilder.class), any());
        verify(calculatorUtil, never()).getWaterConnection(any(RequestInfo.class), anyString(), anyString());
        verify(wsCalculationUtil, never()).getProperty(any());
    }

    @Test
    void nonDjbBillNotificationRetainsLegacyWaterConnectionPath() {
        when(calculatorUtil.getWaterConnection(any(RequestInfo.class), eq("LEGACY-1"), eq("dl.other")))
                .thenReturn(Collections.emptyList());

        service.process(billGenerationRecord("dl.other", "LEGACY-1", "100.00"), "bill-generation-topic");

        verify(calculatorUtil).getWaterConnection(any(RequestInfo.class), eq("LEGACY-1"), eq("dl.other"));
        verify(meterAccountService, never()).getByTenantAndConnectionNo(anyString(), anyString(), any(RequestInfo.class));
    }

    private HashMap<String, Object> billGenerationRecord(String tenantId, String connectionNo, String amount) {
        RequestInfo requestInfo = new RequestInfo();
        User user = new User();
        user.setUuid("bill-generation-user");
        user.setTenantId(tenantId);
        requestInfo.setUserInfo(user);

        Map<String, Object> billDetail = new LinkedHashMap<>();
        billDetail.put("tenantId", tenantId);
        billDetail.put("expiryDate", 1798761600000L); // 01/01/2027

        Map<String, Object> bill = new LinkedHashMap<>();
        bill.put("businessService", "WS");
        bill.put("consumerCode", connectionNo);
        bill.put("totalAmount", amount);
        bill.put("billDetails", Arrays.asList(billDetail));

        Map<String, Object> billResponse = new LinkedHashMap<>();
        billResponse.put("Bill", Arrays.asList(bill));

        HashMap<String, Object> record = new HashMap<>();
        record.put("billResponse", billResponse);
        record.put("requestInfo", mapper.convertValue(requestInfo, Map.class));
        return record;
    }
}
