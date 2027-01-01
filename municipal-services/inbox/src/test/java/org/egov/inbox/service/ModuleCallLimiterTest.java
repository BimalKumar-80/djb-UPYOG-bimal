package org.egov.inbox.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.ResourceAccessException;

class ModuleCallLimiterTest {

	private final ModuleCallLimiter limiter = new ModuleCallLimiter(1);

	@Test
	void fullModuleIsRefusedAndOthersGoOn() {
		limiter.call("PT", () -> {
			assertEquals("MODULE_NOT_ANSWERING",
					assertThrows(CustomException.class, () -> limiter.call("PT", () -> 1)).getCode());
			assertEquals(2, limiter.call("tl-services", () -> 2));
			assertEquals(3, limiter.call(null, () -> 3));
			return null;
		});
		assertEquals(4, limiter.call("PT", () -> 4));
	}

	@Test
	void modulesOfOneServiceShareTheLimit() {
		limiter.call("request-service.water_tanker", () -> assertThrows(CustomException.class,
				() -> limiter.call("request-service.mobile_toilet", () -> 1)));
	}

	@Test
	void failedRequestGivesItsPlaceBack() {
		assertThrows(IllegalStateException.class, () -> limiter.call("PT", () -> {
			throw new IllegalStateException();
		}));
		assertEquals("MODULE_NOT_ANSWERING", assertThrows(CustomException.class, () -> limiter.call("PT", () -> {
			throw new ResourceAccessException("timed out");
		})).getCode());
		assertEquals(1, limiter.call("PT", () -> 1));
	}
}
