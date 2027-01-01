package org.egov.infra.indexer.bulkindexer;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.egov.infra.indexer.util.IndexerUtils;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

@ExtendWith(MockitoExtension.class)
class BulkIndexerTest {

	private static final String URL = "https://es:9200/water-services/_bulk";

	@Mock
	private RestTemplate restTemplate;

	@Mock
	private IndexerUtils indexerUtils;

	@InjectMocks
	private BulkIndexer bulkIndexer;

	@BeforeEach
	void setUp() {
		ReflectionTestUtils.setField(bulkIndexer, "pollInterval", 0L);
		when(indexerUtils.getESEncodedCredentials()).thenReturn("Basic x");
	}

	@Test
	void recordIsSentAgainUntilESIsBack() throws Exception {
		when(restTemplate.postForObject(eq(URL), any(), eq(Map.class)))
				.thenThrow(new ResourceAccessException("Connection refused"))
				.thenThrow(HttpServerErrorException.create(HttpStatus.SERVICE_UNAVAILABLE, "", null, null, null))
				.thenThrow(HttpClientErrorException.create(HttpStatus.TOO_MANY_REQUESTS, "", null, null, null))
				.thenReturn(Map.of("errors", false));

		bulkIndexer.indexJsonOntoES(URL, "{}", null);

		verify(restTemplate, times(4)).postForObject(eq(URL), any(), eq(Map.class));
	}

	@Test
	void recordRefusedByESIsNotSentAgain() throws Exception {
		when(restTemplate.postForObject(eq(URL), any(), eq(Map.class)))
				.thenThrow(HttpClientErrorException.create(HttpStatus.BAD_REQUEST, "", null, null, null));

		bulkIndexer.indexJsonOntoES(URL, "{}", null);

		verify(restTemplate, times(1)).postForObject(eq(URL), any(), eq(Map.class));
	}
}
