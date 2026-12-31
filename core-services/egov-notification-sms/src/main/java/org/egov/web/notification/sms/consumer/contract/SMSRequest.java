package org.egov.web.notification.sms.consumer.contract;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.extern.slf4j.Slf4j;
import org.egov.web.notification.sms.models.Category;
import org.egov.web.notification.sms.models.NotificationChannel;
import org.egov.web.notification.sms.models.Sms;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;

@Slf4j
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@ToString(exclude = {"mobileNumber", "message", "email", "users", "parameters", "namedParameters"})
public class SMSRequest {

    @Pattern(regexp = "^[0-9]{10}$", message = "MobileNumber should be 10 digit number")
    private String mobileNumber;

    @Size(max = 1000)
    private String message;
    private Category category;
    private Long expiryTime;

    // Unused for future upgrades (users[] is also used as legacy templateKey/params carrier)
    private String locale;
    private String tenantId;
    private String email;
    private String[] users;
    private String templateId;

    // Loosely-coupled channel & template fields
    private NotificationChannel channel;
    private String templateKey;
    private String whatsappTemplateName;
    private String language;
    private List<String> parameters;
    private Map<String, String> namedParameters;

    public SMSRequest(String mobileNumber, String message, Category category, Long expiryTime,
                      String locale, String tenantId, String email, String[] users, String templateId) {
        this.mobileNumber = mobileNumber;
        this.message = message;
        this.category = category;
        this.expiryTime = expiryTime;
        this.locale = locale;
        this.tenantId = tenantId;
        this.email = email;
        this.users = users;
        this.templateId = templateId;
    }

    public Sms toDomain() {
        Category resolvedCategory = (category == null) ? Category.OTHERS : category;
        return Sms.builder()
                .mobileNumber(mobileNumber)
                .message(message)
                .category(resolvedCategory)
                .expiryTime(expiryTime)
                .templateId(templateId)
                .users(users)
                .channel(channel)
                .templateKey(templateKey)
                .whatsappTemplateName(whatsappTemplateName)
                .language(language)
                .parameters(parameters)
                .namedParameters(namedParameters)
                .build();
    }

    /** For the error and expiry topics: an OTP is of no use there and must not stay readable. */
    public SMSRequest withoutOtp() {
        String firstUser = users != null && users.length > 0 ? users[0] : null;
        if (Category.isOtp(category, templateKey, whatsappTemplateName, firstUser)) {
            message = null;
            parameters = null;
            namedParameters = null;
            users = firstUser == null ? null : new String[]{firstUser};
        }
        return this;
    }
}
