package org.egov.pg.config;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.util.Properties;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;
import org.springframework.mock.env.MockEnvironment;

class ProductionCheckTest {

    private final MockEnvironment settings = new MockEnvironment();
    private Properties shipped;

    @BeforeEach
    void startWithTheShippedSettings() throws IOException {
        shipped = PropertiesLoaderUtils.loadProperties(new ClassPathResource("application.properties"));
        shipped.stringPropertyNames().stream().filter(name -> !shipped.getProperty(name).contains("${"))
                .forEach(name -> settings.setProperty(name, shipped.getProperty(name)));
    }

    private void useRealSettings() {
        settings.withProperty("pg.production", "true").withProperty("npci.sandbox", "false")
                .withProperty("nttdata.merchant.password", "real-1").withProperty("nttdata.merchant.hash.key", "real-2")
                .withProperty("nttdata.merchant.request.key", "real-3")
                .withProperty("nttdata.merchant.response.key", "real-4");
    }

    private String refusal() {
        return assertThrows(IllegalStateException.class, () -> new ProductionCheck(settings)).getMessage();
    }

    @Test
    void theShippedSettingsStartOutsideProduction() {
        assertDoesNotThrow(() -> new ProductionCheck(settings));
    }

    @Test
    void realSettingsStartInProduction() {
        useRealSettings();
        assertDoesNotThrow(() -> new ProductionCheck(settings));
    }

    @ParameterizedTest
    @ValueSource(strings = {"true", "TRUE", "yes", "on", "1"})
    void testModeIsRefusedInProduction(String value) {
        useRealSettings();
        settings.setProperty("npci.sandbox", value);
        assertEquals("Not starting in production: npci.sandbox must be false", refusal());
    }

    @ParameterizedTest
    @ValueSource(strings = {"nttdata.merchant.password", "nttdata.merchant.hash.key", "nttdata.merchant.request.key",
            "nttdata.merchant.response.key"})
    void eachTestKeyIsRefusedInProductionAndNeverShown(String key) {
        useRealSettings();
        settings.setProperty(key, shipped.getProperty(key));
        String message = refusal();
        assertTrue(message.contains(key));
        assertFalse(message.contains(shipped.getProperty(key)));
    }

    @Test
    void testKeysDoNotMatterWhenNttdataIsOff() {
        settings.withProperty("pg.production", "true").withProperty("npci.sandbox", "false")
                .withProperty("nttdata.active", "false");
        assertDoesNotThrow(() -> new ProductionCheck(settings));
    }

    @Test
    void everyProblemIsListedTogether() {
        settings.setProperty("pg.production", "true");
        assertEquals(5, refusal().split(";").length);
    }
}
