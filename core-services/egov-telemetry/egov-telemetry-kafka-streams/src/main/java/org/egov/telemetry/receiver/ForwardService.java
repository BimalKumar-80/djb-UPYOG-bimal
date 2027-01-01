package org.egov.telemetry.receiver;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.egov.telemetry.config.AppProperties;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Sends a copy of each message to a second server when an address is configured. The message is already safe in Kafka,
 * so the browser does not wait for it and a failure is only logged.
 */
@Slf4j
@Service
public class ForwardService {

    private static final int MAX_WAITING = 100;

    private final AppProperties appProperties;
    private final RestTemplate restTemplate;
    private final ThreadPoolExecutor executor =
            new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(MAX_WAITING));

    public ForwardService(AppProperties appProperties, RestTemplateBuilder builder) {
        this.appProperties = appProperties;
        this.restTemplate = builder.connectTimeout(Duration.ofSeconds(3)).readTimeout(Duration.ofSeconds(5)).build();
    }

    public void forward(JsonNode message) {
        if (appProperties.getForwardUrl().isBlank())
            return;
        try {
            executor.execute(() -> send(message));
        } catch (RejectedExecutionException e) {
            log.warn("Telemetry message not forwarded, {} are waiting", MAX_WAITING);
        }
    }

    private void send(JsonNode message) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (!appProperties.getForwardAuthKey().isBlank())
            headers.setBearerAuth(appProperties.getForwardAuthKey());
        try {
            restTemplate.postForEntity(appProperties.getForwardUrl(), new HttpEntity<>(message, headers), Void.class);
        } catch (Exception e) {
            log.error("Telemetry message not forwarded: {}", e.getMessage());
        }
    }

    @PreDestroy
    void stop() {
        executor.shutdown();
    }
}
