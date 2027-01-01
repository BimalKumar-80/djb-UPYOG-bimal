package org.egov.telemetry;

import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.test.EmbeddedKafkaBroker;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.kafka.test.utils.KafkaTestUtils;

import java.time.Duration;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * A message of the browser script goes through the receiver and all streams on a real Kafka broker.
 */
@EmbeddedKafka(partitions = 1, bootstrapServersProperty = "kafka.config.bootstrap_server_config")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class TelemetryFlowTest {

    private static final String EVENT = "{\"eid\":\"SUMMARY\",\"ets\":1798797600123,\"mid\":\"%s\","
            + "\"actor\":{\"id\":\"user-1\"},\"context\":{\"did\":\"device-1\"},\"edata\":{\"type\":\"page\","
            + "\"url\":\"https://djb/ws?connectionNo=WS/1&ConsumerName=ABC&code=SECRET&from=x#access_token=SECRET\"}}";

    @Autowired
    private TestRestTemplate rest;

    @Autowired
    private EmbeddedKafkaBroker broker;

    private ResponseEntity<String> send(String body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Forwarded-For", "203.0.113.7, 10.0.0.5");
        return rest.postForEntity("/v1/telemetry", new HttpEntity<>(body, headers), String.class);
    }

    private Consumer<String, String> consumer(String topic) {
        var props = KafkaTestUtils.consumerProps("test-" + topic, "true", broker);
        var consumer = new DefaultKafkaConsumerFactory<>(props, new StringDeserializer(), new StringDeserializer())
                .createConsumer();
        consumer.subscribe(List.of(topic));
        return consumer;
    }

    @Test
    void messageReachesTheTopicOfTheIndexer() {
        String body = "{\"id\":\"ekstep.telemetry\",\"ver\":\"3.0\",\"ets\":1798797600200,\"events\":["
                + String.format(EVENT, "e1") + ",{\"no\":\"id\"}]}";
        try (var indexer = consumer("telemetry-final-messages"); var events = consumer("telemetry-es-final-messages")) {
            // The streams read from the newest message on, so it is sent until they are ready
            JSONObject message = null;
            for (int i = 0; i < 20 && message == null; i++) {
                assertEquals(200, send(body.replace("798797600200", "79879760" + (1000 + i))).getStatusCode().value());
                var records = indexer.poll(Duration.ofSeconds(3));
                if (!records.isEmpty())
                    message = new JSONObject(records.iterator().next().value());
            }
            assertEquals(1, message.getJSONArray("events").length());
            JSONObject event = message.getJSONArray("events").getJSONObject(0);
            assertEquals("user-1", event.getJSONObject("actor").getString("id"));
            assertEquals("device-1", event.getJSONObject("context").getString("did"));
            assertEquals("203.0.113.7", event.getJSONObject("context").getString("ip"));
            String url = event.getJSONObject("edata").getString("url");
            assertTrue(url.contains("connectionNo=WS/1&ConsumerName=ABC"));
            assertFalse(url.contains("SECRET"));

            var single = KafkaTestUtils.getRecords(events, Duration.ofSeconds(20)).iterator().next();
            assertEquals("e1", single.key());
            assertEquals("2027-01-01T10:00:00.123Z", new JSONObject(single.value()).getString("@timestamp"));
        }
    }

    @Test
    void unusableMessagesAreRefused() {
        assertEquals(400, send("{\"id\":\"x\"}").getStatusCode().value());
        assertEquals(400, send("not json").getStatusCode().value());
        assertEquals(400, send("{\"events\":[" + "{},".repeat(200) + "{}]}").getStatusCode().value());
    }
}
