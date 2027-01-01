package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.EwasteConstants.EWASTE;
import static org.egov.inbox.util.PTConstants.ACKNOWLEDGEMENT_IDS_PARAM;
import static org.egov.inbox.util.PTConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.PTConstants.OFFSET_PARAM;
import static org.egov.inbox.util.PTConstants.STATUS_PARAM;

import java.util.List;

import org.egov.inbox.service.EwasteInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of e-waste.
 */
@Service
public class EWASTEModuleHandler implements ModuleInboxHandler {

	@Autowired
	private EwasteInboxFilterService ewasteService;

	@Override
	public boolean supports(String moduleName) {
		return EWASTE.equals(moduleName);
	}

	@Override
	public boolean isWorkflowNearingSlaCountRequired() {
		return false;
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), ewasteService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return ACKNOWLEDGEMENT_IDS_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(STATUS_PARAM, LOCALITY_PARAM, OFFSET_PARAM);
	}
}
