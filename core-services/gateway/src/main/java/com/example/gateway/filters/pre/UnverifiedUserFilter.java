package com.example.gateway.filters.pre;

import com.example.gateway.utils.CommonUtils;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.model.CustomException;
import org.reactivestreams.Publisher;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.cloud.gateway.filter.factory.rewrite.ModifyRequestBodyGatewayFilterFactory;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpRequestDecorator;
import org.springframework.stereotype.Component;
import org.springframework.util.ObjectUtils;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

import static com.example.gateway.constants.GatewayConstants.*;

/**
 * Services trust the user details in a request. This filter finds user details that were written by
 * the caller and not confirmed by a token. It runs after the token check and before the role check.
 *
 * egov.unverified-user.mode:
 *   log   - record it and forward the request unchanged
 *   block - put the token's user in its place, or remove it when there is no token
 *   off   - do nothing
 */
@Slf4j
@Component
public class UnverifiedUserFilter implements GlobalFilter, Ordered {

    enum Mode {OFF, LOG, BLOCK}

    private static final int MAX_ROLES_LOGGED = 10;

    private final ModifyRequestBodyGatewayFilterFactory modifyRequestBodyFilter;
    private final String userInfoHeader;
    private final Mode mode;

    public UnverifiedUserFilter(ModifyRequestBodyGatewayFilterFactory modifyRequestBodyFilter,
                                @Value("${egov.user-info-header}") String userInfoHeader,
                                @Value("${egov.unverified-user.mode:log}") String mode) {
        this.modifyRequestBodyFilter = modifyRequestBodyFilter;
        this.userInfoHeader = userInfoHeader;
        this.mode = Mode.valueOf(mode.trim().toUpperCase(Locale.ROOT));
        log.info("Unverified user details in requests: mode={}", this.mode);
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        if (mode == Mode.OFF) {
            return chain.filter(exchange);
        }
        ServerWebExchange checked = checkHeader(exchange);
        if (!CommonUtils.getRequestContentType(checked.getRequest()).contains(JSON_TYPE)) {
            return chain.filter(checked);
        }
        return modifyRequestBodyFilter.apply(new ModifyRequestBodyGatewayFilterFactory.Config()
                        .setRewriteFunction(Map.class, Map.class, this::checkBody))
                .filter(checked, chain);
    }

    private ServerWebExchange checkHeader(ServerWebExchange exchange) {
        if (!exchange.getRequest().getHeaders().containsKey(userInfoHeader)) {
            return exchange;
        }
        report(exchange, "header", null, tokenInHeader(exchange), false);
        if (mode != Mode.BLOCK) {
            return exchange;
        }
        // The incoming headers can be read-only, so a copy without this header is passed on
        HttpHeaders headers = new HttpHeaders();
        headers.addAll(exchange.getRequest().getHeaders());
        headers.remove(userInfoHeader);
        return exchange.mutate().request(new ServerHttpRequestDecorator(exchange.getRequest()) {
            @Override
            public HttpHeaders getHeaders() {
                return headers;
            }
        }).build();
    }

    Publisher<Map> checkBody(ServerWebExchange exchange, Map body) {
        if (body == null) {
            return Mono.empty();
        }
        Map<?, ?> requestInfo = asMap(body.get(REQUEST_INFO_FIELD_NAME_PASCAL_CASE));
        // For a JSON POST, PUT or PATCH with a token, the token check has already written the real user here
        boolean verifiedInBody = Boolean.TRUE.equals(exchange.getAttribute(AUTH_BOOLEAN_FLAG_NAME))
                && CommonUtils.isRequestBodyCompatible(exchange.getRequest());
        Object verifiedUser = verifiedInBody ? requestInfo.get(USER_INFO_FIELD_NAME) : exchange.getAttribute(USER_INFO_KEY);
        boolean tokenSent = tokenInHeader(exchange) || !ObjectUtils.isEmpty(requestInfo.get(AUTH_TOKEN_KEY));

        if (!verifiedInBody) {
            checkUser(exchange, body, REQUEST_INFO_FIELD_NAME_PASCAL_CASE, verifiedUser, tokenSent);
        }
        checkUser(exchange, body, REQUEST_INFO_FIELD_NAME_CAMEL_CASE, verifiedUser, tokenSent);
        return Mono.just(body);
    }

    private void checkUser(ServerWebExchange exchange, Map<?, ?> body, String field, Object verifiedUser, boolean tokenSent) {
        Map<String, Object> requestInfo = asMap(body.get(field));
        Object claimedUser = requestInfo.get(USER_INFO_FIELD_NAME);
        if (claimedUser == null) {
            return;
        }
        // Without a user the role check cannot pass, so such a request is refused once blocking is on
        boolean refused = verifiedUser == null && Boolean.TRUE.equals(exchange.getAttribute(RBAC_BOOLEAN_FLAG_NAME));
        report(exchange, field, claimedUser, tokenSent, refused);
        if (mode != Mode.BLOCK) {
            return;
        }
        if (refused) {
            throw new CustomException(HttpStatus.UNAUTHORIZED.toString(), "You are not authorized to access this resource");
        }
        if (verifiedUser == null) {
            requestInfo.remove(USER_INFO_FIELD_NAME);
        } else {
            requestInfo.put(USER_INFO_FIELD_NAME, verifiedUser);
        }
    }

    /** Names, phone numbers and tokens are left out of the log on purpose. */
    private void report(ServerWebExchange exchange, String source, Object claimedUser, boolean tokenSent, boolean refused) {
        ServerHttpRequest request = exchange.getRequest();
        log.warn("SECURITY_AUDIT event=UNVERIFIED_USER mode={} method={} path={} source={} tokenSent={} roles={} whenBlocked={}",
                mode, request.getMethod(), request.getPath().value(), source, tokenSent, roleCodes(claimedUser),
                refused ? "refused" : "forwarded");
    }

    private static String roleCodes(Object user) {
        if (!(asMap(user).get("roles") instanceof List<?> roles)) {
            return "[]";
        }
        return roles.stream().limit(MAX_ROLES_LOGGED)
                .map(role -> String.valueOf(asMap(role).get("code")).replaceAll("[^A-Za-z0-9_.-]", "_"))
                .map(code -> code.substring(0, Math.min(code.length(), 50)))
                .collect(Collectors.joining(",", "[", "]"));
    }

    private static boolean tokenInHeader(ServerWebExchange exchange) {
        return !ObjectUtils.isEmpty(exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> asMap(Object value) {
        return value instanceof Map ? (Map<String, Object>) value : Map.of();
    }

    @Override
    public int getOrder() {
        return 5;
    }
}
