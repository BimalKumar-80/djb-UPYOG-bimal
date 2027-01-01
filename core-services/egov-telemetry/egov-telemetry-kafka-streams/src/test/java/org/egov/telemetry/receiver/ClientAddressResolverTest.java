package org.egov.telemetry.receiver;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ClientAddressResolverTest {

    private String resolve(int proxies, String... forwarded) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.9");
        for (String header : forwarded)
            request.addHeader("X-Forwarded-For", header);
        return new ClientAddressResolver(proxies).resolve(request);
    }

    @Test
    void addressSeenByTheFirstOwnProxyIsUsed() {
        assertEquals("203.0.113.7", resolve(2, "203.0.113.7, 10.0.0.5"));
        assertEquals("203.0.113.7", resolve(2, "203.0.113.7", "10.0.0.5"));
    }

    @Test
    void anAddressWrittenByTheCallerIsNotUsed() {
        assertEquals("203.0.113.7", resolve(2, "1.2.3.4, 203.0.113.7, 10.0.0.5"));
    }

    @Test
    void withoutProxiesTheConnectionIsUsed() {
        assertEquals("10.0.0.9", resolve(2));
        assertEquals("10.0.0.9", resolve(0, "1.2.3.4"));
    }
}
