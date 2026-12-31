package org.egov.access.util;

import org.egov.tracer.model.CustomException;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Checks values sent by the caller before they are placed inside an MDMS filter, so that a value
 * can never change the meaning of the filter around it.
 */
public final class MdmsFilterUtil {

    private static final int MAX_ROLE_CODES = 500;
    private static final String SUPERUSER = "SUPERUSER";
    private static final Pattern ROLE_CODE = Pattern.compile("[A-Za-z0-9_. -]{1,100}");
    private static final Pattern TENANT_ID = Pattern.compile("[A-Za-z0-9_-]+(\\.[A-Za-z0-9_-]+)*");
    private static final Pattern MASTER_NAME = Pattern.compile("[A-Za-z0-9_-]{1,100}");

    private MdmsFilterUtil() {
    }

    /** Returns the codes as a quoted, comma separated list without repeats; empty when there are none. */
    public static String toQuotedList(Collection<String> roleCodes) {
        if (roleCodes == null)
            throw new CustomException("INVALID_ROLE_CODE", "Role codes are required");
        // a user can hold the same role in several tenants, so repeats do not count towards the limit
        Set<String> codes = new LinkedHashSet<>(roleCodes);
        // a superuser may hold any number of roles; the characters of each code are still checked below
        if (codes.size() > MAX_ROLE_CODES && !codes.contains(SUPERUSER))
            throw new CustomException("TOO_MANY_ROLE_CODES", "At most " + MAX_ROLE_CODES + " role codes are allowed");
        for (String code : codes)
            check(ROLE_CODE, code, "INVALID_ROLE_CODE", "Role code contains characters that are not allowed");

        return codes.stream().map(code -> "'" + code + "'").collect(Collectors.joining(","));
    }

    public static void validateTenantId(String tenantId) {
        check(TENANT_ID, tenantId, "INVALID_TENANT_ID", "Tenant id is missing or not valid");
    }

    public static void validateMasterName(String masterName) {
        check(MASTER_NAME, masterName, "INVALID_ACTION_MASTER", "Action master name is not valid");
    }

    private static void check(Pattern allowed, String value, String code, String message) {
        if (value == null || !allowed.matcher(value).matches())
            throw new CustomException(code, message);
    }
}
