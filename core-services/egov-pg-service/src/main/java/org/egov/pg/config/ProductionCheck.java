package org.egov.pg.config;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;

import org.springframework.core.env.Environment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;
import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;

/**
 * Stops the service from starting in production with test payments switched on, because a test payment gives a
 * receipt without any money being paid. Does nothing unless pg.production is true.
 */
@Slf4j
@Component
public class ProductionCheck {

    private static final String[] NTTDATA_KEYS = {"nttdata.merchant.password", "nttdata.merchant.hash.key",
            "nttdata.merchant.request.key", "nttdata.merchant.response.key"};

    public ProductionCheck(Environment environment) throws IOException {
        if (!environment.getProperty("pg.production", Boolean.class, false))
            return;
        List<String> problems = new ArrayList<>();
        if (environment.getProperty("npci.sandbox", Boolean.class, false))
            problems.add("npci.sandbox must be false");
        if (environment.getProperty("nttdata.active", Boolean.class, false)) {
            // The defaults shipped with the service are the test values
            Properties testValues = PropertiesLoaderUtils.loadProperties(new ClassPathResource("application.properties"));
            for (String key : NTTDATA_KEYS) {
                String value = environment.getProperty(key, "").trim();
                if (value.isEmpty() || value.equals(testValues.getProperty(key, "").trim()))
                    problems.add(key + " is empty or still the test value");
            }
        }
        if (!problems.isEmpty())
            throw new IllegalStateException("Not starting in production: " + String.join("; ", problems));
        log.info("Production check passed");
    }
}
