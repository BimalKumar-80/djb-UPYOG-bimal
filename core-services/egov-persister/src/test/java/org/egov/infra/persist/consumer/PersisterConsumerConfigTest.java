package org.egov.infra.persist.consumer;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;

import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.kafka.KafkaProperties;
import org.springframework.kafka.listener.CommonLoggingErrorHandler;
import org.springframework.test.util.ReflectionTestUtils;

class PersisterConsumerConfigTest {

    @Test
    void failedRecordIsLoggedAndNotTriedAgain() throws Exception {
        PersisterConsumerConfig config = new PersisterConsumerConfig();
        ReflectionTestUtils.setField(config, "kafkaProperties", new KafkaProperties());
        ReflectionTestUtils.setField(config, "topics", Set.of("save-bill"));
        ReflectionTestUtils.setField(config, "indexerMessageListener", new PersisterMessageListener());

        assertInstanceOf(CommonLoggingErrorHandler.class, config.container().getCommonErrorHandler());
    }
}
