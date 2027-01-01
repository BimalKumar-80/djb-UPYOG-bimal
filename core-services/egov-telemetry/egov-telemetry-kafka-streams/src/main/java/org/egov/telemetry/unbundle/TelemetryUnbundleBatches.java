package org.egov.telemetry.unbundle;

import org.apache.kafka.streams.StreamsBuilder;
import org.apache.kafka.streams.Topology;
import org.apache.kafka.streams.kstream.KStream;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class TelemetryUnbundleBatches {

    private List<String> getEvents(String value) {
        List<String> events = new ArrayList<>();
        for (Object event : new JSONObject(value).getJSONArray("events"))
            events.add(event.toString());
        return events;
    }

    public Topology unbundleBatches(String inputTopic, String outputTopic) {
        StreamsBuilder builder = new StreamsBuilder();
        KStream<String, String> inputStream = builder.stream(inputTopic);
        inputStream.flatMapValues(this::getEvents).to(outputTopic);
        return builder.build();
    }
}
