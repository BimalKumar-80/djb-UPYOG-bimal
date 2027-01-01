package org.egov.web.controllers;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.service.ApportionService;
import org.egov.util.ResponseInfoFactory;
import org.egov.web.models.ApportionRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
* API tests for ApportionController
*/
public class ApportionControllerTest {

    private final ApportionService apportionService = mock(ApportionService.class);

    private MockMvc mockMvc;

    @BeforeEach
    public void setUp() {
        ApportionController controller = new ApportionController(new ObjectMapper(), apportionService);
        ReflectionTestUtils.setField(controller, "responseInfoFactory", new ResponseInfoFactory());
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    public void apportionPostSuccess() throws Exception {
        when(apportionService.apportionBills(any())).thenAnswer(call -> call.getArgument(0, ApportionRequest.class).getBills());
        mockMvc.perform(post("/v1/_apportion").contentType(MediaType.APPLICATION_JSON)
                .content("{\"tenantId\":\"dl.djb\",\"Bills\":[{\"id\":\"b1\",\"isAdvanceAllowed\":true,\"amountPaid\":100}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tenantId").value("dl.djb"))
                .andExpect(jsonPath("$.Bills[0].id").value("b1"));
    }

    @Test
    public void billWithoutPaidAmountIsRefused() throws Exception {
        mockMvc.perform(post("/v1/_apportion").contentType(MediaType.APPLICATION_JSON)
                .content("{\"tenantId\":\"dl.djb\",\"Bills\":[{\"id\":\"b1\",\"isAdvanceAllowed\":true}]}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(apportionService);
    }
}
