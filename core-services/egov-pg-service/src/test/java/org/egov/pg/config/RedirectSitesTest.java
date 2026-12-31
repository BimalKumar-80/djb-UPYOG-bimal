package org.egov.pg.config;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class RedirectSitesTest {

    private final RedirectSites blocking = new RedirectSites(" djb.example , localhost", true);

    @ParameterizedTest
    @ValueSource(strings = {"https://djb.example/digit-ui/citizen/payment/success/WS/WS%2F1/dl?propertyId=1",
            "https://DJB.example", "https://djb.example:8443/x", "http://localhost:3000/digit-ui"})
    void allowedSites(String address) {
        assertTrue(blocking.accepts(address));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "https://other.example/", "http://djb.example/", "https://djb.example.other.example/",
            "https://otherdjb.example/", "https://djb.example@other.example/", "https://other.example\\@djb.example/",
            "//djb.example/", "javascript:alert(1)//https://djb.example/", " https://djb.example/", "/digit-ui"})
    void refusedSites(String address) {
        assertFalse(blocking.accepts(address));
    }

    @Test
    void anUnknownSiteIsOnlyLoggedUntilBlockingIsOn() {
        assertTrue(new RedirectSites("", false).accepts("https://other.example/"));
    }
}
