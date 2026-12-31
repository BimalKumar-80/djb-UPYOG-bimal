package com.example.gateway.filters.pre.helpers;

import com.example.gateway.constants.GatewayConstants;
import com.example.gateway.utils.BlockingCalls;
import com.example.gateway.utils.CommonUtils;
import com.example.gateway.utils.ServiceUnavailableException;
import com.example.gateway.utils.UserUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.reactivestreams.Publisher;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.factory.rewrite.RewriteFunction;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import java.util.Map;
import static com.example.gateway.constants.GatewayConstants.REQUEST_INFO_FIELD_NAME_PASCAL_CASE;

@Slf4j
@Component
public class AuthCheckFilterHelper implements RewriteFunction<Map, Map> {

    private ObjectMapper objectMapper;

    private UserUtils userUtils;

    private final BlockingCalls blockingCalls;

    public AuthCheckFilterHelper(ObjectMapper objectMapper, UserUtils userUtils, BlockingCalls blockingCalls) {
        this.objectMapper = objectMapper;
        this.userUtils = userUtils;
        this.blockingCalls = blockingCalls;
    }

    @Override
    public Publisher<Map> apply(ServerWebExchange serverWebExchange, Map body) {
        return blockingCalls.run(serverWebExchange, () -> addUser(serverWebExchange, body));
    }

    private Map addUser(ServerWebExchange serverWebExchange, Map body) {
        try {
            if (CommonUtils.isRequestBodyCompatible(serverWebExchange.getRequest()) && body == null) {
                throw new CustomException("INVALID_REQUEST", "Request body is missing");
            }
            RequestInfo requestInfo = objectMapper.convertValue(body.get(REQUEST_INFO_FIELD_NAME_PASCAL_CASE), RequestInfo.class);
            requestInfo.setUserInfo(userUtils.getUser(requestInfo.getAuthToken()));
            body.put(REQUEST_INFO_FIELD_NAME_PASCAL_CASE, requestInfo);
            return body;
        } catch (ServiceUnavailableException e) {
            throw e;
        } catch (CustomException cex) {
            log.error("Authentication/validation error in AuthCheckFilterHelper: {}", cex.getMessage());
            throw cex;
        } catch (Exception ex) {
            log.error("An error occured while transforming the request body in class RequestBodyRewrite.", ex);

            // Throw a sanitized custom exception without leaking internal class/field details
            throw new CustomException("AUTHENTICATION_ERROR", "Authentication or request validation failed");
        }
    }

    public Mono<Void> authenticateHeader(ServerWebExchange exchange, GatewayFilterChain chain) {

        String authToken = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);

        if (authToken == null || authToken.isBlank()) {
            throw new CustomException("AUTHENTICATION_ERROR", "Authorization header missing");
        }

        if (authToken.startsWith("Bearer ")) {
            authToken = authToken.substring(7);
        }

        String token = authToken;
        return blockingCalls.run(exchange, () -> userUtils.getUser(token)).flatMap(user -> {
            exchange.getAttributes().put(GatewayConstants.USER_INFO_KEY, user);
            return chain.filter(exchange);
        });
    }

}
