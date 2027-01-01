package com.example.gateway.filters.pre;

import com.example.gateway.utils.CommonUtils;
import org.egov.common.contract.request.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

import static com.example.gateway.constants.GatewayConstants.*;

/**
 * Sets the headers the services read about a request. It runs last of our own steps, for every kind of
 * request, because uploads and requests without a body skip the steps that rewrite the body.
 *
 * egov.service-headers.trace        - request number and tenant, which the services write to their logs
 * egov.service-headers.outside-mark - tells the services that the request came from outside. Without it
 *                                     they take every request for a call from another service
 * egov.service-headers.user-paths   - upload addresses whose service saves who uploaded the file. An upload
 *                                     has no RequestInfo, so the id of the user with the login is sent in a header
 */
@Component
public class ServiceHeadersFilter implements GlobalFilter, Ordered {

    static final String OUTSIDE_MARK_HEADER = "x-pass-through-gateway";

    // The tenant comes from the caller; a value that is not a plain code must not end up in a header
    private static final Pattern PLAIN_CODE = Pattern.compile("[A-Za-z0-9._-]{1,100}");

    private final boolean trace;
    private final boolean outsideMark;
    private final List<String> userPaths;
    private final String userInfoHeader;

    public ServiceHeadersFilter(@Value("${egov.service-headers.trace:true}") boolean trace,
                                @Value("${egov.service-headers.outside-mark:false}") boolean outsideMark,
                                @Value("${egov.service-headers.user-paths:}") List<String> userPaths,
                                @Value("${egov.user-info-header}") String userInfoHeader) {
        this.trace = trace;
        this.outsideMark = outsideMark;
        this.userPaths = userPaths;
        this.userInfoHeader = userInfoHeader;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        HttpHeaders headers = new HttpHeaders();
        headers.addAll(exchange.getRequest().getHeaders());

        // Only the gateway may say this, so a value written by the caller is always dropped
        headers.remove(OUTSIDE_MARK_HEADER);
        if (outsideMark) {
            headers.set(OUTSIDE_MARK_HEADER, "true");
        }
        if (userPaths.contains(exchange.getRequest().getPath().value())) {
            setUser(exchange, headers);
        }
        if (trace) {
            headers.set(CORRELATION_ID_HEADER_NAME, correlationId(exchange));
            String tenantId = exchange.getAttribute(TENANTID_MDC);
            if (tenantId != null && PLAIN_CODE.matcher(tenantId).matches()) {
                headers.set(REQUEST_TENANT_ID_KEY, tenantId);
            }
        }
        return chain.filter(CommonUtils.withRequestHeaders(exchange, headers));
    }

    /** Only the id, because names can have letters that are not allowed in a header. A value written by the caller is dropped. */
    private void setUser(ServerWebExchange exchange, HttpHeaders headers) {
        headers.remove(userInfoHeader);
        User user = exchange.getAttribute(USER_INFO_KEY);
        if (user != null && user.getUuid() != null && PLAIN_CODE.matcher(user.getUuid()).matches()) {
            headers.set(userInfoHeader, "{\"uuid\":\"" + user.getUuid() + "\"}");
        }
    }

    /** Kept on the exchange as well, so the caller gets the same number in the response. */
    private static String correlationId(ServerWebExchange exchange) {
        return (String) exchange.getAttributes()
                .computeIfAbsent(CORRELATION_ID_KEY, key -> UUID.randomUUID().toString());
    }

    @Override
    public int getOrder() {
        return 8;
    }
}
