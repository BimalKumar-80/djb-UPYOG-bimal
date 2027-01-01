package org.egov.telemetry.receiver;

import com.sun.net.httpserver.HttpServer;
import org.json.JSONObject;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

@DirtiesContext
@EmbeddedKafka(partitions = 1, bootstrapServersProperty = "kafka.config.bootstrap_server_config")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "telemetry.allowed.origins=https://other.example", "telemetry.forward.auth.key=key-1",
        "spring.kafka.producer.compression-type=gzip"})
class ReceiverOptionsTest {

    private static final BlockingQueue<String> FORWARDED = new ArrayBlockingQueue<>(10);
    private static HttpServer second;

    @Autowired
    private TestRestTemplate rest;


    @BeforeAll
    static void startSecondServer() throws Exception {
        second = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        second.createContext("/", exchange -> {
            FORWARDED.add(exchange.getRequestHeaders().getFirst("Authorization") + " "
                    + new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            exchange.sendResponseHeaders(500, -1);
            exchange.close();
        });
        second.start();
    }

    @AfterAll
    static void stopSecondServer() {
        second.stop(0);
    }

    @DynamicPropertySource
    static void forwardUrl(DynamicPropertyRegistry registry) {
        registry.add("telemetry.forward.url", () -> "http://127.0.0.1:" + second.getAddress().getPort() + "/");
    }

    private ResponseEntity<String> send(HttpMethod method, String origin) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setOrigin(origin);
        headers.set("x-device-id", "device-9");
        if (method == HttpMethod.OPTIONS)
            headers.setAccessControlRequestMethod(HttpMethod.POST);
        return rest.exchange("/v1/telemetry", method, new HttpEntity<>("{\"events\":[{\"mid\":\"e1\",\"ets\":1,"
                + "\"edata\":{\"url\":\"/a?code=SECRET\"}}]}", headers), String.class);
    }

    @Test
    void copyGoesToTheSecondServerAndItsFailureDoesNotMatter() throws Exception {
        assertEquals(200, send(HttpMethod.POST, "https://other.example").getStatusCode().value());
        String copy = FORWARDED.poll(10, TimeUnit.SECONDS);
        assertEquals("Bearer key-1", copy.substring(0, copy.indexOf('{') - 1));
        assertEquals("device-9", new JSONObject(copy.substring(copy.indexOf('{'))).getString("did"));
        assertFalse(copy.contains("SECRET"));
    }

    @Test
    void onlyNamedWebsitesMaySend() {
        assertEquals("https://other.example", send(HttpMethod.OPTIONS, "https://other.example").getHeaders()
                .getAccessControlAllowOrigin());
        assertEquals(403, send(HttpMethod.OPTIONS, "https://unknown.example").getStatusCode().value());
    }

    @Test
    void healthFollowsKafka() {
        assertEquals(200, rest.getForEntity("/health", String.class).getStatusCode().value());
    }
}
