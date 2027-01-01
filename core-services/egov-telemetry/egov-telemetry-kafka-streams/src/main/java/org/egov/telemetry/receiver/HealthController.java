package org.egov.telemetry.receiver;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.admin.AdminClient;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.DescribeTopicsOptions;
import org.egov.telemetry.config.AppProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Healthy as long as the topic of the receiver can be reached.
 */
@Slf4j
@RestController
public class HealthController {

    private static final int TIMEOUT_MS = 2000;

    @Autowired
    private AppProperties appProperties;

    private AdminClient adminClient;

    @PostConstruct
    void connect() {
        adminClient = AdminClient.create(Map.<String, Object>of(
                AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, appProperties.getKafkaBootstrapServerConfig()));
    }

    @PreDestroy
    void disconnect() {
        adminClient.close(Duration.ZERO);
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        boolean healthy = isTopicReachable();
        return ResponseEntity.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .body(TelemetryController.response("api.health", healthy ? "SUCCESS" : "SERVER_ERROR"));
    }

    private boolean isTopicReachable() {
        try {
            adminClient.describeTopics(List.of(appProperties.getTelemetryRawInput()),
                    new DescribeTopicsOptions().timeoutMs(TIMEOUT_MS)).allTopicNames().get(TIMEOUT_MS, TimeUnit.MILLISECONDS);
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        } catch (Exception e) {
            log.error("Kafka cannot be reached: {}", e.toString());
            return false;
        }
    }
}
