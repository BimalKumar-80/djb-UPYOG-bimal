package org.egov.web.notification.sms.consumer;

import org.egov.web.notification.sms.utils.LogMask;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.web.notification.sms.consumer.contract.SMSRequest;
import org.egov.web.notification.sms.models.NotificationResponse;
import org.egov.web.notification.sms.models.NotificationStatus;
import org.egov.web.notification.sms.models.RequestContext;
import org.egov.web.notification.sms.models.Sms;
import org.egov.web.notification.sms.service.NotificationDispatcherService;
import org.egov.web.notification.sms.service.SMSService;
import org.egov.web.notification.sms.service.WhatsAppService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationContext;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClientException;

import java.util.HashMap;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Slf4j
@Service
public class SmsNotificationListener {

    private final ApplicationContext context;
    private final SMSService smsService;
    private final CustomKafkaTemplate<String, SMSRequest> kafkaTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Value("${kafka.topics.expiry.sms:}")
    String expiredSmsTopic;

    @Value("${kafka.topics.backup.sms:}")
    String backupSmsTopic;

    @Value("${kafka.topics.error.sms:}")
    String errorSmsTopic;

    @Value("${sms.enabled:true}")
    Boolean smsEnable;

    @Autowired(required = false)
    private WhatsAppService whatsAppService;

    @Value("${whatsapp.enabled:false}")
    private Boolean whatsappEnabled;

    @Autowired(required = false)
    @Qualifier("notificationExecutor")
    private Executor notificationExecutor;

    @Autowired(required = false)
    private NotificationDispatcherService notificationDispatcherService;

    @Autowired
    public SmsNotificationListener(
            ApplicationContext context,
            SMSService smsService,
            CustomKafkaTemplate<String, SMSRequest> kafkaTemplate) {
        this.smsService = smsService;
        this.context = context;
        this.kafkaTemplate = kafkaTemplate;
    }

    @KafkaListener(
            id = "sms-notification-listener",
            groupId = "${spring.kafka.consumer.group-id:sms}",
            topics = "${kafka.topics.notification.sms.name:egov.core.notification.sms}",
            concurrency = "${kafka.listener.sms.concurrency:5}"
    )
    public void process(HashMap<String, Object> consumerRecord) {
        processMessage(consumerRecord);
    }

    @KafkaListener(
            id = "sms-otp-notification-listener",
            groupId = "${spring.kafka.consumer.group-id:sms}",
            topics = "${kafka.topics.notification.sms.otp.name:egov.core.notification.sms.otp}",
            concurrency = "${kafka.listener.otp.concurrency:10}"
    )
    public void processOtp(HashMap<String, Object> consumerRecord) {
        processMessage(consumerRecord);
    }

    private void processMessage(HashMap<String, Object> consumerRecord) {
        RequestContext.setId(UUID.randomUUID().toString());
        SMSRequest request = null;
        try {
            if (!Boolean.TRUE.equals(smsEnable)) {
                log.info("Sms service is disabled. Set sms.enabled=true to enable it.");
                return;
            }

            request = objectMapper.convertValue(consumerRecord, SMSRequest.class);
            Sms sms = request.toDomain();

            if (sms.isExpired()) {
                log.info("Notification Expired (expiryTime={}) for mobile {}", sms.getExpiryTime(), LogMask.mask(sms.getMobileNumber()));
                if (!StringUtils.isEmpty(expiredSmsTopic)) {
                    kafkaTemplate.send(expiredSmsTopic, request.withoutOtp());
                }
                return;
            }

            if (notificationDispatcherService != null) {
                NotificationResponse response = notificationDispatcherService.dispatch(sms);
                if (response.getOverallStatus() == NotificationStatus.EXPIRED && !StringUtils.isEmpty(expiredSmsTopic)) {
                    kafkaTemplate.send(expiredSmsTopic, request.withoutOtp());
                } else if (response.getOverallStatus() == NotificationStatus.FAILED && !StringUtils.isEmpty(errorSmsTopic)) {
                    kafkaTemplate.send(errorSmsTopic, request.withoutOtp());
                }
            } else {
                dispatchNotificationsInParallel(sms);
            }
        } catch (RestClientException rx) {
            log.info("Going to backup SMS Service", rx);
            if (!StringUtils.isEmpty(backupSmsTopic)) {
                kafkaTemplate.send(backupSmsTopic, request);
            } else if (!StringUtils.isEmpty(errorSmsTopic)) {
                kafkaTemplate.send(errorSmsTopic, request == null ? null : request.withoutOtp());
            } else {
                throw rx;
            }
        } catch (Exception ex) {
            log.error("Notification processing failed", ex);
            if (!StringUtils.isEmpty(errorSmsTopic)) {
                kafkaTemplate.send(errorSmsTopic, request == null ? null : request.withoutOtp());
            } else {
                throw ex;
            }
        }
    }

    private void dispatchNotificationsInParallel(Sms sms) {
        CompletableFuture<Void> smsFuture = null;
        if (Boolean.TRUE.equals(smsEnable)) {
            smsFuture = CompletableFuture.runAsync(() -> {
                try {
                    smsService.sendSMS(sms);
                } catch (Exception e) {
                    log.error("Failed to send SMS to {}: {}", sms != null ? LogMask.mask(sms.getMobileNumber()) : null, LogMask.maskNumbers(e.toString()));
                }
            }, notificationExecutor);
        }

        CompletableFuture<Void> whatsappFuture = null;
        if (Boolean.TRUE.equals(whatsappEnabled) && whatsAppService != null) {
            whatsappFuture = CompletableFuture.runAsync(() -> {
                try {
                    whatsAppService.sendWhatsApp(sms);
                } catch (Exception e) {
                    log.error("Failed to send WhatsApp to {}: {}", sms != null ? LogMask.mask(sms.getMobileNumber()) : null, LogMask.maskNumbers(e.toString()));
                }
            }, notificationExecutor);
        }

        try {
            if (smsFuture != null && whatsappFuture != null) {
                CompletableFuture.allOf(smsFuture, whatsappFuture).get(15, TimeUnit.SECONDS);
            } else if (smsFuture != null) {
                smsFuture.get(15, TimeUnit.SECONDS);
            } else if (whatsappFuture != null) {
                whatsappFuture.get(15, TimeUnit.SECONDS);
            }
        } catch (TimeoutException te) {
            log.warn("Notification dispatch timed out after 15 seconds for mobile {}.",
                    sms != null ? LogMask.mask(sms.getMobileNumber()) : null);
            if (whatsappFuture != null && !whatsappFuture.isDone()) {
                whatsappFuture.cancel(true);
            }
            if (smsFuture != null && !smsFuture.isDone()) {
                smsFuture.cancel(true);
            }
        } catch (Exception e) {
            log.error("Exception waiting for parallel notification dispatch to {}: {}",
                    sms != null ? LogMask.mask(sms.getMobileNumber()) : null, LogMask.maskNumbers(e.toString()));
        }
    }
}
