package org.egov.web.notification.sms.models;

/**
 * Overall delivery status for a notification dispatch.
 */
public enum NotificationStatus {
    SENT,
    PARTIAL_SUCCESS,
    FAILED,
    EXPIRED,
    SKIPPED
}
