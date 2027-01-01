package org.egov.waterconnection.workflow;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.egov.waterconnection.config.WSConfiguration;
import org.egov.waterconnection.repository.ServiceRequestRepository;
import org.egov.waterconnection.util.EncryptionDecryptionUtil;
import org.egov.waterconnection.web.models.workflow.ProcessInstance;

class WorkflowServiceTest {

	/** Tomcat refuses a request line and headers of more than 8 KB. */
	private static final int LONGEST_ADDRESS = 8 * 1024;

	private final List<String> addresses = new ArrayList<>();
	private WorkflowService workflowService;

	@BeforeEach
	void setUp() {
		WSConfiguration config = new WSConfiguration();
		config.setWfHost("http://egov-workflow-v2:8080/");
		config.setWfProcessSearchPath("egov-workflow-v2/egov-wf/process/_search");
		ServiceRequestRepository repository = mock(ServiceRequestRepository.class);
		when(repository.fetchResult(any(StringBuilder.class), any())).thenAnswer(call -> answer(call.getArgument(0).toString()));
		EncryptionDecryptionUtil encryption = mock(EncryptionDecryptionUtil.class);
		when(encryption.encryptObject(any(), any(), any())).thenAnswer(call -> call.getArgument(0));
		when(encryption.decryptObject(any(), any(), any(), any())).thenAnswer(call -> call.getArgument(0));
		ObjectMapper mapper = new ObjectMapper().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
		workflowService = new WorkflowService();
		ReflectionTestUtils.setField(workflowService, "config", config);
		ReflectionTestUtils.setField(workflowService, "serviceRequestRepository", repository);
		ReflectionTestUtils.setField(workflowService, "mapper", mapper);
		ReflectionTestUtils.setField(workflowService, "encryptionDecryptionUtil", encryption);
	}

	@Test
	void manyApplicationsAreAskedForInGroups() {
		Map<String, ProcessInstance> found = search(applications(506));

		assertEquals(506, found.size());
		assertEquals(6, addresses.size());
		assertTrue(addresses.stream().allMatch(address -> address.length() < LONGEST_ADDRESS));
	}

	@Test
	void theWorkflowServiceIsAskedOnceForOneGroup() {
		assertEquals(100, search(applications(100)).size());
		assertEquals(1, addresses.size());
	}

	@Test
	void everyApplicationGetsItsOwnDetails() {
		Map<String, ProcessInstance> found = search(applications(250));

		found.forEach((number, instance) -> {
			assertEquals(number, instance.getBusinessId());
			assertEquals("assignee-" + number, instance.getAssignes().get(0).getUuid());
		});
	}

	@Test
	void anApplicationWithoutWorkflowIsLeftOut() {
		Map<String, ProcessInstance> found = search(new LinkedHashSet<>(Arrays.asList("APP/0001", "UNKNOWN/1")));

		assertEquals(1, found.size());
		assertNull(found.get("UNKNOWN/1"));
	}

	private Map<String, ProcessInstance> search(Set<String> numbers) {
		return workflowService.getProcessInstances(new RequestInfo(), numbers, "dl.djb", null);
	}

	private Set<String> applications(int count) {
		return IntStream.rangeClosed(1, count).mapToObj(i -> String.format("APP/DJB/2026-27/%06d", i))
				.collect(Collectors.toCollection(LinkedHashSet::new));
	}

	/** Answers like the workflow service: never more records than the limit, and none for an unknown number. */
	private Object answer(String address) {
		addresses.add(address);
		int limit = Integer.parseInt(address.replaceAll(".*[?&]limit=(\\d+).*", "$1"));
		String[] numbers = address.replaceAll(".*[?&]businessIds=([^&]*).*", "$1").split(",");
		List<Map<String, Object>> instances = Arrays.stream(numbers).filter(number -> number.startsWith("APP/")).limit(limit)
				.map(number -> Map.<String, Object>of("businessId", number, "assignes", List.of(Map.of("uuid", "assignee-" + number))))
				.collect(Collectors.toList());
		return Map.of("ProcessInstances", instances);
	}
}
