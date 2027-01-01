package org.egov.inbox.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

class SlaCalculatorTest {

	private static final long DAY = 24L * 60 * 60 * 1000;
	private static final long TWO_AND_A_QUARTER_DAYS_AGO = System.currentTimeMillis() - 9 * DAY / 4;

	private final SlaCalculator calculator = new SlaCalculator();

	@Test
	void daysLeftForTheApplication() {
		assertEquals(3, calculator.daysLeftForService(Map.of("NewWS1", 5 * DAY), record(Map.of())));
		assertNull(calculator.daysLeftForService(Map.of("OTHER", 5 * DAY), record(Map.of())));
		assertNull(calculator.daysLeftForService(Map.of("NewWS1", 5 * DAY), null));
		assertNull(calculator.daysLeftForService(Map.of("NewWS1", 5 * DAY), Map.of("history", List.of())));
	}

	@Test
	void daysLeftInTheStateCountAPartOfADayAsADay() {
		Map<String, Map<String, Long>> limits = Map.of("NewWS1", Map.of("PENDING", 5 * DAY, "LATE", DAY));
		assertEquals(3, calculator.daysLeftForState(limits, record(Map.of("state", "PENDING"))));
		assertEquals(-2, calculator.daysLeftForState(limits, record(Map.of("state", "LATE"))));
		assertNull(calculator.daysLeftForState(limits, record(Map.of("state", "UNKNOWN"))));
		assertNull(calculator.daysLeftForState(limits, record(Map.of())));
		assertNull(calculator.daysLeftForState(limits, null));
	}

	private static Map<String, Object> record(Map<String, Object> state) {
		return Map.of("additionalDetails", Map.of("appCreatedDate", TWO_AND_A_QUARTER_DAYS_AGO), "history",
				List.of(Map.of("businessService", "NewWS1", "state", state, "auditDetails",
						Map.of("lastModifiedTime", TWO_AND_A_QUARTER_DAYS_AGO))));
	}
}
