package org.egov.inbox.service.handler;

import java.util.List;

import org.egov.inbox.service.handler.impl.DefaultModuleHandler;
import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;

/**
 * Finds the handler for a module. Spring collects all handler classes, so a new one needs no entry here.
 */
@Slf4j
@Component
public class ModuleHandlerRegistry {

	private final List<ModuleInboxHandler> handlers;

	private final DefaultModuleHandler defaultHandler;

	public ModuleHandlerRegistry(List<ModuleInboxHandler> handlers, DefaultModuleHandler defaultHandler) {
		this.handlers = handlers;
		this.defaultHandler = defaultHandler;
		log.info("Inbox handlers: {}", handlers.stream().map(handler -> handler.getClass().getSimpleName()).toList());
	}

	/** The handler of the module, or the default one for a module without its own class */
	public ModuleInboxHandler getHandler(String moduleName) {
		return handlers.stream().filter(handler -> handler.supports(moduleName)).findFirst().orElse(defaultHandler);
	}
}
