package org.egov.pg.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class UtilsTest {

    @Test
    void aWebAddressIsKeptAsItIs() {
        String address = "https://djb.example/success/WS/WS%2F1?propertyId=WS%2F1";
        assertEquals(address, Utils.webAddress(address).build().toUriString());
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "not a url", "/success", "//djb.example/", "https:///success", "javascript:alert(1)",
            "ftp://djb.example/", "data:text/html,x"})
    void anythingElseIsRefused(String address) {
        assertThrows(IllegalArgumentException.class, () -> Utils.webAddress(address));
    }
}
