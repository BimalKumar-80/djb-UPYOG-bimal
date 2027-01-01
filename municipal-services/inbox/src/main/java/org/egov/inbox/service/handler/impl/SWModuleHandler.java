package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.SWConstants.SW;

import java.util.List;

import org.egov.inbox.service.ConnectionInboxService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.egov.inbox.web.model.Inbox;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of sewerage connections, read from Elasticsearch.
 */
@Service
public class SWModuleHandler implements ModuleInboxHandler {

	@Autowired
	private ConnectionInboxService connectionInboxService;

	@Override
	public boolean supports(String moduleName) {
		return SW.equals(moduleName);
	}

	/** Elasticsearch gives the number */
	@Override
	public boolean isWorkflowTotalCountRequired() {
		return false;
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		// Elasticsearch finds the applications and the rows in one step, see fetchInboxes
	}

	@Override
	public String getApplicationIdParamKey() {
		return null;
	}

	@Override
	public boolean isInboxFetchedByHandler() {
		return true;
	}

	@Override
	public List<Inbox> fetchInboxes(InboxContext ctx) {
		return connectionInboxService.fetchInboxes(ctx);
	}
}
