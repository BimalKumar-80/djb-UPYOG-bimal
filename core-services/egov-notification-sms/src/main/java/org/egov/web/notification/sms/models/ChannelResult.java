package org.egov.web.notification.sms.models;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Per-channel delivery outcome.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChannelResult {
    private boolean attempted;
    private boolean success;
    private String status;
    private String detail;

    public static ChannelResult skipped(String reason) {
        return ChannelResult.builder()
                .attempted(false)
                .success(false)
                .status("SKIPPED")
                .detail(reason)
                .build();
    }

    public static ChannelResult sent(String detail) {
        return ChannelResult.builder()
                .attempted(true)
                .success(true)
                .status("SENT")
                .detail(detail)
                .build();
    }

    public static ChannelResult failed(String detail) {
        return ChannelResult.builder()
                .attempted(true)
                .success(false)
                .status("FAILED")
                .detail(detail)
                .build();
    }
}
