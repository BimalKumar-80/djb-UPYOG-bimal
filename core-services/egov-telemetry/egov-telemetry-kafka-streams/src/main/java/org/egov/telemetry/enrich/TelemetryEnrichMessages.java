package org.egov.telemetry.enrich;

import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.common.serialization.Serdes;
import org.apache.kafka.streams.KeyValue;
import org.apache.kafka.streams.StreamsBuilder;
import org.apache.kafka.streams.Topology;
import org.apache.kafka.streams.kstream.Consumed;
import org.apache.kafka.streams.kstream.KStream;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

@Slf4j
public class TelemetryEnrichMessages {

    private static final DateTimeFormatter TIMESTAMP =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).withZone(ZoneOffset.UTC);

    private List<KeyValue<String, String>> enrich(String value) {
        try {
            JSONObject event = new JSONObject(value);
            event.put("@timestamp", TIMESTAMP.format(Instant.ofEpochMilli(event.getLong("ets"))));
            return Collections.singletonList(KeyValue.pair(event.getString("mid"), event.toString()));
        } catch (JSONException e) {
            log.warn("Event left out, it has no id or time");
            return Collections.emptyList();
        }
    }

    public Topology enrichMessages(String inputTopic, String outputTopic) {
        StreamsBuilder builder = new StreamsBuilder();
        KStream<String, String> inputStream = builder.stream(inputTopic,
                Consumed.with(Serdes.String(), Serdes.String(), new TelemetryEventTimestampExtractor(), null));
        inputStream.flatMap((key, value) -> enrich(value)).to(outputTopic);
        return builder.build();
    }
}
