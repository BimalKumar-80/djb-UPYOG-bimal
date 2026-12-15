package org.egov.web.notification.sms.service;

import org.egov.web.notification.sms.config.NotificationTemplateProperties;
import org.egov.web.notification.sms.config.SMSProperties;
import org.egov.web.notification.sms.models.Category;
import org.egov.web.notification.sms.models.Sms;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.Mock;
import org.mockito.runners.MockitoJUnitRunner;
import org.springframework.core.env.Environment;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.Assert.*;
import static org.mockito.Mockito.when;

@RunWith(MockitoJUnitRunner.class)
public class NotificationTemplateServiceTest {

    @Mock
    private Environment env;

    @Mock
    private SMSProperties smsProperties;

    private NotificationTemplateProperties templateProperties;
    private NotificationTemplateService templateService;

    @Before
    public void setUp() {
        templateProperties = new NotificationTemplateProperties();

        NotificationTemplateProperties.SmsTemplateConfig billSms = new NotificationTemplateProperties.SmsTemplateConfig();
        billSms.setDltTemplateId("1777000111222333");
        billSms.setMessageType("PM");
        billSms.setBody("Dear {1}, your DJB water bill of Rs.{2} is due on {dueDate}.");
        templateProperties.getSms().put("billAlert", billSms);

        NotificationTemplateProperties.WhatsAppTemplateConfig billWa = new NotificationTemplateProperties.WhatsAppTemplateConfig();
        billWa.setTemplateName("djb_bill_alert_v1");
        billWa.setLanguage("en");
        billWa.setBodyParams("{1}|Rs.{2}|{dueDate}");
        templateProperties.getWhatsapp().put("billAlert", billWa);

        templateService = new NotificationTemplateService(env, smsProperties, "djb_portal_otp_verification");
        ReflectionTestUtils.setField(templateService, "templateProperties", templateProperties);
    }

    @Test
    public void testDeclarativeSmsTemplateResolution() {
        Map<String, String> named = new HashMap<>();
        named.put("dueDate", "2026-12-31");

        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .templateKey("billAlert")
                .category(Category.TRANSACTION)
                .parameters(Arrays.asList("Dev", "450"))
                .namedParameters(named)
                .build();

        NotificationTemplateService.ResolvedSmsTemplate resolved = templateService.resolveSmsTemplate(sms);

        assertEquals("1777000111222333", resolved.getTemplateId());
        assertEquals("PM", resolved.getMessageType());
        assertEquals("Dear Dev, your DJB water bill of Rs.450 is due on 2026-12-31.", resolved.getMessage());
    }

    @Test
    @SuppressWarnings("unchecked")
    public void testDeclarativeWhatsAppTemplateResolution() {
        Map<String, String> named = new HashMap<>();
        named.put("dueDate", "2026-12-31");

        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .templateKey("billAlert")
                .category(Category.TRANSACTION)
                .parameters(Arrays.asList("Devendra", "450"))
                .namedParameters(named)
                .build();

        Map<String, Object> payload = templateService.buildWhatsAppPayload(sms);

        assertEquals("template", payload.get("type"));
        Map<String, Object> template = (Map<String, Object>) payload.get("template");
        assertEquals("djb_bill_alert_v1", template.get("name"));

        List<Map<String, Object>> components = (List<Map<String, Object>>) template.get("components");
        assertEquals(1, components.size());
        List<Map<String, Object>> params = (List<Map<String, Object>>) components.get(0).get("parameters");
        assertEquals("Dev", params.get(0).get("text"));
        assertEquals("Rs.450", params.get(1).get("text"));
        assertEquals("2026-12-31", params.get(2).get("text"));
    }

    @Test
    @SuppressWarnings("unchecked")
    public void testExplicitWhatsAppTemplateNameOverride() {
        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .whatsappTemplateName("custom_promo_template")
                .language("hi")
                .parameters(Collections.singletonList("Namaste"))
                .build();

        Map<String, Object> payload = templateService.buildWhatsAppPayload(sms);

        assertEquals("template", payload.get("type"));
        Map<String, Object> template = (Map<String, Object>) payload.get("template");
        assertEquals("custom_promo_template", template.get("name"));
        Map<String, Object> lang = (Map<String, Object>) template.get("language");
        assertEquals("hi", lang.get("code"));
    }

    @Test
    public void testUnicodeAutoDetectionWithoutHardcodedTemplateIds() {
        when(smsProperties.getPinnacleDefaultTemplateId()).thenReturn("9999");

        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("प्रिय उपभोक्ता, आपका बिल तैयार है।")
                .category(Category.OTHERS)
                .build();

        NotificationTemplateService.ResolvedSmsTemplate resolved = templateService.resolveSmsTemplate(sms);
        assertEquals("UC", resolved.getMessageType());
    }
}
