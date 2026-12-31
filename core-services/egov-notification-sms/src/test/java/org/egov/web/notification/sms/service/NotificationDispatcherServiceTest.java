package org.egov.web.notification.sms.service;

import org.egov.web.notification.sms.config.NotificationTemplateProperties;
import org.egov.web.notification.sms.models.BatchNotificationResponse;
import org.egov.web.notification.sms.models.Category;
import org.egov.web.notification.sms.models.NotificationChannel;
import org.egov.web.notification.sms.models.NotificationResponse;
import org.egov.web.notification.sms.models.NotificationStatus;
import org.egov.web.notification.sms.models.Sms;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.Mock;
import org.mockito.junit.MockitoJUnitRunner;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@RunWith(MockitoJUnitRunner.class)
public class NotificationDispatcherServiceTest {

    @Mock
    private SMSService smsService;

    @Mock
    private WhatsAppService whatsAppService;

    private ExecutorService executor;
    private NotificationDispatcherService dispatcherService;

    @Before
    public void setUp() {
        executor = Executors.newFixedThreadPool(10);
        dispatcherService = new NotificationDispatcherService();
        ReflectionTestUtils.setField(dispatcherService, "smsService", smsService);
        ReflectionTestUtils.setField(dispatcherService, "whatsAppService", whatsAppService);
        ReflectionTestUtils.setField(dispatcherService, "notificationExecutor", executor);
        ReflectionTestUtils.setField(dispatcherService, "smsEnabled", true);
        ReflectionTestUtils.setField(dispatcherService, "whatsappEnabled", true);
        ReflectionTestUtils.setField(dispatcherService, "dispatchTimeoutMs", 15000L);
    }

    @After
    public void tearDown() {
        executor.shutdownNow();
    }

    @Test
    public void testChannelSmsOnly_SkipsWhatsApp() {
        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("OTP is 123456")
                .category(Category.OTP)
                .channel(NotificationChannel.SMS)
                .build();

        NotificationResponse response = dispatcherService.dispatch(sms);

        assertEquals(NotificationStatus.SENT, response.getOverallStatus());
        assertTrue(response.getSmsResult().isAttempted());
        assertTrue(response.getSmsResult().isSuccess());
        assertFalse(response.getWhatsappResult().isAttempted());
        verify(smsService, times(1)).sendSMS(any(Sms.class));
        verify(whatsAppService, never()).sendWhatsApp(any(Sms.class));
    }

    @Test
    public void testChannelWhatsAppOnly_SkipsSms() {
        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("OTP is 123456")
                .category(Category.OTP)
                .channel(NotificationChannel.WHATSAPP)
                .build();

        NotificationResponse response = dispatcherService.dispatch(sms);

        assertEquals(NotificationStatus.SENT, response.getOverallStatus());
        assertFalse(response.getSmsResult().isAttempted());
        assertTrue(response.getWhatsappResult().isAttempted());
        assertTrue(response.getWhatsappResult().isSuccess());
        verify(smsService, never()).sendSMS(any(Sms.class));
        verify(whatsAppService, times(1)).sendWhatsApp(any(Sms.class));
    }

    @Test
    public void testChannelBoth_DispatchesBoth() {
        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("OTP is 123456")
                .category(Category.OTP)
                .channel(NotificationChannel.BOTH)
                .build();

        NotificationResponse response = dispatcherService.dispatch(sms);

        assertEquals(NotificationStatus.SENT, response.getOverallStatus());
        assertTrue(response.getSmsResult().isSuccess());
        assertTrue(response.getWhatsappResult().isSuccess());
        verify(smsService, times(1)).sendSMS(any(Sms.class));
        verify(whatsAppService, times(1)).sendWhatsApp(any(Sms.class));
    }

    @Test
    public void testExpiredNotification_NotDispatchedForAnyCategory() {
        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("Time-sensitive alert")
                .category(Category.TRANSACTION)
                .expiryTime(System.currentTimeMillis() - 1000L)
                .channel(NotificationChannel.BOTH)
                .build();

        NotificationResponse response = dispatcherService.dispatch(sms);

        assertEquals(NotificationStatus.EXPIRED, response.getOverallStatus());
        verify(smsService, never()).sendSMS(any(Sms.class));
        verify(whatsAppService, never()).sendWhatsApp(any(Sms.class));
    }

    @Test
    public void testBatchDispatch_ConcurrentWithoutSkippingAny() {
        AtomicInteger smsCount = new AtomicInteger(0);
        AtomicInteger waCount = new AtomicInteger(0);

        doAnswer(inv -> {
            Thread.sleep(50);
            smsCount.incrementAndGet();
            return null;
        }).when(smsService).sendSMS(any(Sms.class));

        doAnswer(inv -> {
            Thread.sleep(50);
            waCount.incrementAndGet();
            return null;
        }).when(whatsAppService).sendWhatsApp(any(Sms.class));

        List<Sms> batch = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            batch.add(Sms.builder()
                    .mobileNumber("9999999999" + String.format("%02d", i))
                    .message("Message " + i)
                    .category(Category.OTHERS)
                    .channel(NotificationChannel.BOTH)
                    .build());
        }

        BatchNotificationResponse response = dispatcherService.dispatchBatch(batch);

        assertEquals(20, response.getTotalRequested());
        assertEquals(20, response.getSentCount());
        assertEquals(0, response.getFailedCount());
        assertEquals(20, smsCount.get());
        assertEquals(20, waCount.get());
        assertEquals(20, response.getResults().size());
    }

    @Test
    public void testPerTemplateDynamicChannelConfig_RoutesOnlyWhatsApp() {
        NotificationTemplateProperties props = new NotificationTemplateProperties();
        props.getChannel().put("waOnlyTemplate", NotificationChannel.WHATSAPP);
        ReflectionTestUtils.setField(dispatcherService, "templateProperties", props);

        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("Alert")
                .templateKey("waOnlyTemplate")
                .category(Category.OTHERS)
                .build();

        NotificationResponse response = dispatcherService.dispatch(sms);

        assertEquals(NotificationStatus.SENT, response.getOverallStatus());
        assertEquals(NotificationChannel.WHATSAPP, response.getRequestedChannel());
        verify(smsService, never()).sendSMS(any(Sms.class));
        verify(whatsAppService, times(1)).sendWhatsApp(any(Sms.class));
    }

    @Test
    public void testPerTemplateIdDynamicChannelConfig_RoutesOnlySms() {
        NotificationTemplateProperties props = new NotificationTemplateProperties();
        props.getChannel().put("1777179257591859804", NotificationChannel.SMS);
        ReflectionTestUtils.setField(dispatcherService, "templateProperties", props);

        Sms sms = Sms.builder()
                .mobileNumber("9999999999")
                .message("eKYC Pending")
                .templateId("1777179257591859804")
                .category(Category.NOTIFICATION)
                .build();

        NotificationResponse response = dispatcherService.dispatch(sms);

        assertEquals(NotificationStatus.SENT, response.getOverallStatus());
        assertEquals(NotificationChannel.SMS, response.getRequestedChannel());
        verify(smsService, times(1)).sendSMS(any(Sms.class));
        verify(whatsAppService, never()).sendWhatsApp(any(Sms.class));
    }
}
