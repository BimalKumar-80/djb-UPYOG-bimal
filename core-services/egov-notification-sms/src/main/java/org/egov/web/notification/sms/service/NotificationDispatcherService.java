package org.egov.web.notification.sms.service;

import org.egov.web.notification.sms.utils.LogMask;
import lombok.extern.slf4j.Slf4j;
import org.egov.web.notification.sms.config.NotificationTemplateProperties;
import org.egov.web.notification.sms.models.BatchNotificationResponse;
import org.egov.web.notification.sms.models.ChannelResult;
import org.egov.web.notification.sms.models.NotificationChannel;
import org.egov.web.notification.sms.models.NotificationResponse;
import org.egov.web.notification.sms.models.NotificationStatus;
import org.egov.web.notification.sms.models.RequestContext;
import org.egov.web.notification.sms.models.Sms;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.Collectors;

/**
 * Central, loosely-coupled notification dispatcher used by both REST APIs and Kafka listeners.
 * Enforces expiryTime, routes by NotificationChannel (SMS / WHATSAPP / BOTH),
 * and dispatches concurrently without thread-pool starvation or skipping messages.
 */
@Service
@Slf4j
public class NotificationDispatcherService {

    @Autowired
    private SMSService smsService;

    @Autowired
    private WhatsAppService whatsAppService;

    @Autowired
    @Qualifier("notificationExecutor")
    private Executor notificationExecutor;

    @Autowired(required = false)
    private NotificationTemplateProperties templateProperties;

    @Autowired(required = false)
    private NotificationTemplateService templateService;

    @Value("${sms.enabled:true}")
    private Boolean smsEnabled;

    @Value("${whatsapp.enabled:false}")
    private Boolean whatsappEnabled;

    @Value("${notification.dispatch.timeout.ms:15000}")
    private long dispatchTimeoutMs;

    public NotificationResponse dispatch(Sms sms) {
        String requestId = RequestContext.getId() != null ? RequestContext.getId() : UUID.randomUUID().toString();
        try {
            return dispatchAsync(sms, requestId).get(dispatchTimeoutMs, TimeUnit.MILLISECONDS);
        } catch (TimeoutException te) {
            log.warn("Notification dispatch [{}] timed out after {}ms for mobile {}",
                    requestId, dispatchTimeoutMs, sms != null ? LogMask.mask(sms.getMobileNumber()) : null);
            return NotificationResponse.builder()
                    .requestId(requestId)
                    .mobileNumber(sms != null ? sms.getMobileNumber() : null)
                    .requestedChannel(sms != null && sms.getChannel() != null ? sms.getChannel() : NotificationChannel.BOTH)
                    .overallStatus(NotificationStatus.FAILED)
                    .smsResult(ChannelResult.failed("Timed out after " + dispatchTimeoutMs + "ms"))
                    .whatsappResult(ChannelResult.failed("Timed out after " + dispatchTimeoutMs + "ms"))
                    .message("Notification dispatch timed out")
                    .timestamp(System.currentTimeMillis())
                    .build();
        } catch (Exception e) {
            log.error("Unexpected error dispatching notification [{}]: {}", requestId, LogMask.maskNumbers(e.toString()));
            return NotificationResponse.builder()
                    .requestId(requestId)
                    .mobileNumber(sms != null ? sms.getMobileNumber() : null)
                    .requestedChannel(sms != null && sms.getChannel() != null ? sms.getChannel() : NotificationChannel.BOTH)
                    .overallStatus(NotificationStatus.FAILED)
                    .message("Notification dispatch failed: " + e.getMessage())
                    .timestamp(System.currentTimeMillis())
                    .build();
        }
    }

    /**
     * Non-blocking async dispatch that never blocks executor threads waiting on child futures.
     */
    public CompletableFuture<NotificationResponse> dispatchAsync(Sms sms, String requestId) {
        long now = System.currentTimeMillis();

        if (sms == null || !sms.isValid()) {
            log.warn("Invalid notification request [{}]: {}", requestId, sms);
            return CompletableFuture.completedFuture(NotificationResponse.builder()
                    .requestId(requestId)
                    .mobileNumber(sms != null ? sms.getMobileNumber() : null)
                    .requestedChannel(sms != null ? sms.getChannel() : null)
                    .overallStatus(NotificationStatus.SKIPPED)
                    .smsResult(ChannelResult.skipped("Invalid request"))
                    .whatsappResult(ChannelResult.skipped("Invalid request"))
                    .message("Invalid notification request: mobileNumber and message/templateKey are required")
                    .timestamp(now)
                    .build());
        }

        NotificationChannel requestedChannel = resolveChannel(sms);

        // Enforce expiryTime for all time-sensitive notifications across all channels
        if (sms.isExpired()) {
            log.info("Notification expired [{}] for mobile {} (expiryTime={}, now={})",
                    requestId, LogMask.mask(sms.getMobileNumber()), sms.getExpiryTime(), now);
            return CompletableFuture.completedFuture(NotificationResponse.builder()
                    .requestId(requestId)
                    .mobileNumber(sms.getMobileNumber())
                    .requestedChannel(requestedChannel)
                    .overallStatus(NotificationStatus.EXPIRED)
                    .smsResult(ChannelResult.skipped("Notification expired before dispatch"))
                    .whatsappResult(ChannelResult.skipped("Notification expired before dispatch"))
                    .message("Notification expired (expiryTime < currentTime)")
                    .timestamp(now)
                    .build());
        }

        boolean wantSms = requestedChannel == NotificationChannel.SMS || requestedChannel == NotificationChannel.BOTH;
        boolean wantWhatsapp = requestedChannel == NotificationChannel.WHATSAPP || requestedChannel == NotificationChannel.BOTH;

        boolean runSms = wantSms && Boolean.TRUE.equals(smsEnabled);
        boolean runWhatsapp = wantWhatsapp && Boolean.TRUE.equals(whatsappEnabled);

        CompletableFuture<ChannelResult> smsFuture = runSms
                ? CompletableFuture.supplyAsync(() -> executeSms(sms), notificationExecutor)
                : CompletableFuture.completedFuture(ChannelResult.skipped(
                        wantSms ? "SMS channel is disabled (sms.enabled=false)" : "Not requested for channel " + requestedChannel));

        CompletableFuture<ChannelResult> waFuture = runWhatsapp
                ? CompletableFuture.supplyAsync(() -> executeWhatsApp(sms), notificationExecutor)
                : CompletableFuture.completedFuture(ChannelResult.skipped(
                        wantWhatsapp ? "WhatsApp channel is disabled (whatsapp.enabled=false)" : "Not requested for channel " + requestedChannel));

        return smsFuture.thenCombine(waFuture, (smsResult, waResult) -> {
            NotificationStatus overallStatus = computeOverallStatus(smsResult, waResult);
            return NotificationResponse.builder()
                    .requestId(requestId)
                    .mobileNumber(sms.getMobileNumber())
                    .requestedChannel(requestedChannel)
                    .overallStatus(overallStatus)
                    .smsResult(smsResult)
                    .whatsappResult(waResult)
                    .message("Notification processed with status: " + overallStatus)
                    .timestamp(System.currentTimeMillis())
                    .build();
        });
    }

    /**
     * Dispatches multiple notifications concurrently using non-blocking CompletableFutures
     * and waits for every item to finish so no message is skipped or starved.
     */
    public BatchNotificationResponse dispatchBatch(List<Sms> notifications) {
        long start = System.currentTimeMillis();
        if (notifications == null || notifications.isEmpty()) {
            return BatchNotificationResponse.builder()
                    .totalRequested(0)
                    .results(Collections.emptyList())
                    .processingTimeMs(0L)
                    .build();
        }

        String parentRequestId = RequestContext.getId() != null ? RequestContext.getId() : UUID.randomUUID().toString();
        List<CompletableFuture<NotificationResponse>> futures = new ArrayList<>(notifications.size());

        for (int i = 0; i < notifications.size(); i++) {
            final Sms item = notifications.get(i);
            final String itemId = parentRequestId + "-" + i;
            futures.add(dispatchAsync(item, itemId));
        }

        List<NotificationResponse> results = futures.stream()
                .map(CompletableFuture::join)
                .collect(Collectors.toList());

        int sent = 0;
        int partial = 0;
        int failed = 0;
        int expired = 0;
        int skipped = 0;

        for (NotificationResponse res : results) {
            if (res.getOverallStatus() == NotificationStatus.SENT) {
                sent++;
            } else if (res.getOverallStatus() == NotificationStatus.PARTIAL_SUCCESS) {
                partial++;
            } else if (res.getOverallStatus() == NotificationStatus.FAILED) {
                failed++;
            } else if (res.getOverallStatus() == NotificationStatus.EXPIRED) {
                expired++;
            } else {
                skipped++;
            }
        }

        return BatchNotificationResponse.builder()
                .totalRequested(notifications.size())
                .sentCount(sent)
                .partialSuccessCount(partial)
                .failedCount(failed)
                .expiredCount(expired)
                .skippedCount(skipped)
                .processingTimeMs(System.currentTimeMillis() - start)
                .results(results)
                .build();
    }

    private NotificationChannel resolveChannel(Sms sms) {
        if (sms.getChannel() != null) {
            return sms.getChannel();
        }
        if (templateProperties != null && templateProperties.getChannel() != null) {
            String key = templateService != null
                    ? templateService.resolveTemplateKey(sms)
                    : (sms.getTemplateKey() != null ? sms.getTemplateKey().trim()
                    : (sms.getUsers() != null && sms.getUsers().length > 0 ? sms.getUsers()[0] : null));
            if (key != null && templateProperties.getChannel().containsKey(key)) {
                return templateProperties.getChannel().get(key);
            }
            if (sms.getTemplateId() != null && templateProperties.getChannel().containsKey(sms.getTemplateId().trim())) {
                return templateProperties.getChannel().get(sms.getTemplateId().trim());
            }
        }
        return NotificationChannel.BOTH;
    }

    private ChannelResult executeSms(Sms sms) {
        try {
            smsService.sendSMS(sms);
            return ChannelResult.sent("SMS dispatched");
        } catch (Exception e) {
            log.error("Failed to send SMS to {}: {}", LogMask.mask(sms.getMobileNumber()), LogMask.maskNumbers(e.toString()));
            return ChannelResult.failed(e.getMessage());
        }
    }

    private ChannelResult executeWhatsApp(Sms sms) {
        try {
            whatsAppService.sendWhatsApp(sms);
            return ChannelResult.sent("WhatsApp dispatched");
        } catch (Exception e) {
            log.error("Failed to send WhatsApp to {}: {}", LogMask.mask(sms.getMobileNumber()), LogMask.maskNumbers(e.toString()));
            return ChannelResult.failed(e.getMessage());
        }
    }

    private NotificationStatus computeOverallStatus(ChannelResult smsResult, ChannelResult waResult) {
        boolean smsAttempted = smsResult.isAttempted();
        boolean waAttempted = waResult.isAttempted();

        if (!smsAttempted && !waAttempted) {
            return NotificationStatus.SKIPPED;
        }
        boolean smsOk = !smsAttempted || smsResult.isSuccess();
        boolean waOk = !waAttempted || waResult.isSuccess();

        if (smsOk && waOk) {
            return NotificationStatus.SENT;
        }
        if ((smsAttempted && smsResult.isSuccess()) || (waAttempted && waResult.isSuccess())) {
            return NotificationStatus.PARTIAL_SUCCESS;
        }
        return NotificationStatus.FAILED;
    }
}
