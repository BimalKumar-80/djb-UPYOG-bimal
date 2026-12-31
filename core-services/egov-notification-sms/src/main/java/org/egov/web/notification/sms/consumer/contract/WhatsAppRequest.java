package org.egov.web.notification.sms.consumer.contract;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import org.egov.web.notification.sms.models.Category;
import org.egov.web.notification.sms.models.NotificationChannel;
import org.egov.web.notification.sms.models.Sms;

import java.util.List;
import java.util.Map;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@ToString(exclude = {"mobileNumber", "message", "parameters", "namedParameters"})
public class WhatsAppRequest {
    private String mobileNumber;
    private String templateName;
    private List<String> parameters;
    private String language;

    // Unified optional fields for channel routing, expiry, and template registry
    private String message;
    private Category category;
    private Long expiryTime;
    private NotificationChannel channel;
    private String templateKey;
    private String smsTemplateId;
    private Map<String, String> namedParameters;

    public Sms toDomain() {
        return Sms.builder()
                .mobileNumber(mobileNumber)
                .message(message)
                .category(category == null ? Category.OTHERS : category)
                .expiryTime(expiryTime)
                .templateId(smsTemplateId)
                .channel(channel == null ? NotificationChannel.WHATSAPP : channel)
                .templateKey(templateKey)
                .whatsappTemplateName(templateName)
                .language(language)
                .parameters(parameters)
                .namedParameters(namedParameters)
                .build();
    }

    /** For the error and expiry topics: an OTP is of no use there and must not stay readable. */
    public WhatsAppRequest withoutOtp() {
        if (Category.isOtp(category, templateKey, templateName)) {
            message = null;
            parameters = null;
            namedParameters = null;
        }
        return this;
    }
}
