package org.egov.pg.config;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class PaymentGatewayKafkaErrorHandlerTest {

    private final PaymentGatewayKafkaErrorHandler errorHandler = new PaymentGatewayKafkaErrorHandler();

    @Test
    public void onlyTheFailedMessageIsSkipped() {
        assertFalse(errorHandler.seeksAfterHandling());
        assertTrue(errorHandler.handleOne(new IllegalStateException("failed"),
                new ConsumerRecord<>("topic", 0, 7L, "key", "value"), null, null));
    }
}
