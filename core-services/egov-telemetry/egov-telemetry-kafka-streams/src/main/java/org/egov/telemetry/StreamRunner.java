package org.egov.telemetry;

import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.common.serialization.Serdes;
import org.apache.kafka.streams.KafkaStreams;
import org.apache.kafka.streams.StreamsConfig;
import org.apache.kafka.streams.Topology;
import org.apache.kafka.streams.errors.StreamsUncaughtExceptionHandler.StreamThreadExceptionResponse;
import org.egov.telemetry.config.AppProperties;
import org.egov.telemetry.deduplicator.TelemetryDeduplicator;
import org.egov.telemetry.enrich.TelemetryEnrichMessages;
import org.egov.telemetry.formatchecker.TelemetryFormatChecker;
import org.egov.telemetry.sink.TelemetryFinalStream;
import org.egov.telemetry.unbundle.TelemetryUnbundleBatches;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Properties;

/**
 * Starts the streams one after another: check, remove duplicates, and from there both the final messages for the
 * indexer and the single events.
 */
@Slf4j
@Component
public class StreamRunner implements SmartLifecycle {

    @Autowired
    private AppProperties appProperties;

    @Autowired
    private TopicCreator topicCreator;

    private final List<KafkaStreams> streams = new ArrayList<>();

    private volatile boolean running;

    @Override
    public void start() {
        topicCreator.createTopics();
        AppProperties p = appProperties;

        run(p.getStreamNameTelemetryValidator(), new TelemetryFormatChecker()
                .validateInputMessages(p.getTelemetryRawInput(), p.getTelemetryValidatedMessages()));
        run(p.getStreamNameTelemetryDeduplicator(), new TelemetryDeduplicator()
                .shouldRemoveDuplicatesFromTheInput(p.getTelemetryValidatedMessages(), p.getTelemetryDedupedMessages(),
                        p.getDeDupStorageTime()));

        TelemetryFinalStream finalStream = new TelemetryFinalStream();
        run(p.getStreamNameTelemetrySecorFinalPush(), finalStream
                .pushFinalMessages(p.getTelemetryDedupedMessages(), p.getTelemetrySecorFinalMessages()));

        run(p.getStreamNameTelemetryUnbundling(), new TelemetryUnbundleBatches()
                .unbundleBatches(p.getTelemetryDedupedMessages(), p.getTelemetryUnbundledMessages()));
        run(p.getStreamNameTelemetryEnrichment(), new TelemetryEnrichMessages()
                .enrichMessages(p.getTelemetryUnbundledMessages(), p.getTelemetryEnrichedMessages()));
        run(p.getStreamNameTelemetryElasticsearchFinalPush(), finalStream
                .pushFinalMessages(p.getTelemetryEnrichedMessages(), p.getTelemetryElasticsearchFinalMessages()));
        running = true;
    }

    private void run(String streamName, Topology topology) {
        Properties config = new Properties();
        config.put(StreamsConfig.APPLICATION_ID_CONFIG, streamName);
        config.put(StreamsConfig.BOOTSTRAP_SERVERS_CONFIG, appProperties.getKafkaBootstrapServerConfig());
        config.put(StreamsConfig.REPLICATION_FACTOR_CONFIG, appProperties.getReplicationFactor().intValue());
        config.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "latest");
        config.put(StreamsConfig.DEFAULT_KEY_SERDE_CLASS_CONFIG, Serdes.StringSerde.class);
        config.put(StreamsConfig.DEFAULT_VALUE_SERDE_CLASS_CONFIG, Serdes.StringSerde.class);

        KafkaStreams stream = new KafkaStreams(topology, config);
        stream.setUncaughtExceptionHandler(e -> {
            log.error("Stream {} failed, its thread is started again", streamName, e);
            return StreamThreadExceptionResponse.REPLACE_THREAD;
        });
        stream.cleanUp();
        stream.start();
        streams.add(stream);
        log.info("Stream : {} started", streamName);
    }

    @Override
    public void stop() {
        streams.forEach(KafkaStreams::close);
        streams.clear();
        running = false;
    }

    @Override
    public boolean isRunning() {
        return running;
    }
}
