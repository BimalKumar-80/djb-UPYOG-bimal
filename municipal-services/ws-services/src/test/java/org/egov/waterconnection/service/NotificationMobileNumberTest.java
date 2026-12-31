package org.egov.waterconnection.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.waterconnection.config.WSConfiguration;
import org.egov.waterconnection.producer.WaterConnectionProducer;
import org.egov.waterconnection.util.NotificationUtil;
import org.egov.waterconnection.web.models.*;
import org.egov.waterconnection.web.models.users.UserDetailResponse;
import org.egov.waterconnection.web.models.users.UserSearchRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class NotificationMobileNumberTest {

    private static final String ENCRYPTED = "123456|c29tZUVuY3J5cHRlZFZhbHVl";

    @Mock
    private UserService userService;
    @Mock
    private WSConfiguration config;
    @Mock
    private WaterConnectionProducer producer;

    private NotificationUtil notificationUtil;
    private WorkflowNotificationService service;

    @BeforeEach
    void setUp() {
        notificationUtil = new NotificationUtil();
        ReflectionTestUtils.setField(notificationUtil, "config", config);
        ReflectionTestUtils.setField(notificationUtil, "producer", producer);
        service = new WorkflowNotificationService();
        ReflectionTestUtils.setField(service, "notificationUtil", notificationUtil);
        ReflectionTestUtils.setField(service, "userService", userService);
    }

    private RequestInfo requestOf(String mobileNumber) {
        return RequestInfo.builder().userInfo(User.builder().uuid("uuid-1").type("EMPLOYEE").tenantId("dl.djb")
                .name("Name").mobileNumber(mobileNumber).build()).build();
    }

    private void userServiceReturns(String mobileNumber) {
        when(userService.getBaseUserSearchRequest(any(), any())).thenReturn(new UserSearchRequest());
        OwnerInfo user = new OwnerInfo();
        user.setName("Real Name");
        user.setMobileNumber(mobileNumber);
        user.setEmailId("user@example.org");
        when(userService.getUser(any())).thenReturn(new UserDetailResponse(null, Collections.singletonList(user)));
    }

    @Test
    void plainNumberIsUsedWithoutASearch() {
        RequestInfo requestInfo = requestOf("9999999999");
        assertSame(requestInfo.getUserInfo(), service.getApplicant(requestInfo, "dl"));
        verify(userService, never()).getUser(any());
    }

    @Test
    void encryptedNumberIsReplacedByTheRealOne() {
        userServiceReturns("9999999999");
        RequestInfo requestInfo = requestOf(ENCRYPTED);
        User loggedIn = requestInfo.getUserInfo();

        User applicant = service.getApplicant(requestInfo, "dl");

        assertEquals("9999999999", applicant.getMobileNumber());
        assertEquals("Real Name", applicant.getName());
        assertEquals("user@example.org", applicant.getEmailId());
        assertEquals("uuid-1", applicant.getUuid());
        assertSame(loggedIn, requestInfo.getUserInfo());
        ArgumentCaptor<UserSearchRequest> search = ArgumentCaptor.forClass(UserSearchRequest.class);
        verify(userService).getUser(search.capture());
        assertEquals("EMPLOYEE", search.getValue().getUserType());
        assertEquals(Collections.singleton("uuid-1"), search.getValue().getUuid());
        verify(userService).getBaseUserSearchRequest("dl.djb", requestInfo);
    }

    @Test
    void numberThatStaysEncryptedOrMaskedIsLeftOut() {
        userServiceReturns(ENCRYPTED);
        assertNull(service.getApplicant(requestOf("******9999"), "dl").getMobileNumber());
    }

    @Test
    void failedSearchLeavesTheNumberOutAndKeepsTheUser() {
        when(userService.getBaseUserSearchRequest(any(), any())).thenReturn(new UserSearchRequest());
        when(userService.getUser(any())).thenThrow(new RuntimeException("user service is down"));
        RequestInfo requestInfo = requestOf(ENCRYPTED);
        User loggedIn = requestInfo.getUserInfo();
        assertNull(service.getApplicant(requestInfo, "dl").getMobileNumber());
        assertSame(loggedIn, requestInfo.getUserInfo());
    }

    @Test
    void userWithoutUuidIsNotSearched() {
        RequestInfo requestInfo = requestOf(ENCRYPTED);
        requestInfo.getUserInfo().setUuid(null);
        assertNull(service.getApplicant(requestInfo, "dl").getMobileNumber());
        verify(userService, never()).getUser(any());
    }

    @Test
    void smsGoesOnlyToPlainNumbers() {
        when(config.getIsSMSEnabled()).thenReturn(true);
        when(config.getSmsNotifTopic()).thenReturn("sms");
        SMSRequest plain = SMSRequest.builder().mobileNumber("9999999999").message("m").build();
        SMSRequest encrypted = SMSRequest.builder().mobileNumber(ENCRYPTED).message("m").build();
        notificationUtil.sendSMS(Arrays.asList(encrypted, plain), "dl");
        verify(producer).push("dl", "sms", plain);
        verify(producer, never()).push("dl", "sms", encrypted);
    }
}
