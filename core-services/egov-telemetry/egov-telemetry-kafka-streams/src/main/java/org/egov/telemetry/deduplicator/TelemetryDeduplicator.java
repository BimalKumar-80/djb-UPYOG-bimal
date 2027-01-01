package org.egov.telemetry.deduplicator;

import org.apache.commons.codec.digest.DigestUtils;
import org.apache.kafka.common.serialization.Serdes;
import org.apache.kafka.streams.StreamsBuilder;
import org.apache.kafka.streams.Topology;
import org.apache.kafka.streams.kstream.KStream;
import org.apache.kafka.streams.processor.api.Processor;
import org.apache.kafka.streams.processor.api.ProcessorContext;
import org.apache.kafka.streams.processor.api.Record;
import org.apache.kafka.streams.state.Stores;
import org.apache.kafka.streams.state.WindowStore;
import org.apache.kafka.streams.state.WindowStoreIterator;
import org.json.JSONObject;

import java.time.Duration;

public class TelemetryDeduplicator {

    private static final String STORE_NAME = "eventId-store";

    /**
     * Lets a message through only if the same content was not seen within the given time. A repeated message counts as
     * seen again, so its content is remembered longer.
     */
    private static class DeduplicationProcessor implements Processor<String, String, String, String> {

        private final long leftDurationMs;
        private final long rightDurationMs;
        private ProcessorContext<String, String> context;
        private WindowStore<String, Long> eventIdStore;

        DeduplicationProcessor(long maintainDurationPerEventInMs) {
            leftDurationMs = maintainDurationPerEventInMs / 2;
            rightDurationMs = maintainDurationPerEventInMs - leftDurationMs;
        }

        @Override
        public void init(ProcessorContext<String, String> context) {
            this.context = context;
            eventIdStore = context.getStateStore(STORE_NAME);
        }

        @Override
        public void process(Record<String, String> message) {
            String digest = getDigest(message.value());
            boolean duplicate = isDuplicate(digest, message.timestamp());
            eventIdStore.put(digest, message.timestamp(), message.timestamp());
            if (!duplicate)
                context.forward(message);
        }

        private boolean isDuplicate(String digest, long time) {
            try (WindowStoreIterator<Long> seen = eventIdStore.fetch(digest, Math.max(0, time - leftDurationMs),
                    time + rightDurationMs)) {
                return seen.hasNext();
            }
        }
    }

    private static String getDigest(String value) {
        JSONObject jsonObject = new JSONObject(value);
        jsonObject.remove("syncts");                        //Remove Timestamp (added by server)
        jsonObject.remove("mid");                           //Remove MessageId (added by server)
        return DigestUtils.sha256Hex(jsonObject.toString()).toUpperCase();
    }

    public Topology shouldRemoveDuplicatesFromTheInput(String inputTopic, String outputTopic, int deDupStorageTime) {
        Duration storageTime = Duration.ofMinutes(deDupStorageTime);
        StreamsBuilder builder = new StreamsBuilder();
        builder.addStateStore(Stores.windowStoreBuilder(
                Stores.inMemoryWindowStore(STORE_NAME, storageTime, storageTime, false), Serdes.String(), Serdes.Long()));
        KStream<String, String> input = builder.stream(inputTopic);
        input.process(() -> new DeduplicationProcessor(storageTime.toMillis()), STORE_NAME).to(outputTopic);
        return builder.build();
    }
}
