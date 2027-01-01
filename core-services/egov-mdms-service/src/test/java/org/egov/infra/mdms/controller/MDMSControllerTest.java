package org.egov.infra.mdms.controller;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;

import org.egov.infra.mdms.service.MDMSService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

@ExtendWith(OutputCaptureExtension.class)
class MDMSControllerTest {

    private static final String REQUEST = "{\"RequestInfo\":{\"authToken\":\"secret-token\",\"userInfo\":{\"userName\":\"some-user\"}},"
            + "\"MdmsCriteria\":{\"tenantId\":\"dl\",\"moduleDetails\":[{\"moduleName\":\"tenant\",\"masterDetails\":[{\"name\":\"tenants\"}]}]}}";

    @Test
    void logsWhatIsAskedForButNotTheUser(CapturedOutput output) throws Exception {
        MDMSService service = mock(MDMSService.class);
        when(service.searchMaster(any())).thenReturn(Collections.emptyMap());
        MDMSController controller = new MDMSController();
        ReflectionTestUtils.setField(controller, "mdmsService", service);

        MockMvcBuilders.standaloneSetup(controller).build()
                .perform(post("/v1/_search").contentType(MediaType.APPLICATION_JSON).content(REQUEST))
                .andExpect(status().isOk());

        assertTrue(output.getAll().contains("tenantId=dl") && output.getAll().contains("tenants"));
        assertFalse(output.getAll().contains("secret-token"));
        assertFalse(output.getAll().contains("some-user"));
    }
}
