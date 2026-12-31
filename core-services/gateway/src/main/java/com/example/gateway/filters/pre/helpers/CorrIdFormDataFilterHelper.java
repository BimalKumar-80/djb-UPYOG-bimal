package com.example.gateway.filters.pre.helpers;

import com.example.gateway.config.ApplicationProperties;
import com.example.gateway.utils.CommonUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.reactivestreams.Publisher;
import org.slf4j.MDC;
import org.springframework.cloud.gateway.filter.factory.rewrite.RewriteFunction;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.*;

import static com.example.gateway.constants.GatewayConstants.*;

@Slf4j
@Component
public class CorrIdFormDataFilterHelper implements RewriteFunction<MultiValueMap, MultiValueMap> {

    /** These callers do not send a tenant: the login form, and Keycloak when it ends a session. */
    private static final Set<String> WITHOUT_TENANT = Set.of("/user/oauth/token", "/user/_keycloak-backchannel-logout");

    private ApplicationProperties applicationProperties;

    private MultiStateInstanceUtil centralInstanceUtil;

    private ObjectMapper objectMapper;

    private CommonUtils commonUtils;

    public CorrIdFormDataFilterHelper(ApplicationProperties applicationProperties, MultiStateInstanceUtil centralInstanceUtil,
                                      ObjectMapper objectMapper, CommonUtils commonUtils) {
        this.applicationProperties = applicationProperties;
        this.centralInstanceUtil = centralInstanceUtil;
        this.objectMapper = objectMapper;
        this.commonUtils = commonUtils;
    }

    @Override
    public Publisher<MultiValueMap> apply(ServerWebExchange exchange, MultiValueMap body) {

        Map<?, ?> form = body == null ? null : body.toSingleValueMap();
        // The role check gets no form, only this
        exchange.getAttributes().put(FORM_TENANTS, commonUtils.getTenantIdsFromRequest(exchange.getRequest(), form));

        String requestURI = exchange.getRequest().getPath().value();
        String requestPath = exchange.getRequest().getPath().toString();
        Boolean isOpenRequest = applicationProperties.getOpenEndpointsWhitelist().contains(requestPath);
        Boolean isMixModeRequest = applicationProperties.getMixedModeEndpointsWhitelist().contains(requestPath);

        if (centralInstanceUtil.getIsEnvironmentCentralInstance() && (isOpenRequest || isMixModeRequest)
                && !WITHOUT_TENANT.contains(requestURI)) {
            // For addresses with a login, the role check sets the tenant again
            commonUtils.setTenantWithoutLogin(exchange, form, isOpenRequest);
        }

        String correlationId = UUID.randomUUID().toString();
        MDC.put(CORRELATION_ID_KEY, correlationId);
        exchange.getAttributes().put(CORRELATION_ID_KEY, correlationId);
        log.debug(RECEIVED_REQUEST_MESSAGE, requestURI);

        // A form without any field arrives as null and cannot be passed on as such
        return Mono.just(body == null ? new LinkedMultiValueMap<>() : body);
    }

}
