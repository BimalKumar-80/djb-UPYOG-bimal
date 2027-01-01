package org.egov.filestore.web.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.filestore.domain.service.StorageService;
import org.egov.filestore.utils.StorageUtil;
import org.egov.filestore.web.contract.ResponseFactory;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class UploadUserTest {

	private static final String FORGED = "{\"userInfo\":{\"uuid\":\"forged\"}}";

	@Test
	void userComesFromTheGatewayHeader() {
		assertEquals("7f3c-1", savedUser(FORGED, "{\"uuid\":\"7f3c-1\"}").getUuid());
	}

	@Test
	void userWrittenByTheCallerIsNotUsed() {
		assertNull(savedUser(FORGED, null));
	}

	@Test
	void unreadableHeaderDoesNotStopTheUpload() {
		assertNull(savedUser(null, "{x"));
		assertNull(savedUser("null", null));
	}

	private User savedUser(String requestInfo, String userInfoHeader) {
		ObjectMapper mapper = new ObjectMapper().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
		StorageService service = mock(StorageService.class);
		new StorageController(service, mock(ResponseFactory.class), new StorageUtil(mapper))
				.storeFiles(null, "dl.djb", "property", null, requestInfo, userInfoHeader);
		ArgumentCaptor<RequestInfo> saved = ArgumentCaptor.forClass(RequestInfo.class);
		verify(service).save(any(), any(), any(), any(), saved.capture());
		return saved.getValue().getUserInfo();
	}
}
