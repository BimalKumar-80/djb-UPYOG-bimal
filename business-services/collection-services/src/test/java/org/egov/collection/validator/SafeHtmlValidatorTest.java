package org.egov.collection.validator;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.egov.collection.model.Payment;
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
    void everyCheckedFieldOfAPaymentIsRefused() {
        String bad = "<script>x</script>";
        Payment payment = Payment.builder().transactionNumber(bad).instrumentNumber(bad).ifscCode(bad)
                .mobileNumber(bad).payerName(bad).payerAddress(bad).payerEmail(bad).payerId(bad).fileStoreId(bad).build();
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            List<String> refused = factory.getValidator().validate(payment).stream()
                    .filter(problem -> problem.getMessage().equals("may have unsafe html content"))
                    .map(problem -> problem.getPropertyPath().toString()).sorted().toList();
            assertEquals(List.of("fileStoreId", "ifscCode", "instrumentNumber", "mobileNumber", "payerAddress",
                    "payerEmail", "payerId", "payerName", "transactionNumber"), refused);
        }
    }
}
