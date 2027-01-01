package org.egov.telemetry;

import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.apache.kafka.common.serialization.Serdes;
import org.apache.kafka.streams.KeyValue;
import org.apache.kafka.streams.StreamsConfig;
import org.apache.kafka.streams.Topology;
import org.apache.kafka.streams.TopologyTestDriver;
import org.egov.telemetry.deduplicator.TelemetryDeduplicator;
import org.egov.telemetry.enrich.TelemetryEnrichMessages;
import org.egov.telemetry.formatchecker.TelemetryFormatChecker;
import org.egov.telemetry.unbundle.TelemetryUnbundleBatches;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertEquals;

class StreamsTest {

    private static final Instant START = Instant.parse("2027-01-01T10:00:00Z");

    private static String message(String mid, String event) {
        return "{\"id\":\"api\",\"ver\":\"3.0\",\"ets\":1,\"syncts\":" + mid.hashCode() + ",\"mid\":\"" + mid
                + "\",\"events\":[" + event + "]}";
    }

    private List<KeyValue<String, String>> run(Topology topology, Duration gap, String... messages) {
        Properties config = new Properties();
        config.put(StreamsConfig.DEFAULT_KEY_SERDE_CLASS_CONFIG, Serdes.StringSerde.class);
        config.put(StreamsConfig.DEFAULT_VALUE_SERDE_CLASS_CONFIG, Serdes.StringSerde.class);
        try (TopologyTestDriver driver = new TopologyTestDriver(topology, config)) {
            var input = driver.createInputTopic("in", new StringSerializer(), new StringSerializer(), START, gap);
            Arrays.stream(messages).forEach(input::pipeInput);
            return new ArrayList<>(driver.createOutputTopic("out", new StringDeserializer(), new StringDeserializer())
                    .readKeyValuesToList());
        }
    }

    @Test
    void onlyCompleteMessagesPassTheCheck() {
        String valid = message("m1", "{\"mid\":\"e1\"}");
        var out = run(new TelemetryFormatChecker().validateInputMessages("in", "out"), Duration.ofSeconds(1),
                valid, "{\"id\":\"api\"}", message("m2", ""), "not json", "[]");
        assertEquals(List.of(valid), out.stream().map(r -> r.value).toList());
    }

    @Test
    void sameContentPassesOnceWithinTheHour() {
        var topology = new TelemetryDeduplicator().shouldRemoveDuplicatesFromTheInput("in", "out", 60);
        assertEquals(2, run(topology, Duration.ofMinutes(10), message("m1", "{\"mid\":\"e1\"}"),
                message("m2", "{\"mid\":\"e1\"}"), message("m3", "{\"mid\":\"e2\"}")).size());
    }

    @Test
    void sameContentPassesAgainAfterTheHour() {
        var topology = new TelemetryDeduplicator().shouldRemoveDuplicatesFromTheInput("in", "out", 60);
        assertEquals(2, run(topology, Duration.ofMinutes(61), message("m1", "{\"mid\":\"e1\"}"),
                message("m2", "{\"mid\":\"e1\"}")).size());
    }

    @Test
    void eachEventOfAMessageIsSentAlone() {
        var out = run(new TelemetryUnbundleBatches().unbundleBatches("in", "out"), Duration.ofSeconds(1),
                message("m1", "{\"mid\":\"e1\"},{\"mid\":\"e2\"}"));
        assertEquals(List.of("e1", "e2"), out.stream().map(r -> new JSONObject(r.value).getString("mid")).toList());
    }

    @Test
    void aBrokenEventDoesNotStopTheNextOnes() {
        var out = run(new TelemetryEnrichMessages().enrichMessages("in", "out"), Duration.ofSeconds(1),
                "{\"mid\":\"no time\"}", "broken", "{\"mid\":\"e1\",\"ets\":1798797600123}");
        assertEquals(1, out.size());
        assertEquals("e1", out.get(0).key);
        assertEquals("2027-01-01T10:00:00.123Z", new JSONObject(out.get(0).value).getString("@timestamp"));
    }
}
