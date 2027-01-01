package org.egov.infra.indexer.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import java.util.Map;

import org.egov.infra.indexer.util.IndexerUtils;
import org.egov.infra.indexer.web.contract.CustomJsonMapping;
import org.egov.infra.indexer.web.contract.FieldMapping;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;

class DataTransformationServiceTest {

	private final ObjectMapper mapper = new ObjectMapper();

	@Test
	void missingFieldDoesNotGetTheValueOfTheRecordBefore() throws Exception {
		DataTransformationService service = new DataTransformationService();
		ReflectionTestUtils.setField(service, "indexerUtils", new IndexerUtils());
		Object template = mapper.readValue("{\"Data\":{\"owner\":{\"name\":null},\"status\":\"\"}}", Object.class);
		CustomJsonMapping mapping = CustomJsonMapping.builder().indexMapping(template)
				.fieldMapping(List.of(
						FieldMapping.builder().injsonpath("$.name").outJsonPath("$.Data.owner.name").build(),
						FieldMapping.builder().injsonpath("$.status").outJsonPath("$.Data.status").build()))
				.build();

		String first = service.buildCustomJsonForIndex(mapping, "{\"name\":\"A\",\"status\":\"ACTIVE\"}");
		String second = service.buildCustomJsonForIndex(mapping, "{\"id\":2}");

		assertEquals(Map.of("Data", Map.of("owner", Map.of("name", "A"), "status", "ACTIVE")), mapper.readValue(first, Map.class));
		assertEquals(template, mapper.readValue(second, Object.class));
	}

	@Test
	void sampleInTheTemplateDoesNotReachTheIndex() {
		DataTransformationService service = new DataTransformationService();
		ReflectionTestUtils.setField(service, "indexerUtils", new IndexerUtils());
		CustomJsonMapping mapping = CustomJsonMapping.builder()
				.indexMapping(Map.of("Data", Map.of("slaHours", "slaHours", "source", "web")))
				.fieldMapping(List.of(FieldMapping.builder().injsonpath("$.sla").outJsonPath("$.Data.slaHours").build()))
				.build();

		String withoutSla = service.buildCustomJsonForIndex(mapping, "{\"id\":1}");

		assertNull(JsonPath.read(withoutSla, "$.Data.slaHours"));
		assertEquals("web", JsonPath.read(withoutSla, "$.Data.source"));
		assertEquals(Integer.valueOf(5), JsonPath.read(service.buildCustomJsonForIndex(mapping, "{\"sla\":5}"), "$.Data.slaHours"));
	}
}
