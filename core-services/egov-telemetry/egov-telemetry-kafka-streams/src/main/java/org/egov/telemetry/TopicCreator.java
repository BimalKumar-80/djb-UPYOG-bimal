package org.egov.telemetry;

import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.admin.AdminClient;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.common.errors.TopicExistsException;
import org.egov.telemetry.config.AppProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutionException;

@Slf4j
@Component
public class TopicCreator {

    @Autowired
    private AppProperties appProperties;

    public void createTopics() {
        Set<String> topics = new HashSet<>(Arrays.asList(
                appProperties.getTelemetryRawInput(),
                appProperties.getTelemetryValidatedMessages(),
                appProperties.getTelemetryDedupedMessages(),
                appProperties.getTelemetryUnbundledMessages(),
                appProperties.getTelemetryEnrichedMessages(),
                appProperties.getTelemetrySecorFinalMessages(),
                appProperties.getTelemetryElasticsearchFinalMessages()));

        try (AdminClient adminClient = AdminClient.create(Map.<String, Object>of(
                AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, appProperties.getKafkaBootstrapServerConfig()))) {
            topics.removeAll(adminClient.listTopics().names().get());
            for (String topic : topics)
                create(adminClient, topic);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while creating the topics", e);
        } catch (ExecutionException e) {
            throw new IllegalStateException("Could not create the topics", e);
        }
    }

    private void create(AdminClient adminClient, String topic) throws InterruptedException, ExecutionException {
        try {
            adminClient.createTopics(Set.of(new NewTopic(topic, appProperties.getNumberOfPartitions(),
                    appProperties.getReplicationFactor()))).all().get();
            log.info("Topic created : {}", topic);
        } catch (ExecutionException e) {
            if (!(e.getCause() instanceof TopicExistsException))
                throw e;
            log.info("Topic already exists : {}", topic);
        }
    }
}
