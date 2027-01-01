package org.egov.inbox.service;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

/**
 * Days left for a water or sewerage application. Null means the record does not say enough to tell.
 */
@Component
public class SlaCalculator {

	private static final double DAY = 24 * 60 * 60 * 1000;

	/** Days left for the whole application, counted from the day it was made */
	public Long daysLeftForService(Map<String, Long> businessServiceSlaMap, Map<String, Object> record) {
		if (record == null || !(record.get("additionalDetails") instanceof Map<?, ?> additionalDetails)
				|| !(additionalDetails.get("appCreatedDate") instanceof Number createdTime)
				|| !(latestHistory(record) instanceof Map<?, ?> history)) {
			return null;
		}
		Long businessServiceSla = businessServiceSlaMap.get(history.get("businessService"));
		if (businessServiceSla == null)
			return null;
		return Math.round(remaining(businessServiceSla, createdTime) / DAY);
	}

	/** Days left in the present state, counted from the last change. Part of a day counts as a day */
	public Long daysLeftForState(Map<String, Map<String, Long>> stateSlaMap, Map<String, Object> record) {
		if (record == null || !(latestHistory(record) instanceof Map<?, ?> history)
				|| !(history.get("auditDetails") instanceof Map<?, ?> auditDetails)
				|| !(auditDetails.get("lastModifiedTime") instanceof Number lastModifiedTime)) {
			return null;
		}
		Long stateSla = stateSla(stateSlaMap, history);
		if (stateSla == null)
			return null;
		long remaining = remaining(stateSla, lastModifiedTime);
		return (long) (remaining > 0 ? Math.ceil(remaining / DAY) : Math.floor(remaining / DAY));
	}

	/** The time written in the record, else the one of the workflow */
	private static Long stateSla(Map<String, Map<String, Long>> stateSlaMap, Map<?, ?> history) {
		if (history.get("stateSla") instanceof Number own)
			return own.longValue();
		if (history.get("businessService") instanceof String businessService
				&& history.get("state") instanceof Map<?, ?> state && state.get("state") instanceof String name)
			return stateSlaMap.getOrDefault(businessService, Collections.emptyMap()).get(name);
		return null;
	}

	private static Object latestHistory(Map<String, Object> record) {
		return record.get("history") instanceof List<?> history && !history.isEmpty() ? history.get(0) : null;
	}

	private static long remaining(long sla, Number since) {
		return sla - (System.currentTimeMillis() - since.longValue());
	}
}
