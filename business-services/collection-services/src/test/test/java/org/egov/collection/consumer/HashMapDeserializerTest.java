package org.egov.collection.consumer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;

import org.apache.kafka.common.header.Headers;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.junit.jupiter.api.Test;
import org.springframework.kafka.support.converter.DefaultJackson2JavaTypeMapper;
import org.springframework.kafka.support.converter.Jackson2JavaTypeMapper;

class HashMapDeserializerTest {
    /**
     * Method under test: default or parameterless constructor of {@link HashMapDeserializer}
     */
    @Test
    void testConstructor() {
        Jackson2JavaTypeMapper typeMapper = (new HashMapDeserializer()).getTypeMapper();
        assertTrue(typeMapper instanceof DefaultJackson2JavaTypeMapper);
        assertEquals("__TypeId__", ((DefaultJackson2JavaTypeMapper) typeMapper).getClassIdFieldName());
        assertEquals(Jackson2JavaTypeMapper.TypePrecedence.INFERRED, typeMapper.getTypePrecedence());
        assertEquals("__KeyTypeId__", ((DefaultJackson2JavaTypeMapper) typeMapper).getKeyClassIdFieldName());
        assertTrue(((DefaultJackson2JavaTypeMapper) typeMapper).getIdClassMapping().isEmpty());
        assertEquals("__ContentTypeId__", ((DefaultJackson2JavaTypeMapper) typeMapper).getContentClassIdFieldName());
    }

    @Test
    void readsAMessageWhoseHeaderNamesAClassOfAnotherService() {
        Headers headers = new RecordHeaders();
        headers.add("__TypeId__", "org.egov.other.Unknown".getBytes(StandardCharsets.UTF_8));
        try (HashMapDeserializer deserializer = new HashMapDeserializer()) {
            HashMap<?, ?> message = deserializer.deserialize("topic", headers,
                    "{\"Payment\":{\"id\":\"1\"}}".getBytes(StandardCharsets.UTF_8));
            assertTrue(message.containsKey("Payment"));
        }
    }
}
