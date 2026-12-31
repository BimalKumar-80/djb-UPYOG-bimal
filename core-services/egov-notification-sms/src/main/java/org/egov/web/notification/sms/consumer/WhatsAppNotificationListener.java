package org.egov.web.notification.sms.consumer;

import org.egov.web.notification.sms.utils.LogMask;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.web.notification.sms.consumer.contract.WhatsAppRequest;
import org.egov.web.notification.sms.models.NotificationChannel;
import org.egov.web.notification.sms.models.NotificationResponse;
import org.egov.web.notification.sms.models.NotificationStatus;
import org.egov.web.notification.sms.models.RequestContext;
import org.egov.web.notification.sms.models.Sms;
import org.egov.web.notification.sms.service.NotificationDispatcherService;
import org.egov.web.notification.sms.service.WhatsAppService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.HashMap;
import java.util.UUID;

@Slf4j
@Service
public class WhatsAppNotificationListener {

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private WhatsAppService whatsAppService;

    @Autowired(required = false)
    private NotificationDispatcherService notificationDispatcherService;

    @Autowired(required = false)
    private CustomKafkaTemplate<String, WhatsAppRequest> kafkaTemplate;

    @Value("${whatsapp.enabled:false}")
    private Boolean whatsappEnabled;

    @Value("${kafka.topics.expiry.sms:}")
    private String expiredTopic;

    @Value("${kafka.topics.error.sms:}")
    private String errorTopic;

    @Value("${whatsapp.message.max-age-ms:86400000}")
    private long maxMessageAgeMs = 86400000L;

    @KafkaListener(
            id = "whatsapp-notification-listener",
            groupId = "${spring.kafka.consumer.group-id:sms}",
            topics = "${kafka.topics.notification.whatsapp.name}",
            concurrency = "${kafka.listener.whatsapp.concurrency:10}"
    )
    public void process(
            HashMap<String, Object> consumerRecord,
            @Header(name = KafkaHeaders.RECEIVED_TIMESTAMP, required = false) Long receivedTimestamp) {
        RequestContext.setId(UUID.randomUUID().toString());
        WhatsAppRequest request = null;
        try {
            request = objectMapper.convertValue(consumerRecord, WhatsAppRequest.class);
            if (request.getChannel() == null) {
                request.setChannel(NotificationChannel.WHATSAPP);
            }

            if (!Boolean.TRUE.equals(whatsappEnabled) && request.getChannel() == NotificationChannel.WHATSAPP) {
                log.info("WhatsApp service is disabled. Set whatsapp.enabled=true to enable it.");
                return;
            }

            if (maxMessageAgeMs > 0 && receivedTimestamp != null) {
                long ageMs = System.currentTimeMillis() - receivedTimestamp;
                if (ageMs > maxMessageAgeMs) {
                    log.warn("Skipping stale WhatsApp message (ageMs={}, maxAgeMs={}) for mobile {}, template {}",
                            ageMs, maxMessageAgeMs, LogMask.mask(request.getMobileNumber()),
                            request.getTemplateName() != null ? request.getTemplateName() : request.getTemplateKey());
                    return;
                }
            }

            log.info("Received WhatsApp request for mobile {}, template {}, channel {}",
                    LogMask.mask(request.getMobileNumber()),
                    request.getTemplateName() != null ? request.getTemplateName() : request.getTemplateKey(),
                    request.getChannel());

            Sms sms = request.toDomain();
            if (sms.isExpired()) {
                log.info("WhatsApp notification expired for mobile {} (expiryTime={})",
                        LogMask.mask(request.getMobileNumber()), request.getExpiryTime());
                if (kafkaTemplate != null && !StringUtils.isEmpty(expiredTopic)) {
                    kafkaTemplate.send(expiredTopic, request.withoutOtp());
                }
                return;
            }

            if (notificationDispatcherService != null) {
                NotificationResponse response = notificationDispatcherService.dispatch(sms);
                if (response.getOverallStatus() == NotificationStatus.FAILED
                        && kafkaTemplate != null && !StringUtils.isEmpty(errorTopic)) {
                    kafkaTemplate.send(errorTopic, request.withoutOtp());
                }
            } else {
                whatsAppService.sendWhatsAppTemplate(request);
            }
        } catch (Exception ex) {
            log.error("WhatsApp template processing failed", ex);
            if (kafkaTemplate != null && !StringUtils.isEmpty(errorTopic) && request != null) {
                kafkaTemplate.send(errorTopic, request.withoutOtp());
            }
        }
    }

    public void process(HashMap<String, Object> consumerRecord) {
        process(consumerRecord, null);
    }
}
