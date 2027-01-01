package org.egov.telemetry.receiver;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.TextNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Page addresses are kept in full, but the login code or token in them would let a reader of the search data
 * sign in as the user, so only the value of those parameters is removed.
 */
@Component
public class SecretRemover {

    private final Pattern secrets;

    public SecretRemover(@Value("${telemetry.url.secret.parameters}") String parameters) {
        String names = Arrays.stream(parameters.split(",")).map(String::trim).filter(name -> !name.isEmpty())
                .map(Pattern::quote).collect(Collectors.joining("|"));
        secrets = Pattern.compile("([?&#;](?:" + names + ")=)[^&#;\\s]*", Pattern.CASE_INSENSITIVE);
    }

    public void clean(JsonNode node) {
        if (node instanceof ObjectNode) {
            List<Map.Entry<String, JsonNode>> fields = new ArrayList<>(node.properties());
            for (Map.Entry<String, JsonNode> field : fields) {
                if (field.getValue().isTextual())
                    ((ObjectNode) node).set(field.getKey(), clean(field.getValue().asText()));
                else
                    clean(field.getValue());
            }
        } else if (node instanceof ArrayNode) {
            for (int i = 0; i < node.size(); i++) {
                if (node.get(i).isTextual())
                    ((ArrayNode) node).set(i, clean(node.get(i).asText()));
                else
                    clean(node.get(i));
            }
        }
    }

    private TextNode clean(String text) {
        return TextNode.valueOf(secrets.matcher(text).replaceAll("$1removed"));
    }
}
