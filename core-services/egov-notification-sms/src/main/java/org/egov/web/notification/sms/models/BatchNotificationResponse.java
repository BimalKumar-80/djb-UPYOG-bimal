package org.egov.web.notification.sms.models;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Aggregated response for a batch notification dispatch.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BatchNotificationResponse {
    private int totalRequested;
    private int sentCount;
    private int partialSuccessCount;
    private int failedCount;
    private int expiredCount;
    private int skippedCount;
    private long processingTimeMs;
    private List<NotificationResponse> results;
}
