package org.egov.auditservice.persisterauditclient;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.egov.auditservice.persisterauditclient.models.contract.Mapping;
import org.egov.auditservice.persisterauditclient.models.contract.PersisterClientInput;
import org.egov.auditservice.persisterauditclient.models.contract.TopicMap;
import org.egov.auditservice.persisterauditclient.utils.AuditUtil;
import org.egov.auditservice.service.ChooseSignerAndVerifier;
import org.egov.auditservice.web.models.AuditLog;
import org.egov.auditservice.web.models.enums.OperationType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

class GenerateAuditLogsTest {

    private static final String RULE = "{\"version\":\"1.0\",\"fromTopic\":\"save-bill\",%s\"queryMaps\":[{"
            + "\"query\":\"INSERT INTO bill(id, details) VALUES (?, ?);\",\"basePath\":\"$.bill\",\"jsonMaps\":["
            + "{\"jsonPath\":\"$.bill.id\"},{\"jsonPath\":\"$.bill.details\",\"type\":\"JSON\",\"dbType\":\"JSONB\"}]}]}";

    private static final String AUDIT = "\"isAuditEnabled\":true,\"module\":\"BILL\",\"objecIdJsonPath\":\"$.id\","
            + "\"tenantIdJsonPath\":\"$.tenantId\",\"auditAttributeBasePath\":\"$.bill\",";

    private static final String RECORD = "{\"RequestInfo\":{\"ver\":\"1.0.0\",\"userInfo\":{\"uuid\":\"user-1\"}},"
            + "\"bill\":{\"id\":\"bill-1\",\"tenantId\":\"dl.djb\",\"details\":{\"amount\":90}}}";

    private final ObjectMapper mapper = new ObjectMapper();

    private final TopicMap topicMap = new TopicMap();

    private final PersisterAuditClientService service = new PersisterAuditClientService();

    @BeforeEach
    void setUp() {
        AuditUtil auditUtil = new AuditUtil();
        ReflectionTestUtils.setField(auditUtil, "defaultVersion", "1.0.0");
        ReflectionTestUtils.invokeMethod(auditUtil, "init");
        ReflectionTestUtils.setField(service, "objectMapper", mapper);
        ReflectionTestUtils.setField(service, "userJsonPath", "$.RequestInfo.userInfo.uuid");
        ReflectionTestUtils.setField(service, "auditTopic", "audit-create");
        ReflectionTestUtils.setField(service, "topicMap", topicMap);
        ReflectionTestUtils.setField(service, "auditUtil", auditUtil);
        ReflectionTestUtils.setField(service, "chooseSignerAndVerifier", mock(ChooseSignerAndVerifier.class));
        ReflectionTestUtils.setField(service, "kafkaTemplate", mock(KafkaTemplate.class));
    }

    @Test
    void writesOneEntryForARecord() throws Exception {
        List<AuditLog> auditLogs = generate("save-bill", AUDIT);

        assertEquals(1, auditLogs.size());
        AuditLog auditLog = auditLogs.get(0);
        assertNotNull(auditLog.getId());
        assertEquals("bill-1", auditLog.getObjectId());
        assertEquals("user-1", auditLog.getUserUUID());
        assertEquals("bill", auditLog.getEntityName());
        assertEquals("{\"id\":\"bill-1\",\"details\":{\"type\":\"jsonb\",\"value\":\"{\\\"amount\\\":90}\"}}",
                mapper.writeValueAsString(auditLog.getKeyValueMap()));
    }

    @Test
    void skipsRecordsWithoutAnAuditRule() throws Exception {
        assertEquals(Collections.emptyList(), generate("save-bill", ""));
        assertEquals(Collections.emptyList(), generate("save-payment", AUDIT));
    }

    @Test
    void givesAllEntriesOfAChangeTheSameCorrelationId() throws Exception {
        List<AuditLog> auditLogs = generate("save-bill", AUDIT + "\"queryMaps\":[" + query("update bill set id = ?;") + ","
                + query("INSERT INTO\\n bill_audit(id) VALUES (?);") + "],", false);

        assertEquals(2, auditLogs.size());
        assertNotNull(auditLogs.get(0).getAuditCorrelationId());
        assertEquals(auditLogs.get(0).getAuditCorrelationId(), auditLogs.get(1).getAuditCorrelationId());
        assertEquals(OperationType.UPDATE, auditLogs.get(0).getOperationType());
        assertEquals("bill", auditLogs.get(0).getEntityName());
        assertEquals("bill_audit", auditLogs.get(1).getEntityName());
    }

    @Test
    void recordsDeletes() throws Exception {
        for (String delete : new String[] { "DELETE FROM bill;", "delete  from bill where id = ?" }) {
            AuditLog auditLog = generate("save-bill", AUDIT + "\"queryMaps\":[" + query(delete) + "],", false).get(0);

            assertEquals(OperationType.DELETE, auditLog.getOperationType());
            assertEquals("bill", auditLog.getEntityName());
            assertEquals(Map.of("id", "bill-1"), auditLog.getKeyValueMap());
        }
    }

    private String query(String query) {
        return "{\"query\":\"" + query + "\",\"basePath\":\"$.bill\",\"jsonMaps\":[{\"jsonPath\":\"$.bill.id\"}]}";
    }

    private List<AuditLog> generate(String topic, String audit) throws Exception {
        return generate(topic, audit, true);
    }

    private List<AuditLog> generate(String topic, String audit, boolean withQuery) throws Exception {
        Mapping rule = mapper.readValue(withQuery ? String.format(RULE, audit)
                : "{\"version\":\"1.0\",\"fromTopic\":\"save-bill\"," + audit.substring(0, audit.length() - 1) + "}", Mapping.class);
        topicMap.setTopicMap(Map.of("save-bill", Collections.singletonList(rule)));
        return service.generateAuditLogs(PersisterClientInput.builder().topic(topic).json(RECORD).build());
    }
}
