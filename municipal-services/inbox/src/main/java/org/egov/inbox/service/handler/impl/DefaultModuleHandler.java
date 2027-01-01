package org.egov.inbox.service.handler.impl;

import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.stereotype.Service;

/**
 * For a module without its own class: the module itself is searched with the fields of the request.
 */
@Service
public class DefaultModuleHandler implements ModuleInboxHandler {

	@Override
	public boolean supports(String moduleName) {
		return false;
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		// The search of the module finds the applications
	}

	@Override
	public String getApplicationIdParamKey() {
		return null;
	}
}
