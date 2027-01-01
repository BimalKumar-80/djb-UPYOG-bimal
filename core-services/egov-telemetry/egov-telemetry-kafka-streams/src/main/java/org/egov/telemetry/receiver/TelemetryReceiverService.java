package org.egov.telemetry.receiver;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.extern.slf4j.Slf4j;
import org.egov.telemetry.config.AppProperties;
import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Completes a message of the browser script and puts it on the first topic.
 */
@Slf4j
@Service
public class TelemetryReceiverService {

    @Autowired
    private CustomKafkaTemplate<String, Object> kafkaTemplate;

    @Autowired
    private AppProperties appProperties;

    @Autowired
    private SecretRemover secretRemover;

    @Autowired
    private ReportFields reportFields;

    @Autowired
    private ForwardService forwardService;

    public void receive(ObjectNode message, String clientAddress) {
        if (!(message.get("events") instanceof ArrayNode))
            throw new CustomException("INVALID_TELEMETRY", "The list of events is missing");
        ArrayNode events = (ArrayNode) message.get("events");
        if (events.size() > appProperties.getMaxEvents() || getSize(message) > appProperties.getMaxMessageSize())
            throw new CustomException("TELEMETRY_TOO_LARGE", "Too many events in one message");

        // The script sends a refused message again and again, so an unusable event is left out instead of refused
        ArrayNode usable = message.putArray("events");
        List<ObjectNode> fieldEvents = new ArrayList<>();
        for (JsonNode event : events)
            if (isUsable(event)) {
                usable.add(complete((ObjectNode) event, clientAddress));
                fieldEvents.addAll(reportFields.complete((ObjectNode) event));
            }
        if (usable.size() < events.size())
            log.warn("Left out {} of {} events without id or time", events.size() - usable.size(), events.size());
        if (usable.isEmpty())
            return;
        addFieldEvents(message, usable, fieldEvents);

        if (!message.path("mid").isTextual())
            message.put("mid", UUID.randomUUID().toString());
        message.put("syncts", System.currentTimeMillis());
        kafkaTemplate.send(appProperties.getTelemetryRawInput(), message.get("mid").asText(), message);
        forwardService.forward(message);
    }

    private void addFieldEvents(ObjectNode message, ArrayNode usable, List<ObjectNode> fieldEvents) {
        int size = getSize(message);
        for (ObjectNode fieldEvent : fieldEvents) {
            size += getSize(fieldEvent) + 1;
            if (size > appProperties.getMaxMessageSize()) {
                log.warn("The message would be too large with all of its {} field events", fieldEvents.size());
                return;
            }
            usable.add(fieldEvent);
        }
    }

    private int getSize(JsonNode node) {
        return node.toString().getBytes(StandardCharsets.UTF_8).length;
    }

    private boolean isUsable(JsonNode event) {
        return event.isObject() && event.path("mid").isTextual() && event.path("ets").isIntegralNumber();
    }

    private ObjectNode complete(ObjectNode event, String clientAddress) {
        secretRemover.clean(event);
        JsonNode context = event.get("context");
        ((ObjectNode) (context instanceof ObjectNode ? context : event.putObject("context"))).put("ip", clientAddress);
        return event;
    }
}
