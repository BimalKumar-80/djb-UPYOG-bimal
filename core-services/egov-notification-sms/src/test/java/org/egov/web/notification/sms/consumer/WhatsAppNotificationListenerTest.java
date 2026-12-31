package org.egov.web.notification.sms.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.web.notification.sms.consumer.contract.WhatsAppRequest;
import org.egov.web.notification.sms.models.NotificationResponse;
import org.egov.web.notification.sms.models.NotificationStatus;
import org.egov.web.notification.sms.models.Sms;
import org.egov.web.notification.sms.service.NotificationDispatcherService;
import org.egov.web.notification.sms.service.WhatsAppService;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.Mock;
import org.mockito.junit.MockitoJUnitRunner;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Method;
import java.util.HashMap;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@RunWith(MockitoJUnitRunner.class)
public class WhatsAppNotificationListenerTest {

    @Mock
    private WhatsAppService whatsAppService;

    @Mock
    private NotificationDispatcherService notificationDispatcherService;

    @Mock
    private CustomKafkaTemplate<String, WhatsAppRequest> kafkaTemplate;

    private WhatsAppNotificationListener listener;

    @Before
    public void setUp() {
        listener = new WhatsAppNotificationListener();
        ReflectionTestUtils.setField(listener, "objectMapper", new ObjectMapper());
        ReflectionTestUtils.setField(listener, "whatsAppService", whatsAppService);
        ReflectionTestUtils.setField(listener, "notificationDispatcherService", notificationDispatcherService);
        ReflectionTestUtils.setField(listener, "kafkaTemplate", kafkaTemplate);
        ReflectionTestUtils.setField(listener, "whatsappEnabled", true);
        ReflectionTestUtils.setField(listener, "maxMessageAgeMs", 86400000L);
    }

    @Test
    public void testKafkaListenerPreservesSmsGroupId() throws NoSuchMethodException {
        Method method = WhatsAppNotificationListener.class.getMethod("process", HashMap.class, Long.class);
        KafkaListener annotation = method.getAnnotation(KafkaListener.class);
        assertNotNull(annotation);
        assertEquals("whatsapp-notification-listener", annotation.id());
        assertEquals("${spring.kafka.consumer.group-id:sms}", annotation.groupId());
    }

    @Test
    public void testStaleKafkaMessage_Skipped() {
        HashMap<String, Object> record = new HashMap<>();
        record.put("mobileNumber", "9999999999");
        record.put("templateName", "ekyc_application_pending");

        long twoDaysAgo = System.currentTimeMillis() - (2L * 86400000L);
        listener.process(record, twoDaysAgo);

        verify(notificationDispatcherService, never()).dispatch(any(Sms.class));
        verify(whatsAppService, never()).sendWhatsAppTemplate(any(WhatsAppRequest.class));
    }

    @Test
    public void testFreshKafkaMessage_Dispatched() {
        when(notificationDispatcherService.dispatch(any(Sms.class)))
                .thenReturn(NotificationResponse.builder().overallStatus(NotificationStatus.SENT).build());

        HashMap<String, Object> record = new HashMap<>();
        record.put("mobileNumber", "9999999999");
        record.put("templateName", "ekyc_application_pending");

        long fiveMinutesAgo = System.currentTimeMillis() - 300000L;
        listener.process(record, fiveMinutesAgo);

        verify(notificationDispatcherService, times(1)).dispatch(any(Sms.class));
    }
}
