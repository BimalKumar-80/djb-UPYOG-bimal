package org.egov.web.notification.sms.utils;

import java.util.regex.Pattern;

/** Hides mobile numbers in the log, except the last 4 digits. */
public final class LogMask {

    private static final int VISIBLE = 4;
    private static final Pattern MOBILE_NUMBER = Pattern.compile("(?<!\\d)(?:0|91)?[6-9]\\d{5}(\\d{4})(?!\\d)");

    private LogMask() {
    }

    public static String mask(String mobileNumber) {
        if (mobileNumber == null || mobileNumber.length() <= VISIBLE) {
            return "****";
        }
        return "****" + mobileNumber.substring(mobileNumber.length() - VISIBLE);
    }

    /** For a text of the SMS or WhatsApp provider that can repeat the mobile number. */
    public static String maskNumbers(String text) {
        return text == null ? null : MOBILE_NUMBER.matcher(text).replaceAll("****$1");
    }
}
