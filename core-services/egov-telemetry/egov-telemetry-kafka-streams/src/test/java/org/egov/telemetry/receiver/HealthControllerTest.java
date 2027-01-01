package org.egov.telemetry.receiver;

import org.egov.telemetry.config.AppProperties;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTimeout;

class HealthControllerTest {

    @Test
    void answersInTimeWhenKafkaIsGone() {
        AppProperties appProperties = new AppProperties();
        ReflectionTestUtils.setField(appProperties, "kafkaBootstrapServerConfig", "127.0.0.1:1");
        ReflectionTestUtils.setField(appProperties, "telemetryRawInput", "telemetry-raw-input");
        HealthController controller = new HealthController();
        ReflectionTestUtils.setField(controller, "appProperties", appProperties);
        controller.connect();
        try {
            assertEquals(503, assertTimeout(Duration.ofSeconds(4), controller::health).getStatusCode().value());
        } finally {
            controller.disconnect();
        }
    }
}
