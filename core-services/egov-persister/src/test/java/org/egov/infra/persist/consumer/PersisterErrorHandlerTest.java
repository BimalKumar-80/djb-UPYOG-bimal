package org.egov.infra.persist.consumer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.tracer.model.ErrorQueueContract;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

@SuppressWarnings("unchecked")
class PersisterErrorHandlerTest {

    private final CustomKafkaTemplate<String, Object> kafkaTemplate = mock(CustomKafkaTemplate.class);
    private final ConsumerRecord<String, Object> failedRecord = new ConsumerRecord<>("save-bill", 0, 7L, null, Map.of("id", "1"));
    private final Exception error = new RuntimeException("Listener failed", new IllegalStateException("duplicate key"));

    @Test
    void failedRecordIsKeptInTheErrorsTopic() {
        boolean handled = errorHandler(true).handleOne(error, failedRecord, null, null);

        ArgumentCaptor<Object> sent = ArgumentCaptor.forClass(Object.class);
        verify(kafkaTemplate).send(eq("errors"), sent.capture());
        ErrorQueueContract message = (ErrorQueueContract) sent.getValue();
        assertEquals("save-bill-0@7", message.getId());
        assertEquals("save-bill", message.getSource());
        assertEquals(Map.of("id", "1"), message.getBody());
        assertEquals("duplicate key", message.getMessage());
        assertTrue(handled);
    }

    @Test
    void nextRecordIsSavedWhenTheErrorsTopicCannotBeReached() {
        when(kafkaTemplate.send(any(), any())).thenThrow(new IllegalStateException("Kafka is away"));

        assertTrue(errorHandler(true).handleOne(error, failedRecord, null, null));
    }

    @Test
    void nothingIsSentWhenSwitchedOff() {
        assertTrue(errorHandler(false).handleOne(error, failedRecord, null, null));

        verifyNoInteractions(kafkaTemplate);
    }

    private PersisterErrorHandler errorHandler(boolean errorsPublish) {
        PersisterErrorHandler errorHandler = new PersisterErrorHandler();
        ReflectionTestUtils.setField(errorHandler, "kafkaTemplate", kafkaTemplate);
        ReflectionTestUtils.setField(errorHandler, "errorsPublish", errorsPublish);
        ReflectionTestUtils.setField(errorHandler, "errorsTopic", "errors");
        return errorHandler;
    }
}
