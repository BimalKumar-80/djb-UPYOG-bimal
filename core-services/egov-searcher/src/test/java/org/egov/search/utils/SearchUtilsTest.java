package org.egov.search.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.HashMap;
import java.util.Map;

import org.egov.search.model.Pagination;
import org.egov.search.model.SearchRequest;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

class SearchUtilsTest {

	private final SearchUtils searchUtils = new SearchUtils();

	@BeforeEach
	void setUp() {
		ReflectionTestUtils.setField(searchUtils, "mapper", new ObjectMapper());
		ReflectionTestUtils.setField(searchUtils, "defaultPageSize", "4000");
		ReflectionTestUtils.setField(searchUtils, "defaultOffset", "0");
	}

	@Test
	void wholeNumbersAreUsed() {
		assertEquals(" LIMIT 10 OFFSET 20", paginationClause(10, 20));
		assertEquals(" LIMIT 10 OFFSET 20", paginationClause("10", "20"));
	}

	@Test
	void defaultsAreUsedForEmptyValues() {
		assertEquals(" LIMIT 4000 OFFSET 0", paginationClause(null, null));
		assertEquals(" LIMIT 4000 OFFSET 0", paginationClause("", ""));
	}

	@Test
	void queryTextIsRefused() {
		assertThrows(CustomException.class, () -> paginationClause("(select 1)", 0));
		assertThrows(CustomException.class, () -> paginationClause(10, "0; select 1"));
	}

	private String paginationClause(Object noOfRecords, Object offset) {
		Map<String, Object> searchCriteria = new HashMap<>();
		searchCriteria.put("noOfRecords", noOfRecords);
		searchCriteria.put("offset", offset);
		SearchRequest searchRequest = new SearchRequest();
		searchRequest.setSearchCriteria(searchCriteria);
		Pagination pagination = new Pagination();
		pagination.setNoOfRecords("$.searchCriteria.noOfRecords");
		pagination.setOffset("$.searchCriteria.offset");
		return searchUtils.getPaginationClause(searchRequest, pagination);
	}
}
