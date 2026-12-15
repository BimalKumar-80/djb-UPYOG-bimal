package org.egov.web.notification.sms.models;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Response returned for a single notification dispatch.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationResponse {
    private String requestId;
    private String mobileNumber;
    private NotificationChannel requestedChannel;
    private NotificationStatus overallStatus;
    private ChannelResult smsResult;
    private ChannelResult whatsappResult;
    private String message;
    private long timestamp;
}
