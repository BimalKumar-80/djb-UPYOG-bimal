package com.example.gateway.filters.pre;

import com.example.gateway.config.ApplicationProperties;
import com.example.gateway.filters.pre.helpers.AuthPreCheckFilterHelper;
import com.example.gateway.utils.CommonUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.example.gateway.constants.GatewayConstants.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class UploadAndAnonymousTest {

    private static AuthPreCheckFilterHelper helper() {
        ApplicationProperties properties = mock(ApplicationProperties.class);
        when(properties.getOpenEndpointsWhitelist()).thenReturn(List.of("/open"));
        when(properties.getMixedModeEndpointsWhitelist()).thenReturn(List.of("/mixed"));
        return new AuthPreCheckFilterHelper(properties, new ObjectMapper(), "dl");
    }

    private static String token(String... headers) {
        MockServerHttpRequest.BaseBuilder<?> request = MockServerHttpRequest.get("/svc");
        for (int i = 0; i < headers.length; i += 2) {
            request.header(headers[i], headers[i + 1]);
        }
        return CommonUtils.getTokenFromHeader(request.build());
    }

    @Test
    void readsTheTokenFromEitherHeader() {
        assertEquals("a", token("Authorization", "Bearer a", "auth-token", "b"));
        assertEquals("a", token("Authorization", "bearer  a"));
        assertEquals("b", token("auth-token", "b"));
        assertEquals("b", token("Authorization", "Bearer null", "auth-token", "b"));
        assertNull(token("auth-token", "undefined"));
        assertNull(token());
    }

    @Test
    void mixedAddressWithoutLoginGetsOnlyTheAnonymousRole() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get("/mixed"));
        helper().processWithoutBody(exchange, next -> Mono.empty()).block();

        User user = exchange.getAttribute(USER_INFO_KEY);
        assertEquals("dl", user.getTenantId());
        assertEquals(1, user.getRoles().size());
        assertEquals("ANONYMOUS", user.getRoles().get(0).getCode());
        assertEquals(false, exchange.getAttribute(AUTH_BOOLEAN_FLAG_NAME));
    }

    @Test
    void uploadWithoutLoginIsRefusedAndWithOneGoesToTheTokenCheck() {
        MockServerWebExchange without = MockServerWebExchange.from(MockServerHttpRequest.post("/svc")
                .header("Content-Type", "multipart/form-data; boundary=x"));
        assertThrows(CustomException.class, () -> helper().processWithoutBody(without, next -> Mono.empty()));

        MockServerWebExchange with = MockServerWebExchange.from(MockServerHttpRequest.post("/svc")
                .header("Content-Type", "multipart/form-data; boundary=x").header("auth-token", "t"));
        helper().processWithoutBody(with, next -> Mono.empty()).block();
        assertEquals(true, with.getAttribute(AUTH_BOOLEAN_FLAG_NAME));
        assertNull(with.getAttribute(USER_INFO_KEY));
    }

    @Test
    void jsonWithoutRequestInfoNeedsALoginInTheHeader() {
        MockServerWebExchange with = MockServerWebExchange.from(MockServerHttpRequest.post("/svc")
                .header("Content-Type", "application/json").header("Authorization", "Bearer t"));
        Map<?, ?> body = Mono.from(helper().apply(with, new HashMap<>(Map.of("module", "WS")))).block();
        assertEquals(true, with.getAttribute(AUTH_BOOLEAN_FLAG_NAME));
        assertNotNull(body.get("RequestInfo"));

        MockServerWebExchange without = MockServerWebExchange.from(MockServerHttpRequest.post("/svc")
                .header("Content-Type", "application/json"));
        CustomException refused = assertThrows(CustomException.class, () -> helper().apply(without, new HashMap<>()));
        assertEquals("401 UNAUTHORIZED", refused.getCode());
    }

    @Test
    void jsonWithoutLoginOnMixedAddressIsAnonymous() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.post("/mixed")
                .header("Content-Type", "application/json"));
        Mono.from(helper().apply(exchange, Map.of("RequestInfo", Map.of()))).block();
        assertNotNull(exchange.getAttribute(USER_INFO_KEY));
    }
}
