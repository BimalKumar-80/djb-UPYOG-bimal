package org.egov.common.util;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.domain.model.User;
import org.egov.egf.master.web.contract.RequestInfoWrapper;


public class ApplicationThreadLocals {

    private static final ThreadLocal<String> tenantId = new ThreadLocal<>();
    private static final ThreadLocal<String> fallBackTenantId = new ThreadLocal<>();
    private static ThreadLocal<User> user = new ThreadLocal<>();
    private static final ThreadLocal<RequestInfo> requestInfo = new ThreadLocal<>();
    private static final ThreadLocal<RequestInfoWrapper> requestInfoWrapper = new ThreadLocal<>();

    public static ThreadLocal<String> getTenantId() {
        return tenantId;
    }

    public static void setTenantId(String tenantId) {
        // The holder itself is shared by all requests, so only the value of this request is set
        ApplicationThreadLocals.tenantId.set(tenantId);
        ApplicationThreadLocals.fallBackTenantId.set(tenantId);
    }

    public static ThreadLocal<User> getUser() {
        return user;
    }

    public static void setUser(ThreadLocal<User> user) {
        ApplicationThreadLocals.user = user;
    }

    public static ThreadLocal<RequestInfo> getRequestInfo() {
        return requestInfo;
    }

    public static void setRequestInfo(final RequestInfo requestInfo) {
        ApplicationThreadLocals.requestInfo.set(requestInfo);
        RequestInfoWrapper requestInfoWrapper = new RequestInfoWrapper();
        requestInfoWrapper.setRequestInfo(requestInfo);
        ApplicationThreadLocals.requestInfoWrapper.set(requestInfoWrapper);
    }

    public static void clearValues() {
        tenantId.remove();
        fallBackTenantId.remove();
        requestInfo.remove();
        requestInfoWrapper.remove();
        user.remove();

    }

}
