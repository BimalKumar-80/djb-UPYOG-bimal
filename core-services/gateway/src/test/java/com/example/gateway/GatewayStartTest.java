package com.example.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.config.GatewayProperties;
import org.springframework.cloud.gateway.config.HttpClientProperties;
import org.springframework.cloud.gateway.route.RouteDefinition;

import java.time.Duration;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Starts the gateway with a routes file as the discovery container on Kubernetes writes it.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.routes.filepath=classpath:routes-old-names.properties",
        "gateway.host.socket.timeout.millis=45000",
        "otel.traces.exporter=none"})
class GatewayStartTest {

    @Autowired
    private GatewayProperties gateway;

    @Autowired
    private HttpClientProperties httpClient;

    @Test
    void routesWrittenWithTheOldNamesAreUsed() {
        assertEquals(List.of("first", "second"), gateway.getRoutes().stream().map(RouteDefinition::getId).toList());
    }

    @Test
    void timeLimitComesFromTheDeploymentSetting() {
        assertEquals(Duration.ofSeconds(45), httpClient.getResponseTimeout());
    }
}
