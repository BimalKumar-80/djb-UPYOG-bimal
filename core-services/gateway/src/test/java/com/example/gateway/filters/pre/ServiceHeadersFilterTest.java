package com.example.gateway.filters.pre;

import org.egov.common.contract.request.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static com.example.gateway.constants.GatewayConstants.CORRELATION_ID_KEY;
import static com.example.gateway.constants.GatewayConstants.TENANTID_MDC;
import static com.example.gateway.constants.GatewayConstants.USER_INFO_KEY;
import static org.junit.jupiter.api.Assertions.*;

class ServiceHeadersFilterTest {

    private static final String MARK = ServiceHeadersFilter.OUTSIDE_MARK_HEADER;

    private static HttpHeaders sent(boolean trace, boolean mark, MockServerWebExchange exchange) {
        AtomicReference<HttpHeaders> seen = new AtomicReference<>();
        new ServiceHeadersFilter(trace, mark, List.of("/filestore/v1/files"), "x-user-info").filter(exchange, next -> {
            seen.set(next.getRequest().getHeaders());
            return Mono.empty();
        }).block();
        return seen.get();
    }

    private static MockServerWebExchange request(String... headers) {
        MockServerHttpRequest.BaseBuilder<?> request = MockServerHttpRequest.get("/svc/any");
        for (int i = 0; i < headers.length; i += 2) {
            request.header(headers[i], headers[i + 1]);
        }
        return MockServerWebExchange.from(request);
    }

    @Test
    void replacesWhatTheCallerWrote() {
        MockServerWebExchange exchange = request("X-Pass-Through-Gateway", "false", "X-Correlation-Id", "mine",
                "tenantid", "other", "x-user-info", "{}", "Accept", "text/plain");
        exchange.getAttributes().put(CORRELATION_ID_KEY, "number-1");
        exchange.getAttributes().put(TENANTID_MDC, "dl.djb");

        HttpHeaders headers = sent(true, true, exchange);

        assertEquals(List.of("true"), headers.get(MARK));
        assertEquals(List.of("number-1"), headers.get("x-correlation-id"));
        assertEquals(List.of("dl.djb"), headers.get("tenantId"));
        assertEquals(List.of("{}"), headers.get("x-user-info"));
        assertEquals(List.of("text/plain"), headers.get("Accept"));
    }

    @Test
    void withoutTheMarkTheCallerCannotSetItEither() {
        assertFalse(sent(true, false, request(MARK, "true")).containsKey(MARK));
        assertFalse(sent(false, false, request(MARK, "true")).containsKey(MARK));
    }

    @Test
    void createsANumberWhenThereIsNone() {
        MockServerWebExchange exchange = request();
        String number = sent(true, false, exchange).getFirst("x-correlation-id");
        assertNotNull(number);
        assertEquals(number, exchange.getAttribute(CORRELATION_ID_KEY));
    }

    @Test
    void leavesOutATenantThatIsNotAPlainCode() {
        for (String tenant : List.of("", "dl\r\nx: y", "दिल्ली", "a".repeat(101))) {
            MockServerWebExchange exchange = request();
            exchange.getAttributes().put(TENANTID_MDC, tenant);
            assertFalse(sent(true, true, exchange).containsKey("tenantId"));
        }
    }

    private static String userSentWithUpload(String path, User loggedIn) {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.post(path)
                .header("x-user-info", "{\"uuid\":\"forged\"}"));
        if (loggedIn != null) {
            exchange.getAttributes().put(USER_INFO_KEY, loggedIn);
        }
        return sent(true, false, exchange).getFirst("x-user-info");
    }

    @Test
    void uploadCarriesTheUserOfTheLogin() {
        User user = User.builder().uuid("7f3c-1").name("दिल्ली").build();
        assertEquals("{\"uuid\":\"7f3c-1\"}", userSentWithUpload("/filestore/v1/files", user));
    }

    @Test
    void uploadWithoutALoginCarriesNoUser() {
        assertNull(userSentWithUpload("/filestore/v1/files", null));
        assertNull(userSentWithUpload("/filestore/v1/files", User.builder().userName("ANONYMOUS").build()));
        assertNull(userSentWithUpload("/filestore/v1/files", User.builder().uuid("a\"b").build()));
    }

    @Test
    void otherAddressesAreNotChanged() {
        assertEquals("{\"uuid\":\"forged\"}", userSentWithUpload("/svc/any", User.builder().uuid("7f3c-1").build()));
    }

    @Test
    void traceOffChangesNothingElse() {
        MockServerWebExchange exchange = request("x-correlation-id", "mine");
        exchange.getAttributes().put(TENANTID_MDC, "dl.djb");
        HttpHeaders headers = sent(false, false, exchange);
        assertEquals("mine", headers.getFirst("x-correlation-id"));
        assertFalse(headers.containsKey("tenantId"));
    }
}
