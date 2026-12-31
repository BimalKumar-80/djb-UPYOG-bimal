package org.egov.pg.config;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.pg.config.scheduler.AuthHeaderInterceptor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.RestTemplate;

import javax.sql.DataSource;
import java.util.Collections;


@Configuration
public class MainConfig {


    @Bean
    public ObjectMapper objectMapper() {
        return new ObjectMapper().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    @Bean
    public JdbcTemplate template(DataSource dataSource) {
        return new JdbcTemplate(dataSource);
    }

    /** For calls to our own services: passes on the login token of the user. */
    @Bean
    @Primary
    public RestTemplate restTemplate() {
        RestTemplate restTemplate = new RestTemplate();
        // Register the Auth interceptor to all outgoing internal calls
        restTemplate.setInterceptors(Collections.singletonList(new AuthHeaderInterceptor()));
        return restTemplate;
    }

    /**
     * For calls to banks: the login token must never leave our servers. The body is buffered so that its length is sent;
     * without that Spring sends it in chunks, which not every bank server accepts.
     */
    @Bean
    public RestTemplate bankRestTemplate() {
        return new RestTemplate(new BufferingClientHttpRequestFactory(new SimpleClientHttpRequestFactory()));
    }
}
