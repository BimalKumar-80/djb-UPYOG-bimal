package com.example.gateway.utils;

import org.slf4j.MDC;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Scheduler;
import reactor.core.scheduler.Schedulers;

import java.util.concurrent.Callable;
import java.util.concurrent.RejectedExecutionException;

import static com.example.gateway.constants.GatewayConstants.CORRELATION_ID_KEY;
import static com.example.gateway.constants.GatewayConstants.TENANTID_MDC;

/**
 * The gateway serves all requests on a few shared threads. Work that waits for another service or for Redis runs here
 * on its own threads; otherwise one slow service stops every request, also those that do not need it.
 */
@Component
public class BlockingCalls implements DisposableBean {

    private static final int MAX_WAITING_PER_THREAD = 10;
    private static final int IDLE_SECONDS = 60;

    private final Scheduler threads;

    public BlockingCalls(@Value("${egov.internal-call.threads:100}") int maxThreads) {
        this.threads = Schedulers.newBoundedElastic(maxThreads, MAX_WAITING_PER_THREAD, "internal-call", IDLE_SECONDS, true);
    }

    public <T> Mono<T> run(ServerWebExchange exchange, Callable<T> work) {
        return Mono.fromCallable(() -> withLogContext(exchange, work))
                .subscribeOn(threads)
                .onErrorMap(RejectedExecutionException.class,
                        e -> new ServiceUnavailableException("Too many requests are waiting", e));
    }

    private static <T> T withLogContext(ServerWebExchange exchange, Callable<T> work) throws Exception {
        MDC.put(CORRELATION_ID_KEY, exchange.getAttribute(CORRELATION_ID_KEY));
        MDC.put(TENANTID_MDC, exchange.getAttribute(TENANTID_MDC));
        try {
            return work.call();
        } finally {
            MDC.remove(CORRELATION_ID_KEY);
            MDC.remove(TENANTID_MDC);
        }
    }

    @Override
    public void destroy() {
        threads.dispose();
    }
}
