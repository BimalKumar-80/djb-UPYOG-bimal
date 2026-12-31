package com.example.gateway.filters.pre.helpers;

import com.example.gateway.config.ApplicationProperties;
import com.example.gateway.utils.CommonUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.egov.tracer.model.CustomException;
import org.reactivestreams.Publisher;
import org.slf4j.MDC;
import org.springframework.cloud.gateway.filter.factory.rewrite.RewriteFunction;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import java.util.*;

import static com.example.gateway.constants.GatewayConstants.*;

@Slf4j
@Component
public class CorrelationIdFilterHelper implements RewriteFunction<Map, Map> {

    private ApplicationProperties applicationProperties;

    private MultiStateInstanceUtil centralInstanceUtil;

    private ObjectMapper objectMapper;

    private CommonUtils commonUtils;

    public CorrelationIdFilterHelper(ApplicationProperties applicationProperties, MultiStateInstanceUtil centralInstanceUtil,
                                     ObjectMapper objectMapper, CommonUtils commonUtils) {
        this.applicationProperties = applicationProperties;
        this.centralInstanceUtil = centralInstanceUtil;
        this.objectMapper = objectMapper;
        this.commonUtils = commonUtils;
    }


    @Override
    public Publisher<Map> apply(ServerWebExchange exchange, Map body) {
        String requestURI = exchange.getRequest().getPath().value();
        String requestPath = exchange.getRequest().getPath().toString();
        Boolean isOpenRequest = applicationProperties.getOpenEndpointsWhitelist().contains(requestPath);
        Boolean isMixModeRequest = applicationProperties.getMixedModeEndpointsWhitelist().contains(requestPath);

        if (centralInstanceUtil.getIsEnvironmentCentralInstance() && (isOpenRequest || isMixModeRequest)
                && !requestURI.equalsIgnoreCase("/user/oauth/token")) {
            // For addresses with a login, the role check sets the tenant again
            commonUtils.setTenantWithoutLogin(exchange, body, isOpenRequest);
        }

        String correlationId = UUID.randomUUID().toString();
        MDC.put(CORRELATION_ID_KEY, correlationId);
        exchange.getAttributes().put(CORRELATION_ID_KEY, correlationId);
        log.debug(RECEIVED_REQUEST_MESSAGE, requestURI);

        if (body == null) {
            throw new CustomException("INVALID_REQUEST","Request body is missing");
        }
        return Mono.just(body);
    }
}
