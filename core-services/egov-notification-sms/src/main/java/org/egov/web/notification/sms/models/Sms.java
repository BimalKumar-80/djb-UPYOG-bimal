package org.egov.web.notification.sms.models;

import lombok.*;
import java.util.List;
import java.util.Map;

import static org.apache.commons.lang3.StringUtils.isNotEmpty;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@EqualsAndHashCode
@ToString(exclude = {"mobileNumber", "message", "users", "parameters", "namedParameters"})
public class Sms {
    private String mobileNumber;
    private String message;
    private Category category;
    private Long expiryTime;
    private String templateId;
    private String[] users;

    // Loosely-coupled template & channel routing fields
    private NotificationChannel channel;
    private String templateKey;
    private String whatsappTemplateName;
    private String language;
    private List<String> parameters;
    private Map<String, String> namedParameters;

    /**
     * Backward-compatible constructor used by existing listeners and tests.
     */
    public Sms(String mobileNumber, String message, Category category, Long expiryTime, String templateId, String[] users) {
        this.mobileNumber = mobileNumber;
        this.message = message;
        this.category = category;
        this.expiryTime = expiryTime;
        this.templateId = templateId;
        this.users = users;
    }

    public boolean isValid() {
        return isNotEmpty(mobileNumber)
                && (isNotEmpty(message) || isNotEmpty(templateKey) || isNotEmpty(whatsappTemplateName));
    }

    public boolean isExpired() {
        return expiryTime != null && expiryTime < System.currentTimeMillis();
    }
}