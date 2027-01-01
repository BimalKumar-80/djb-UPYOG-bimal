package org.egov.infra.persist.consumer;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import org.apache.commons.logging.LogFactory;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.tracer.model.ErrorQueueContract;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.core.log.LogAccessor;
import org.springframework.kafka.listener.CommonLoggingErrorHandler;
import org.springframework.kafka.listener.MessageListenerContainer;
import org.springframework.kafka.support.serializer.DeserializationException;
import org.springframework.kafka.support.serializer.SerializationUtils;
import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;

/**
 * Logs a record that could not be saved, keeps a copy of it in the errors topic and goes on with the
 * next one. The default handler would try the record ten times.
 */
@Component
@Slf4j
public class PersisterErrorHandler extends CommonLoggingErrorHandler {

    private static final LogAccessor LOG_ACCESSOR = new LogAccessor(LogFactory.getLog(PersisterErrorHandler.class));

    @Autowired
    private CustomKafkaTemplate<String, Object> kafkaTemplate;

    @Value("${tracer.errorsPublish}")
    private boolean errorsPublish;

    @Value("${tracer.errorsTopic}")
    private String errorsTopic;

    @Override
    public boolean handleOne(Exception thrownException, ConsumerRecord<?, ?> record, Consumer<?, ?> consumer,
            MessageListenerContainer container) {
        sendToErrorsTopic(thrownException, record);
        return super.handleOne(thrownException, record, consumer, container);
    }

    @Override
    public void handleBatch(Exception thrownException, ConsumerRecords<?, ?> data, Consumer<?, ?> consumer,
            MessageListenerContainer container, Runnable invokeListener) {
        data.forEach(record -> sendToErrorsTopic(thrownException, record));
        super.handleBatch(thrownException, data, consumer, container, invokeListener);
    }

    private void sendToErrorsTopic(Exception thrownException, ConsumerRecord<?, ?> record) {
        if (!errorsPublish)
            return;
        String position = record.topic() + "-" + record.partition() + "@" + record.offset();
        try {
            kafkaTemplate.send(errorsTopic, ErrorQueueContract.builder()
                    .id(position)
                    .source(record.topic())
                    .body(getBody(record))
                    .ts(new Date().getTime())
                    .message(NestedExceptionUtils.getMostSpecificCause(thrownException).getMessage())
                    .build());
        } catch (Exception e) {
            log.error("Could not send the failed record {} to {}", position, errorsTopic, e);
        }
    }

    /**
     * A record that is not valid JSON has no value, its text is in a header
     */
    private Object getBody(ConsumerRecord<?, ?> record) {
        DeserializationException invalidJson = SerializationUtils.getExceptionFromHeader(record,
                SerializationUtils.VALUE_DESERIALIZER_EXCEPTION_HEADER, LOG_ACCESSOR);
        return (null != invalidJson) ? new String(invalidJson.getData(), StandardCharsets.UTF_8) : record.value();
    }
}
