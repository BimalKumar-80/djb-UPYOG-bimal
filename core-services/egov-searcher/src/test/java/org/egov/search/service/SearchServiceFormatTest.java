package org.egov.search.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.egov.SearchApplicationRunnerImpl;
import org.egov.common.contract.response.ResponseInfo;
import org.egov.encryption.EncryptionService;
import org.egov.search.model.Definition;
import org.egov.search.model.Output;
import org.egov.search.model.SearchRequest;
import org.egov.search.repository.SearchRepository;
import org.egov.search.utils.ResponseInfoFactory;
import org.egov.search.utils.SearchReqValidator;
import org.egov.search.utils.SearchUtils;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import com.fasterxml.jackson.databind.ObjectMapper;

@ExtendWith(MockitoExtension.class)
class SearchServiceFormatTest {

	@Mock
	private SearchRepository searchRepository;
	@Mock
	private SearchReqValidator searchReqValidator;
	@Mock
	private SearchApplicationRunnerImpl runner;
	@Mock
	private ResponseInfoFactory responseInfoFactory;
	@Mock
	private SearchUtils searchUtils;
	@Mock
	private EncryptionService encryptionService;
	@Spy
	private ObjectMapper mapper = new ObjectMapper();
	@InjectMocks
	private SearchService searchService;

	@Test
	void resultIsNotWrittenIntoTheConfiguredFormat() throws Exception {
		Object configuredFormat = mapper.readValue("{\"ResponseInfo\": {}, \"Bills\": []}", Object.class);
		Definition definition = new Definition();
		definition.setOutput(new Output(configuredFormat, "$.Bills", "$.ResponseInfo"));
		when(searchUtils.getSearchDefinition(any(), any(), any())).thenReturn(definition);
		when(searchRepository.fetchData(any(), any())).thenReturn(Collections.singletonList("{\"id\": \"B-1\"}"));
		when(responseInfoFactory.createResponseInfoFromRequestInfo(any(), any())).thenReturn(new ResponseInfo());

		String result = (String) searchService.searchData(new SearchRequest(), "bill", "search");

		assertEquals("B-1", mapper.readTree(result).at("/Bills/0/id").asText());
		assertEquals("{\"ResponseInfo\":{},\"Bills\":[]}", mapper.writeValueAsString(configuredFormat));
	}
}
