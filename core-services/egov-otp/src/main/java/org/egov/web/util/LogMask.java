package org.egov.web.util;

/** Hides a mobile number or email address in the log, except the last 4 characters. */
public final class LogMask {

    private static final int VISIBLE = 4;

    private LogMask() {
    }

    public static String mask(String identity) {
        if (identity == null || identity.length() <= VISIBLE) {
            return "****";
        }
        return "****" + identity.substring(identity.length() - VISIBLE);
    }
}
