package org.egov.telemetry.receiver;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Adds what the reports need to an event: the page without its numbers, a name for every form, and one event per field.
 */
@Component
public class ReportFields {

    static final String FIELD_EVENT = "FIELD";
    private static final String FORM_SUFFIX = "-form";
    private static final String FORM_WITHOUT_ID = "FormKeyNotSpecified" + FORM_SUFFIX;
    private static final Pattern ORIGIN = Pattern.compile("^[a-zA-Z][a-zA-Z0-9+.-]*://[^/?#]*");
    private static final Pattern NUMBER = Pattern.compile("\\d{3,}|^\\d+$");

    private final Pattern secretFields;

    public ReportFields(@Value("${telemetry.secret.fields}") String names) {
        secretFields = Pattern.compile(Arrays.stream(names.split(",")).map(String::trim).filter(n -> !n.isEmpty())
                .map(Pattern::quote).collect(Collectors.joining("|")), Pattern.CASE_INSENSITIVE);
    }

    /**
     * @return the events of the single fields, empty if the event is not the summary of a form
     */
    public List<ObjectNode> complete(ObjectNode event) {
        if (!(event.get("edata") instanceof ObjectNode))
            return Collections.emptyList();
        ObjectNode edata = (ObjectNode) event.get("edata");

        if (edata.path("url").isTextual())
            edata.put("path", getPath(edata.get("url").asText()));
        if (edata.path("formKey").isTextual())
            edata.put("formName", getFormName(edata));

        List<ObjectNode> fieldEvents = new ArrayList<>();
        for (JsonNode field : edata.path("fieldSummary"))
            if (field instanceof ObjectNode) {
                removeSecretLength((ObjectNode) field);
                fieldEvents.add(toEvent(event, edata, (ObjectNode) field, fieldEvents.size()));
            }
        return fieldEvents;
    }

    private String getPath(String url) {
        String path = ORIGIN.matcher(url).replaceFirst("").split("[?#]", 2)[0];
        String shared = Arrays.stream(path.split("/")).map(part -> NUMBER.matcher(part).find() ? ":id" : part)
                .collect(Collectors.joining("/"));
        return shared.isEmpty() ? "/" : shared;
    }

    private String getFormName(ObjectNode edata) {
        String formKey = edata.get("formKey").asText();
        if (FORM_WITHOUT_ID.equals(formKey))
            return edata.path("path").asText(formKey);
        return formKey.endsWith(FORM_SUFFIX) ? formKey.substring(0, formKey.length() - FORM_SUFFIX.length()) : formKey;
    }

    private void removeSecretLength(ObjectNode field) {
        boolean unknown = field.path("fieldDataLength").asInt(0) < 0;
        if (unknown || secretFields.matcher(field.path("fieldKey").asText()).find())
            field.remove("fieldDataLength");
    }

    /**
     * The id is made from the id of the form event, so a message that is sent twice does not count twice.
     */
    private ObjectNode toEvent(ObjectNode event, ObjectNode edata, ObjectNode field, int number) {
        ObjectNode fieldEvent = event.deepCopy();
        fieldEvent.put("eid", FIELD_EVENT);
        fieldEvent.put("mid", event.get("mid").asText() + ":" + number);
        ObjectNode data = field.deepCopy();
        data.put("type", "field");
        for (String name : List.of("path", "formName", "submit", "cityId"))
            if (edata.has(name))
                data.set(name, edata.get(name));
        fieldEvent.set("edata", data);
        return fieldEvent;
    }
}
