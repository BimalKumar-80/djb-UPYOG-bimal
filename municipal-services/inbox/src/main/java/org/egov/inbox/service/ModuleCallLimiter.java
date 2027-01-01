package org.egov.inbox.service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

import org.egov.inbox.web.model.InboxSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;

import lombok.extern.slf4j.Slf4j;

/**
 * Keeps a module that hangs from using all request threads: each module has its own share of them. When the share is
 * used up, a further request for that module is refused at once, and the other modules and the health check go on.
 */
@Component
@Slf4j
public class ModuleCallLimiter {

	private final int maxRunning;

	/** Requests running now, by module. A module without a running request has no entry */
	private final Map<String, Integer> running = new ConcurrentHashMap<>();

	public ModuleCallLimiter(@Value("${inbox.module.max.running}") int maxRunning) {
		this.maxRunning = maxRunning;
	}

	public <T> T call(String moduleName, Supplier<T> search) {
		String module = serviceOf(moduleName);
		if (running.merge(module, 1, Integer::sum) > maxRunning) {
			release(module);
			log.error("Module {} already has {} running requests, refusing a further one", module, maxRunning);
			throw notAnswering();
		}
		try {
			return search.get();
		} catch (ResourceAccessException e) {
			log.error("A service needed for module {} is not answering", module, e);
			throw notAnswering();
		} finally {
			release(module);
		}
	}

	/** Name of the module the inbox is asked for, null when the request does not say */
	public String moduleOf(InboxSearchCriteria inbox) {
		return inbox == null || inbox.getProcessSearchCriteria() == null ? null
				: inbox.getProcessSearchCriteria().getModuleName();
	}

	private void release(String module) {
		running.computeIfPresent(module, (name, count) -> count == 1 ? null : count - 1);
	}

	/** request-service.water_tanker and request-service.mobile_toilet are one service, so they share one limit */
	private static String serviceOf(String moduleName) {
		return moduleName == null ? "none" : moduleName.split("\\.", 2)[0];
	}

	private static CustomException notAnswering() {
		return new CustomException("MODULE_NOT_ANSWERING", "This module is not answering, please try again");
	}
}
