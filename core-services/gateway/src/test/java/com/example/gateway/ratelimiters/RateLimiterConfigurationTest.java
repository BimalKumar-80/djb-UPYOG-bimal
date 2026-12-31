package com.example.gateway.ratelimiters;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;

import java.net.InetSocketAddress;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RateLimiterConfigurationTest {

    private static final String PROXY = "10.0.0.5";

    private static String key(int trustedProxies, String forwardedFor) {
        MockServerHttpRequest.BaseBuilder<?> request = MockServerHttpRequest.get("/any")
                .remoteAddress(new InetSocketAddress(PROXY, 40000));
        if (forwardedFor != null) {
            request.header("X-Forwarded-For", forwardedFor);
        }
        return new RateLimiterConfiguration(null, new ObjectMapper()).ipKeyResolver(trustedProxies)
                .resolve(MockServerWebExchange.from(request)).block();
    }

    @Test
    void callersBehindTheProxyAreCountedSeparately() {
        assertEquals("203.0.113.1", key(1, "203.0.113.1"));
        assertEquals("203.0.113.2", key(1, "203.0.113.2"));
        assertEquals("203.0.113.1", key(2, "203.0.113.1, 10.0.0.9"));
    }

    @Test
    void addressWrittenByTheCallerIsNotUsed() {
        assertEquals("203.0.113.1", key(1, "1.1.1.1, 203.0.113.1"));
        assertEquals("203.0.113.1", key(1, "2.2.2.2, 203.0.113.1"));
    }

    @Test
    void connectionAddressIsUsedWithoutProxyOrHeader() {
        assertEquals(PROXY, key(1, null));
        assertEquals(PROXY, key(0, "203.0.113.1"));
    }
}
