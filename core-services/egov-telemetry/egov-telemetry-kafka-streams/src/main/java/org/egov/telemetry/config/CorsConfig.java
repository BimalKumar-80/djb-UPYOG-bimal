package org.egov.telemetry.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Other websites may send events only when they are named in the settings.
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    @Autowired
    private AppProperties appProperties;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = appProperties.getAllowedOrigins();
        if (origins.length > 0)
            registry.addMapping("/v1/telemetry").allowedOrigins(origins).allowedMethods("POST");
    }
}
