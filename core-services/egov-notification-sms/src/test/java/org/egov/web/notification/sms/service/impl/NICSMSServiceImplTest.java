package org.egov.web.notification.sms.service.impl;

import org.egov.web.notification.sms.config.SMSProperties;
import org.egov.web.notification.sms.models.Category;
import org.egov.web.notification.sms.models.Sms;
import org.egov.web.notification.sms.service.NotificationTemplateService;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.MockitoJUnitRunner;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@RunWith(MockitoJUnitRunner.class)
public class NICSMSServiceImplTest {

    @Mock
    private RestTemplate restTemplate;

    @Mock
    private SMSProperties smsProperties;

    private MockEnvironment env;
    private NICSMSServiceImpl service;

    @Before
    public void setUp() {
        env = new MockEnvironment()
                .withProperty("pinnacle.sms.template.loginOtp", "1777179257652604066")
                .withProperty("pinnacle.sms.format.loginOtp",
                        "Dear User,\n\nYour OTP for login to Delhi Jal Board portal is %s. OTP is valid for 10 minutes. Do not share this OTP with anyone.\n\nDelhi Jal Board");

        when(smsProperties.getPinnacleUrl()).thenReturn("https://transapi.pinnacle.in/genericapi/JSONGenericReceiver");
        when(smsProperties.getPinnacleAccessKey()).thenReturn("test-key");
        when(smsProperties.getPinnacleHeader()).thenReturn("DJBDJB");
        when(smsProperties.getPinnacleVersion()).thenReturn("1.0");
        when(smsProperties.getPinnacleAppCountry()).thenReturn("1");
        when(smsProperties.getPinnacleCountryCd()).thenReturn("91");
        when(smsProperties.getPinnacleDltEntityId()).thenReturn("1701159124968807331");
        when(smsProperties.isPinnacleDebug()).thenReturn(false);

        service = new NICSMSServiceImpl();
        ReflectionTestUtils.setField(service, "smsProperties", smsProperties);
        ReflectionTestUtils.setField(service, "restTemplate", restTemplate);
        ReflectionTestUtils.setField(service, "env", env);
    }

    @Test
    public void testNotificationWithoutTemplateDoesNotSendFallbackSms() {
        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("Dear User, Your Application WS_AP/DJB/2026-27/004487 for a New Water Connection has been edited.")
                .category(Category.NOTIFICATION)
                .build();

        service.submitToExternalSmsService(sms);

        verify(restTemplate, never()).postForEntity(anyString(), any(), eq(String.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    public void testOtpCategoryStillUsesLoginOtpTemplate() {
        when(restTemplate.postForEntity(anyString(), any(), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{\"status\":{\"code\":\"200\"}}", HttpStatus.OK));

        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("Your OTP is 482910")
                .category(Category.OTP)
                .build();

        service.submitToExternalSmsService(sms);

        ArgumentCaptor<HttpEntity> entityCaptor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForEntity(
                eq("https://transapi.pinnacle.in/genericapi/JSONGenericReceiver"),
                entityCaptor.capture(),
                eq(String.class)
        );

        Map<String, Object> body = (Map<String, Object>) entityCaptor.getValue().getBody();
        List<Map<String, Object>> messages = (List<Map<String, Object>>) body.get("messages");
        assertEquals("1777179257652604066", messages.get(0).get("dlt_template_id"));
        assertTrue(messages.get(0).get("msg").toString().contains("482910"));
    }

    @Test
    @SuppressWarnings("unchecked")
    public void testMappedNotificationSmsStillSends() {
        env.setProperty("pinnacle.sms.template.mapping.billGenerated", "1777179257591859804");
        when(restTemplate.postForEntity(anyString(), any(), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{\"status\":{\"code\":\"200\"}}", HttpStatus.OK));

        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("Your water bill is generated.")
                .category(Category.NOTIFICATION)
                .users(new String[]{"billGenerated"})
                .build();

        service.submitToExternalSmsService(sms);

        ArgumentCaptor<HttpEntity> entityCaptor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForEntity(
                eq("https://transapi.pinnacle.in/genericapi/JSONGenericReceiver"),
                entityCaptor.capture(),
                eq(String.class)
        );
        Map<String, Object> body = (Map<String, Object>) entityCaptor.getValue().getBody();
        List<Map<String, Object>> messages = (List<Map<String, Object>>) body.get("messages");
        assertEquals("1777179257591859804", messages.get(0).get("dlt_template_id"));
        assertEquals("Your water bill is generated.", messages.get(0).get("msg"));
    }

    @Test
    public void testWhatsAppSkipsUnconfiguredFallbackAndSendsConfiguredTemplate() {
        env.setProperty("whatsapp.template.mapping.eKycOtpSend", "ekyc_template");
        NotificationTemplateService templateService = new NotificationTemplateService(env, smsProperties, "djb_portal_otp_verification");

        Sms unconfigured = Sms.builder()
                .mobileNumber("9999999999")
                .message("Dear User, Your Application WS_AP/DJB/2026-27/004487 has been edited.")
                .category(Category.NOTIFICATION)
                .build();
        assertNull(templateService.buildWhatsAppPayload(unconfigured));

        Sms configured = Sms.builder()
                .mobileNumber("9999999999")
                .message("Your confirmation number is 123456")
                .category(Category.NOTIFICATION)
                .templateKey("eKycOtpSend")
                .build();
        Map<String, Object> payload = templateService.buildWhatsAppPayload(configured);
        assertNotNull(payload);
        assertEquals("template", payload.get("type"));
    }

    private void sendWithAnswer(String answer) {
        when(restTemplate.postForEntity(anyString(), any(), eq(String.class)))
                .thenReturn(new ResponseEntity<>(answer, HttpStatus.OK));
        service.submitToExternalSmsService(Sms.builder().mobileNumber("9999999999").message("Your OTP is 123456")
                .category(Category.OTP).build());
    }

    @Test
    public void smsRefusedByTheProviderIsReportedAsFailed() {
        RuntimeException refused = assertThrows(RuntimeException.class, () -> sendWithAnswer(
                "{\"req_id\":\"1\",\"status\":{\"reason\":\"Mobile Number is not valid\",\"code\":\"312\",\"info\":\"REJECTED\"}}"));
        assertTrue(refused.getMessage().contains("Mobile Number is not valid"));
    }

    @Test
    public void acceptedOrUnknownAnswerIsTakenAsSent() {
        sendWithAnswer("{\"req_id\":\"1\",\"status\":{\"reason\":\"Application Accepted\",\"code\":\"200\",\"info\":\"ACCEPTED\"}}");
        sendWithAnswer("OK");
        sendWithAnswer(null);
    }
}
