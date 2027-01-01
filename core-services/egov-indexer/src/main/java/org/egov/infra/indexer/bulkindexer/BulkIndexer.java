package org.egov.infra.indexer.bulkindexer;

import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.egov.infra.indexer.util.IndexerUtils;
import org.egov.infra.indexer.web.contract.Index;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import org.springframework.http.HttpMethod;

import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class BulkIndexer {

	@Autowired
	private RestTemplate restTemplate;

	@Autowired
	private IndexerUtils indexerUtils;

	@Value("${elasticsearch.poll.interval.seconds}")
	private Long pollInterval;

	/**
	 * Method that makes a REST API call to /_bulk API of the ES. In case the ES
	 * cluster is down, the record is sent again until ES is back up. The listener
	 * waits meanwhile, so the stacked up records stay in the queue and are
	 * processed afterwards.
	 * 
	 * @param url
	 * @param indexJson
	 * @param index
	 * @throws Exception
	 */
	public void indexJsonOntoES(String url, String indexJson, Index index) throws Exception {
		while (!postToES(url, indexJson)) {
			TimeUnit.SECONDS.sleep(pollInterval);
		}
	}

	/**
	 * Sends the record to ES once.
	 * 
	 * @param url
	 * @param indexJson
	 * @return false if ES is down and the record has to be sent again
	 */
	private boolean postToES(String url, String indexJson) {
		ObjectMapper mapper = new ObjectMapper();
		try {
			log.debug("Record being indexed: " + indexJson);
			final HttpHeaders headers = new HttpHeaders();
			headers.setContentType(MediaType.APPLICATION_JSON_UTF8);
			headers.add("Authorization", indexerUtils.getESEncodedCredentials());
			final HttpEntity<String> entity = new HttpEntity<>(indexJson, headers);
			Object response = restTemplate.postForObject(url, entity, Map.class);
			if (url.contains("_bulk")) {
				if (JsonPath.read(mapper.writeValueAsString(response), "$.errors").equals(true)) {
					log.info("Indexing FAILED!!!!");
					log.info("Response from ES: " + response);
				}
			}
		} catch (final ResourceAccessException | HttpServerErrorException.ServiceUnavailable
				| HttpClientErrorException.TooManyRequests e) {
			log.error("ES is DOWN, the kafka listener waits: " + e.getMessage());
			return false;
		} catch (Exception e) {
			log.error("Exception while trying to index to ES. Note: ES is not Down.", e);
		}
		return true;
	}

	/**
	 * A common method to make API called ES for data retrieval, it can be used to
	 * get data from ES, modify settings of an index etc
	 * 
	 * @param url
	 * @param body
	 * @param httpMethod
	 * @return
	 */
	public Object getESResponse(String url, Object body, String httpMethod) {
		Object response = null;
		if (null != body) {
			final HttpHeaders headers = new HttpHeaders();
			headers.add("Authorization", indexerUtils.getESEncodedCredentials());
			final HttpEntity<Object> entity = new HttpEntity<>(body, headers);
			if (httpMethod.equals("POST")) {
				try {
					response = restTemplate.postForObject(url, entity, Map.class);
				} catch (Exception e) {
					log.error("POST: Exception while fetching from es: " + e);
				}
			} else if (httpMethod.equals("PUT")) {
				try {
					restTemplate.put(url, entity);
					response = "OK";
				} catch (Exception e) {
					log.error("PUT: Exception while updating settings on es: " + e);
				}
			}
		} else {
			try {
				final HttpHeaders headers = new HttpHeaders();
				headers.add("Authorization", indexerUtils.getESEncodedCredentials());
				final HttpEntity entity = new HttpEntity(headers);
				response = restTemplate.exchange(url, HttpMethod.GET, entity, Map.class);
			} catch (Exception e) {
				log.error("GET: Exception while fetching from es: " + e);
			}
		}
		return response;
	}

}
