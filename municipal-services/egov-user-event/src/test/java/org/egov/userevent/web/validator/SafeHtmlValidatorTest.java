package org.egov.userevent.web.validator;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.egov.userevent.web.contract.Event;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;

class SafeHtmlValidatorTest {

    private final SafeHtmlValidator check = new SafeHtmlValidator();

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "dl.djb", "WS/2026-27/000123", "Water & Sewerage Bill", "1 < 2", "जल बिल", "<b>Bill</b>"})
    void ordinaryTextIsAccepted(String text) {
        assertTrue(check.isValid(text, null));
    }

    @ParameterizedTest
    @ValueSource(strings = {"<script>alert(1)</script>", "x<img src=x onerror=alert(1)>", "<b onclick=\"x()\">a</b>",
            "<a href=\"javascript:alert(1)\">a</a>", "<iframe src=\"https://other.example\"></iframe>", "<!-- note -->"})
    void scriptsAreRefused(String text) {
        assertFalse(check.isValid(text, null));
    }

    @Test
    void everyCheckedFieldOfAnEventIsRefused() {
        String bad = "<script>x</script>";
        Event event = Event.builder().tenantId(bad).id(bad).referenceId(bad).eventType(bad).eventCategory(bad).name(bad)
                .description(bad).postedBy(bad).build();
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            List<String> refused = factory.getValidator().validate(event).stream()
                    .filter(problem -> problem.getMessage().equals("may have unsafe html content"))
                    .map(problem -> problem.getPropertyPath().toString()).sorted().toList();
            assertTrue(refused.equals(List.of("description", "eventCategory", "eventType", "id", "name", "postedBy",
                    "referenceId", "tenantId")), refused.toString());
        }
    }
}
