package org.upyog.rs.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.HashMap;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.upyog.rs.config.RequestServiceConfiguration;
import org.upyog.rs.repository.RequestServiceRepository;
import org.upyog.rs.repository.ServiceRequestRepository;
import org.upyog.rs.service.impl.MobileToiletServiceImpl;
import org.upyog.rs.service.impl.WaterTankerServiceImpl;
import org.upyog.rs.web.models.workflow.State;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

import digit.models.coremodels.PaymentRequest;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PaymentServiceTest {

	@Spy
	private ObjectMapper mapper = new ObjectMapper().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
	@Mock
	private RequestServiceConfiguration configs;
	@Mock
	private ServiceRequestRepository serviceRequestRepository;
	@Mock
	private RequestServiceRepository repo;
	@Mock
	private WorkflowService workflowService;
	@Mock
	private WaterTankerServiceImpl waterTankerService;
	@Mock
	private MobileToiletServiceImpl mobileToiletService;
	@InjectMocks
	private PaymentService paymentService;

	@BeforeEach
	void setUp() {
		when(configs.getWtModuleName()).thenReturn("request-service.water_tanker");
		when(configs.getMtModuleName()).thenReturn("request-service.mobile_toilet");
		when(configs.getBusinessServiceName()).thenReturn("watertanker");
		State state = new State();
		state.setApplicationStatus("ASSIGN_VENDOR");
		when(workflowService.updateWorkflowStatus(any(), isNull())).thenReturn(state);
	}

	private HashMap<String, Object> payment(String businessService, String consumerCode) throws Exception {
		return mapper.readValue("{\"Payment\":{\"tenantId\":\"dl.djb\",\"paymentDetails\":[{\"businessService\":\"" + businessService
				+ "\",\"bill\":{\"consumerCode\":\"" + consumerCode + "\"}}]}}", new TypeReference<>() {});
	}

	@ParameterizedTest
	@ValueSource(strings = { "watertanker", "request-service.water_tanker" })
	void paidTankerBookingMovesOn(String businessService) throws Exception {
		paymentService.process(payment(businessService, "WT-DJB-000001"), "payments");

		verify(waterTankerService).updateWaterTankerBooking(any(PaymentRequest.class), eq("ASSIGN_VENDOR"));
	}

	@Test
	void paymentOfAnotherServiceIsLeftAlone() throws Exception {
		paymentService.process(payment("WS.ONE_TIME_FEE", "WS_AP/DJB/2026-27/000001"), "payments");

		verify(workflowService, never()).updateWorkflowStatus(any(), any());
		verify(waterTankerService, never()).updateWaterTankerBooking(any(PaymentRequest.class), any());
	}
}
