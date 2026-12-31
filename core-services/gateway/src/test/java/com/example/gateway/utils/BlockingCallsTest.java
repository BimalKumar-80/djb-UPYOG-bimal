package com.example.gateway.utils;

import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.CountDownLatch;

import static com.example.gateway.constants.GatewayConstants.CORRELATION_ID_KEY;
import static org.junit.jupiter.api.Assertions.*;

class BlockingCallsTest {

    private static final Duration LIMIT = Duration.ofSeconds(5);

    private final MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get("/any"));

    @Test
    void workRunsOnItsOwnThreadWithTheLogContextOfTheRequest() {
        exchange.getAttributes().put(CORRELATION_ID_KEY, "id-1");
        BlockingCalls calls = new BlockingCalls(1);
        List<String> seen = calls.run(exchange, () -> List.of(Thread.currentThread().getName(), MDC.get(CORRELATION_ID_KEY)))
                .block(LIMIT);
        assertTrue(seen.get(0).startsWith("internal-call"), seen.get(0));
        assertEquals("id-1", seen.get(1));

        MockServerWebExchange next = MockServerWebExchange.from(MockServerHttpRequest.get("/next"));
        assertEquals("none", calls.run(next, () -> String.valueOf(MDC.get(CORRELATION_ID_KEY)).replace("null", "none")).block(LIMIT));
        calls.destroy();
    }

    @Test
    void errorsOfTheWorkArePassedOnUnchanged() {
        BlockingCalls calls = new BlockingCalls(1);
        assertThrows(IllegalStateException.class, () -> calls.run(exchange, () -> {
            throw new IllegalStateException("refused");
        }).block(LIMIT));
        calls.destroy();
    }

    @Test
    void requestsAreRefusedWhenTooManyAreWaiting() {
        BlockingCalls calls = new BlockingCalls(1);
        CountDownLatch release = new CountDownLatch(1);
        List<String> answers = Flux.range(0, 20)
                .flatMap(i -> calls.run(exchange, () -> {
                            release.await();
                            return "done";
                        })
                        .onErrorResume(ServiceUnavailableException.class, e -> Mono.just("refused"))
                        .doOnNext(answer -> release.countDown()), 20)
                .collectList().block(LIMIT);
        assertTrue(answers.contains("done"));
        assertTrue(answers.contains("refused"));
    }

    @Test
    void callerGets503WithoutInternalDetails() {
        ExceptionUtils.raiseErrorFilterException(exchange,
                new ServiceUnavailableException("internal detail", new RuntimeException("10.0.0.1"))).block(LIMIT);
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exchange.getResponse().getStatusCode());
        String body = exchange.getResponse().getBodyAsString().block(LIMIT);
        assertTrue(body.contains("SERVICE_UNAVAILABLE"));
        assertFalse(body.contains("internal detail") || body.contains("10.0.0.1"));
    }
}
