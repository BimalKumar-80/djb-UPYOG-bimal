package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.WSConstants.WS;

import java.util.List;

import org.egov.inbox.service.ConnectionInboxService;
import org.egov.inbox.service.EmployeeZoneService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.egov.inbox.web.model.Inbox;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of water connections, read from Elasticsearch. An officer sees the applications of the own zones.
 */
@Service
public class WSModuleHandler implements ModuleInboxHandler {

	@Autowired
	private ConnectionInboxService connectionInboxService;

	@Autowired
	private EmployeeZoneService employeeZoneService;

	@Override
	public boolean supports(String moduleName) {
		return WS.equals(moduleName);
	}

	/** Elasticsearch gives the number */
	@Override
	public boolean isWorkflowTotalCountRequired() {
		return false;
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		List<String> zones = employeeZoneService.getEmployeeZones(ctx.getRequestInfo(),
				ctx.getCriteria().getTenantId());
		if (!zones.isEmpty())
			ctx.getModuleSearchCriteria().put("zone", zones);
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
