package org.egov.telemetry.retention;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.egov.telemetry.config.AppProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;

/**
 * Deletes events older than the configured number of days from the search data.
 */
@Slf4j
@Service
public class TelemetryRetentionService {

    @Autowired
    @Qualifier("elasticsearchRestTemplate")
    private RestTemplate restTemplate;

    @Autowired
    private AppProperties appProperties;

    @Scheduled(cron = "${telemetry.retention.cron}", zone = "${app.timezone}")
    public void deleteOldEvents() {
        int days = appProperties.getRetentionDays();
        if (days < 1) {
            log.warn("Old telemetry events are not deleted, telemetry.retention.days is {}", days);
            return;
        }
        long limit = Instant.now().minus(Duration.ofDays(days)).toEpochMilli();
        Map<String, Object> query = Map.of("query", Map.of("range", Map.of("ets", Map.of("lt", limit))));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (!appProperties.getEsUsername().isEmpty())
            headers.setBasicAuth(appProperties.getEsUsername(), appProperties.getEsPassword());
        String url = appProperties.getEsHost() + "/" + appProperties.getEsIndex()
                + "/_delete_by_query?conflicts=proceed&ignore_unavailable=true&wait_for_completion=false";
        try {
            JsonNode response = restTemplate.postForObject(url, new HttpEntity<>(query, headers), JsonNode.class);
            log.info("Deletion of telemetry events older than {} days started: {}", days, response);
        } catch (Exception e) {
            log.error("Could not delete telemetry events older than {} days: {}", days, e.getMessage());
        }
    }
}
