package org.egov.telemetry.config;

import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Getter
@Component
public class AppProperties {

    @Value("${bootstrap.server.config}")
    private String kafkaBootstrapServerConfig;

    @Value("${number.of.partitions}")
    private Integer numberOfPartitions;

    @Value("${replication.factor}")
    private Short replicationFactor;

    @Value("${telemetry.raw.input}")
    private String telemetryRawInput;

    @Value("${telemetry.validated.messages}")
    private String telemetryValidatedMessages;

    @Value("${telemetry.deduped.messages}")
    private String telemetryDedupedMessages;

    @Value("${telemetry.unbundled.messages}")
    private String telemetryUnbundledMessages;

    @Value("${telemetry.enriched.messages}")
    private String telemetryEnrichedMessages;

    @Value("${telemetry.secor.final.messages}")
    private String telemetrySecorFinalMessages;

    @Value("${telemetry.elasticsearch.final.messages}")
    private String telemetryElasticsearchFinalMessages;

    @Value("${stream.name.telemetry.validator}")
    private String streamNameTelemetryValidator;

    @Value("${stream.name.telemetry.deduplicator}")
    private String streamNameTelemetryDeduplicator;

    @Value("${stream.name.telemetry.unbundling}")
    private String streamNameTelemetryUnbundling;

    @Value("${stream.name.telemetry.enrichment}")
    private String streamNameTelemetryEnrichment;

    @Value("${stream.name.telemetry.secor.final.push}")
    private String streamNameTelemetrySecorFinalPush;

    @Value("${stream.name.telemetry.elasticsearch.final.push}")
    private String streamNameTelemetryElasticsearchFinalPush;

    @Value("${dedup.storage.time}")
    private Integer deDupStorageTime; //In Minutes

    @Value("${telemetry.max.events}")
    private Integer maxEvents;

    @Value("${telemetry.max.message.size}")
    private Integer maxMessageSize; //In bytes

    @Value("${telemetry.allowed.origins}")
    private String[] allowedOrigins;

    @Value("${telemetry.forward.url}")
    private String forwardUrl;

    @Value("${telemetry.forward.auth.key}")
    private String forwardAuthKey;

    @Value("${telemetry.retention.days}")
    private Integer retentionDays;

    @Value("${telemetry.es.host}")
    private String esHost;

    @Value("${telemetry.es.index}")
    private String esIndex;

    @Value("${telemetry.es.username}")
    private String esUsername;

    @Value("${telemetry.es.password}")
    private String esPassword;

    @Value("${telemetry.es.trust.any.certificate}")
    private Boolean esTrustAnyCertificate;
}
