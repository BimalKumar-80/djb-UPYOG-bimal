package org.egov.telemetry.sink;

import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.streams.StreamsBuilder;
import org.apache.kafka.streams.Topology;
import org.apache.kafka.streams.kstream.KStream;

@Slf4j
public class TelemetryFinalStream {

    public Topology pushFinalMessages(String inputTopic, String outputTopic) {
        StreamsBuilder builder = new StreamsBuilder();
        KStream<String, String> inputStream = builder.stream(inputTopic);
        inputStream.peek((key, value) -> log.debug("Message pushed to {}", outputTopic)).to(outputTopic);
        return builder.build();
    }
}
