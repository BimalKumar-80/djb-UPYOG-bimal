package org.upyog.rs.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Primary;
import org.springframework.kafka.listener.CommonLoggingErrorHandler;
import org.springframework.stereotype.Component;

/**
 * Skips only the message that failed. Without it the handler of the tracer library is used, which also drops all
 * messages read after the failed one. The name differs from the handler of the tracer, which has the same class name.
 */
@Component("requestServiceKafkaErrorHandler")
@Primary
public class KafkaConsumerErrorHandler extends CommonLoggingErrorHandler {
    private static final Logger log = LoggerFactory.getLogger(KafkaConsumerErrorHandler.class);
}
