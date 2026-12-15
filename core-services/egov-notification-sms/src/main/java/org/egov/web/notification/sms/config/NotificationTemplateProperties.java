package org.egov.web.notification.sms.config;

import lombok.Data;
import org.egov.web.notification.sms.models.NotificationChannel;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.HashMap;
import java.util.Map;

/**
 * Loosely-coupled, config-driven template and channel registry for SMS and WhatsApp.
 * Allows defining multiple named templates and per-template channels in application.properties / YAML without code changes.
 */
@Configuration
@ConfigurationProperties(prefix = "notification.templates")
@Data
public class NotificationTemplateProperties {

    private Map<String, SmsTemplateConfig> sms = new HashMap<>();
    private Map<String, WhatsAppTemplateConfig> whatsapp = new HashMap<>();
    private Map<String, NotificationChannel> channel = new HashMap<>();

    @Data
    public static class SmsTemplateConfig {
        private String dltTemplateId;
        private String messageType; // PM or UC
        private String body;
    }

    @Data
    public static class WhatsAppTemplateConfig {
        private String templateName;
        private String language = "en";
        private String bodyParams;
        private String buttonType;
        private String buttonParams;
    }
}
