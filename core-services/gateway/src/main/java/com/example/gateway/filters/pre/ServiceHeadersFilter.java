package com.example.gateway.filters.pre;

import com.example.gateway.utils.CommonUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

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
 */
@Component
public class ServiceHeadersFilter implements GlobalFilter, Ordered {

    static final String OUTSIDE_MARK_HEADER = "x-pass-through-gateway";

    // The tenant comes from the caller; a value that is not a plain code must not end up in a header
    private static final Pattern TENANT = Pattern.compile("[A-Za-z0-9._-]{1,100}");

    private final boolean trace;
    private final boolean outsideMark;

    public ServiceHeadersFilter(@Value("${egov.service-headers.trace:true}") boolean trace,
                                @Value("${egov.service-headers.outside-mark:false}") boolean outsideMark) {
        this.trace = trace;
        this.outsideMark = outsideMark;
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
        if (trace) {
            headers.set(CORRELATION_ID_HEADER_NAME, correlationId(exchange));
            String tenantId = exchange.getAttribute(TENANTID_MDC);
            if (tenantId != null && TENANT.matcher(tenantId).matches()) {
                headers.set(REQUEST_TENANT_ID_KEY, tenantId);
            }
        }
        return chain.filter(CommonUtils.withRequestHeaders(exchange, headers));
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
