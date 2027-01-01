package org.egov.telemetry.formatchecker;

import com.github.fge.jackson.JsonLoader;
import com.github.fge.jsonschema.core.exceptions.ProcessingException;
import com.github.fge.jsonschema.main.JsonSchema;
import com.github.fge.jsonschema.main.JsonSchemaFactory;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.streams.StreamsBuilder;
import org.apache.kafka.streams.Topology;
import org.apache.kafka.streams.kstream.KStream;

import java.io.IOException;

@Slf4j
public class TelemetryFormatChecker {

    private final JsonSchema schema;

    public TelemetryFormatChecker() {
        try {
            schema = JsonSchemaFactory.byDefault()
                    .getJsonSchema(JsonLoader.fromResource("/telemetryMessageSchema.json"));
        } catch (IOException | ProcessingException e) {
            throw new IllegalStateException("Not able to read Telemetry Message Schema", e);
        }
    }

    private boolean isValid(String jsonData) {
        try {
            return jsonData != null && schema.validate(JsonLoader.fromString(jsonData)).isSuccess();
        } catch (IOException | ProcessingException e) {
            log.warn("Message left out, it is not valid JSON");
            return false;
        }
    }

    public Topology validateInputMessages(String inputTopic, String outputTopic) {
        StreamsBuilder builder = new StreamsBuilder();
        KStream<String, String> inputStream = builder.stream(inputTopic);
        inputStream.filter((key, value) -> isValid(value)).to(outputTopic);
        return builder.build();
    }
}
