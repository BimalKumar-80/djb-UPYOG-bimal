package org.egov.telemetry.enrich;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.streams.processor.TimestampExtractor;
import org.json.JSONException;
import org.json.JSONObject;

public class TelemetryEventTimestampExtractor implements TimestampExtractor {

    @Override
    public long extract(ConsumerRecord<Object, Object> record, long previousTimestamp) {
        try {
            long eventTime = new JSONObject((String) record.value()).getLong("ets");
            return eventTime < 0 ? record.timestamp() : eventTime;
        } catch (JSONException e) {
            return record.timestamp();
        }
    }
}
