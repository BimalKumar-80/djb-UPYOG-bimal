package org.egov.infra.persist.consumer;

import static org.junit.jupiter.api.Assertions.assertSame;

import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.kafka.KafkaProperties;
import org.springframework.test.util.ReflectionTestUtils;

class PersisterConsumerConfigTest {

    @Test
    void ownErrorHandlerIsUsed() throws Exception {
        PersisterConsumerConfig config = new PersisterConsumerConfig();
        PersisterErrorHandler errorHandler = new PersisterErrorHandler();
        ReflectionTestUtils.setField(config, "persisterErrorHandler", errorHandler);
        ReflectionTestUtils.setField(config, "kafkaProperties", new KafkaProperties());
        ReflectionTestUtils.setField(config, "topics", Set.of("save-bill"));
        ReflectionTestUtils.setField(config, "indexerMessageListener", new PersisterMessageListener());

        assertSame(errorHandler, config.container().getCommonErrorHandler());
    }
}
