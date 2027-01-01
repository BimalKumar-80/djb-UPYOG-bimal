package org.egov.web.notification.mail.config;

import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.egov.tracer.KafkaConsumerErrorHandler;
import org.springframework.context.annotation.Primary;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.kafka.listener.MessageListenerContainer;
import org.springframework.stereotype.Component;

import java.util.Collections;

/**
 * Skips only the message that failed. The handler of the tracer library is given the failed message together with all
 * messages read after it and drops them all, so one wrong message would lose the good ones behind it.
 */
@Component
@Primary
@Slf4j
public class NotificationKafkaErrorHandler extends KafkaConsumerErrorHandler {

    @Override
    public boolean seeksAfterHandling() {
        return false;
    }

    @Override
    public boolean handleOne(Exception exception, ConsumerRecord<?, ?> record, Consumer<?, ?> consumer,
                             MessageListenerContainer container) {
        // Only the type of the error: its text can repeat the content of the message
        log.error("Message skipped, topic: {}, partition: {}, offset: {}, error: {}", record.topic(), record.partition(),
                record.offset(), NestedExceptionUtils.getMostSpecificCause(exception).getClass().getName());
        handleRemaining(exception, Collections.singletonList(record), consumer, container);
        return true;
    }
}
