package org.egov.telemetry.receiver;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class ReportFieldsTest {

    private final ReportFields reportFields = new ReportFields("passw,otp");

    private ObjectNode event(String edata) throws Exception {
        return (ObjectNode) new ObjectMapper().readTree("{\"eid\":\"SUMMARY\",\"mid\":\"e1\",\"ets\":1,"
                + "\"actor\":{\"id\":\"user-1\"},\"edata\":" + edata + "}");
    }

    @ParameterizedTest
    @CsvSource({
            "https://djb/digit-ui/ws/details?applicationNumber=WS/101, /digit-ui/ws/details",
            "https://djb/digit-ui/ws/details/WS%2F2026-27%2F001875/edit#top, /digit-ui/ws/details/:id/edit",
            "/digit-ui/pt/7?x=1, /digit-ui/pt/:id",
            "https://djb/digit-ui/form/step2, /digit-ui/form/step2",
            "https://djb, /",
            "https://djb?x=1, /"})
    void addressesOfOnePageHaveTheSamePath(String url, String path) throws Exception {
        ObjectNode event = event("{\"url\":\"" + url + "\"}");
        reportFields.complete(event);
        assertEquals(path, event.at("/edata/path").asText());
        assertEquals(url, event.at("/edata/url").asText());
    }

    @Test
    void everyFormHasAName() throws Exception {
        ObjectNode withId = event("{\"url\":\"/a/b\",\"formKey\":\"ws-form\"}");
        ObjectNode withoutId = event("{\"url\":\"/a/b?x=1\",\"formKey\":\"FormKeyNotSpecified-form\"}");
        reportFields.complete(withId);
        reportFields.complete(withoutId);
        assertEquals("ws", withId.at("/edata/formName").asText());
        assertEquals("/a/b", withoutId.at("/edata/formName").asText());
    }

    @Test
    void eachFieldIsAnEventWithoutTheLengthOfSecrets() throws Exception {
        ObjectNode event = event("{\"url\":\"/a\",\"formKey\":\"ws-form\",\"submit\":\"true\",\"fieldSummary\":["
                + "{\"fieldKey\":\"name\",\"fieldDataLength\":5,\"timeSpent\":5000},"
                + "{\"fieldKey\":\"newPassword\",\"fieldDataLength\":8,\"timeSpent\":900},"
                + "{\"fieldKey\":\"age\",\"fieldDataLength\":-1,\"timeSpent\":1}]}");
        List<ObjectNode> fields = reportFields.complete(event);

        assertEquals(List.of("e1:0", "e1:1", "e1:2"), fields.stream().map(f -> f.get("mid").asText()).toList());
        ObjectNode name = fields.get(0);
        assertEquals("FIELD", name.get("eid").asText());
        assertEquals("user-1", name.at("/actor/id").asText());
        assertEquals("ws", name.at("/edata/formName").asText());
        assertEquals(5000, name.at("/edata/timeSpent").asInt());
        assertEquals(5, name.at("/edata/fieldDataLength").asInt());
        assertFalse(fields.get(1).get("edata").has("fieldDataLength"));
        assertFalse(event.at("/edata/fieldSummary/1").has("fieldDataLength"));
        assertFalse(fields.get(2).get("edata").has("fieldDataLength"));
    }

    @Test
    void eventsWithoutDataAreLeftAsTheyAre() throws Exception {
        assertEquals(List.of(), reportFields.complete(event("null")));
        assertEquals(List.of(), reportFields.complete(event("{\"fieldSummary\":\"x\"}")));
    }
}
