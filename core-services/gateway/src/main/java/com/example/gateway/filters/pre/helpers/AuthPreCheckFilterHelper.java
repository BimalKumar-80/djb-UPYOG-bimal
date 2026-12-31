package com.example.gateway.filters.pre.helpers;

import com.example.gateway.config.ApplicationProperties;
import com.example.gateway.utils.CommonUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.reactivestreams.Publisher;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.factory.rewrite.RewriteFunction;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.ObjectUtils;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.Objects;

import static com.example.gateway.constants.GatewayConstants.*;

@Slf4j
@Component
public class AuthPreCheckFilterHelper implements RewriteFunction<Map, Map> {

    public static final String AUTH_TOKEN_RETRIEVE_FAILURE_MESSAGE = "Retrieving of auth token failed";
    public static final String ROUTING_TO_ANONYMOUS_ENDPOINT_MESSAGE = "Routing to anonymous endpoint: {}";
    public static final String ROUTING_TO_PROTECTED_ENDPOINT_RESTRICTED_MESSAGE =
            "Routing to protected endpoint {} restricted - No auth token";
    public static final String UNAUTHORIZED_USER_MESSAGE = "You are not authorized to access this resource";
    public static final String PROCEED_ROUTING_MESSAGE = "Routing to an endpoint: {} - auth provided";
    private List<String> openEndpointsWhitelist;
    private List<String> mixedModeEndpointsWhitelist;
    private ObjectMapper objectMapper;

    private final String stateTenant;

    public AuthPreCheckFilterHelper(ApplicationProperties applicationProperties,
                                    ObjectMapper objectMapper, @Value("${egov.statelevel.tenant}") String stateTenant) {

        this.openEndpointsWhitelist = applicationProperties.getOpenEndpointsWhitelist();
        this.mixedModeEndpointsWhitelist = applicationProperties.getMixedModeEndpointsWhitelist();
        this.objectMapper = objectMapper;
        this.stateTenant = stateTenant;
    }


    @Override
    public Publisher<Map> apply(ServerWebExchange exchange, Map body) {

        String authToken = CommonUtils.getTokenFromHeader(exchange.getRequest());
        String endPointPath = exchange.getRequest().getPath().value();
        log.info("my end point: {}", endPointPath);
        log.info("Open endpoint list: {}", openEndpointsWhitelist.toString());
        if (openEndpointsWhitelist.contains(endPointPath)) {
            exchange.getAttributes().put(AUTH_BOOLEAN_FLAG_NAME, Boolean.FALSE);
            log.info(OPEN_ENDPOINT_MESSAGE, endPointPath);
            return Objects.isNull(body) ? Mono.empty() : Mono.just(body);
        }

        try {
            if (CommonUtils.hasJsonBody(exchange.getRequest())) {
                if (body == null) {
                    throw new CustomException("INVALID_REQUEST","Request body is missing.");
                }
                RequestInfo requestInfo = objectMapper.convertValue(body.get(REQUEST_INFO_FIELD_NAME_PASCAL_CASE), RequestInfo.class);
                if (requestInfo == null) {
                    // Some screens send none; the next steps write the user and the request number into it
                    requestInfo = new RequestInfo();
                    body.put(REQUEST_INFO_FIELD_NAME_PASCAL_CASE, requestInfo);
                }
                if (!ObjectUtils.isEmpty(requestInfo.getAuthToken())) {
                    authToken = requestInfo.getAuthToken();
                } 
            }
            
        } catch (CustomException cex) {
            log.error("AuthPreCheckFilterHelper error: {}", cex.getMessage());
            throw cex;
        } catch (Exception e) {
            log.error(AUTH_TOKEN_RETRIEVE_FAILURE_MESSAGE, e);
            throw new CustomException("INVALID_REQUEST", "Invalid request payload");
        }

        if (ObjectUtils.isEmpty(authToken)) {
            if (mixedModeEndpointsWhitelist.contains(endPointPath)) {
                log.info(ROUTING_TO_ANONYMOUS_ENDPOINT_MESSAGE, endPointPath);
                continueWithoutLogin(exchange);
            } else {
                log.info(ROUTING_TO_PROTECTED_ENDPOINT_RESTRICTED_MESSAGE, endPointPath);
                CustomException customException = new CustomException(UNAUTHORIZED_USER_MESSAGE, UNAUTHORIZED_USER_MESSAGE);
                customException.setCode(HttpStatus.UNAUTHORIZED.toString());
                throw customException;
            }
        } else {
            log.info(PROCEED_ROUTING_MESSAGE, endPointPath);
            exchange.getAttributes().put(AUTH_BOOLEAN_FLAG_NAME, Boolean.TRUE);

        }

        return Mono.just(body);
    }



    /** The role check decides with the role ANONYMOUS what a caller without a login may do. */
    private void continueWithoutLogin(ServerWebExchange exchange) {
        exchange.getAttributes().put(AUTH_BOOLEAN_FLAG_NAME, Boolean.FALSE);
        exchange.getAttributes().put(USER_INFO_KEY, User.builder().userName(ANONYMOUS).name(ANONYMOUS).type("SYSTEM")
                .tenantId(stateTenant)
                .roles(List.of(Role.builder().name(ANONYMOUS).code(ANONYMOUS).tenantId(stateTenant).build())).build());
    }

    public Mono<Void> processWithoutBody(ServerWebExchange exchange, GatewayFilterChain chain) {

        String authToken = CommonUtils.getTokenFromHeader(exchange.getRequest());

        String endPointPath = exchange.getRequest().getPath().value();

        if (ObjectUtils.isEmpty(authToken)) {

            if (mixedModeEndpointsWhitelist.contains(endPointPath)) {

                continueWithoutLogin(exchange);

            } else {

                CustomException ex =
                        new CustomException(UNAUTHORIZED_USER_MESSAGE,
                                UNAUTHORIZED_USER_MESSAGE);

                ex.setCode(HttpStatus.UNAUTHORIZED.toString());

                throw ex;
            }

        } else {

            exchange.getAttributes().put(AUTH_BOOLEAN_FLAG_NAME, Boolean.TRUE);
        }

        return chain.filter(exchange);
    }
}
