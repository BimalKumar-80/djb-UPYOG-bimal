package com.example.gateway.filters.pre;

import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.factory.rewrite.ModifyRequestBodyGatewayFilterFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.server.reactive.ServerHttpRequestDecorator;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static com.example.gateway.constants.GatewayConstants.*;
import static org.junit.jupiter.api.Assertions.*;

class UnverifiedUserFilterTest {

    private static final Map<String, Object> FORGED = Map.of("userName", "forged", "roles", List.of(Map.of("code", "SUPERUSER")));
    private static final Map<String, Object> REAL = Map.of("userName", "real");

    private static UnverifiedUserFilter filter(String mode) {
        return new UnverifiedUserFilter(new ModifyRequestBodyGatewayFilterFactory(), "x-user-info", mode);
    }

    private static ServerWebExchange exchange(HttpMethod method, boolean tokenChecked, boolean roleCheck) {
        ServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.method(method, "/svc/any")
                .header("Content-Type", "application/json"));
        exchange.getAttributes().put(AUTH_BOOLEAN_FLAG_NAME, tokenChecked);
        exchange.getAttributes().put(RBAC_BOOLEAN_FLAG_NAME, roleCheck);
        return exchange;
    }

    private static Map<String, Object> body(String field, Object user) {
        Map<String, Object> requestInfo = new HashMap<>();
        requestInfo.put("userInfo", user);
        return new HashMap<>(Map.of(field, requestInfo, "tenantId", "dl.djb"));
    }

    private static Object userAfter(UnverifiedUserFilter filter, ServerWebExchange exchange, Map<String, Object> body, String field) {
        Map<?, ?> result = Mono.from(filter.checkBody(exchange, body)).block();
        return ((Map<?, ?>) result.get(field)).get("userInfo");
    }

    @Test
    void openAddressLosesTheClaimedUserOnlyWhenBlocking() {
        for (String field : List.of("RequestInfo", "requestInfo")) {
            assertEquals(FORGED, userAfter(filter("log"), exchange(HttpMethod.POST, false, false), body(field, FORGED), field));
            assertNull(userAfter(filter("block"), exchange(HttpMethod.POST, false, false), body(field, FORGED), field));
        }
    }

    @Test
    void addressWithRoleCheckIsRefusedOnlyWhenBlocking() {
        assertEquals(FORGED, userAfter(filter("log"), exchange(HttpMethod.POST, false, true), body("RequestInfo", FORGED), "RequestInfo"));
        assertThrows(CustomException.class,
                () -> filter("block").checkBody(exchange(HttpMethod.POST, false, true), body("RequestInfo", FORGED)));
    }

    @Test
    void userConfirmedByTokenIsKept() {
        Map<String, Object> body = body("RequestInfo", REAL);
        body.put("requestInfo", new HashMap<>(Map.of("userInfo", FORGED)));
        ServerWebExchange exchange = exchange(HttpMethod.POST, true, true);
        assertEquals(REAL, userAfter(filter("block"), exchange, body, "RequestInfo"));
        assertEquals(REAL, userAfter(filter("block"), exchange, body, "requestInfo"));
    }

    @Test
    void deleteWithBodyGetsTheUserFromTheToken() {
        ServerWebExchange exchange = exchange(HttpMethod.DELETE, true, true);
        exchange.getAttributes().put(USER_INFO_KEY, REAL);
        assertEquals(REAL, userAfter(filter("block"), exchange, body("RequestInfo", FORGED), "RequestInfo"));
    }

    @Test
    void bodyWithoutUserOrWithOddShapesIsLeftAlone() {
        UnverifiedUserFilter filter = filter("block");
        ServerWebExchange exchange = exchange(HttpMethod.POST, false, true);
        for (Map<String, Object> body : List.of(new HashMap<String, Object>(), new HashMap<String, Object>(Map.of("RequestInfo", "text")),
                body("RequestInfo", null)))
            assertEquals(new HashMap<>(body), Mono.from(filter.checkBody(exchange, body)).block());
        assertNull(Mono.from(filter.checkBody(exchange, null)).block());
    }

    @Test
    void callerHeaderIsRemovedOnlyWhenBlocking() {
        for (String mode : List.of("log", "block")) {
            AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();
            ServerWebExchange incoming = MockServerWebExchange.from(MockServerHttpRequest.get("/svc/any").header("x-user-info", "{}"));
            HttpHeaders readOnly = HttpHeaders.readOnlyHttpHeaders(incoming.getRequest().getHeaders());
            filter(mode).filter(incoming.mutate().request(new ServerHttpRequestDecorator(incoming.getRequest()) {
                        @Override
                        public HttpHeaders getHeaders() {
                            return readOnly;
                        }
                    }).build(),
                    exchange -> { forwarded.set(exchange); return Mono.empty(); }).block();
            assertEquals(mode.equals("log"), forwarded.get().getRequest().getHeaders().containsKey("x-user-info"));
        }
    }

    @Test
    void unknownModeStopsStartup() {
        assertThrows(IllegalArgumentException.class, () -> filter("blok"));
    }
}
