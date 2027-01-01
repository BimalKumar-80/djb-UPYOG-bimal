package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.BpaConstants.OFFSET_PARAM;
import static org.egov.inbox.util.CNDServiceConstants.APPLICATION_NO_PARAM;
import static org.egov.inbox.util.CNDServiceConstants.CND;

import java.util.List;

import org.egov.inbox.service.CNDInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of construction and demolition waste.
 */
@Service
public class CNDModuleHandler implements ModuleInboxHandler {

	@Autowired
	private CNDInboxFilterService cndService;

	@Override
	public boolean supports(String moduleName) {
		return CND.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), cndService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
		ctx.keepOnlyRequestedStatus();
	}

	@Override
	public String getApplicationIdParamKey() {
		return APPLICATION_NO_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(OFFSET_PARAM);
	}
}
