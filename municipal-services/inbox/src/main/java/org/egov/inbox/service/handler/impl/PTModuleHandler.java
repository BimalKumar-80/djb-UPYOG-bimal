package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.PTConstants.ACKNOWLEDGEMENT_IDS_PARAM;
import static org.egov.inbox.util.PTConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.PTConstants.OFFSET_PARAM;
import static org.egov.inbox.util.PTConstants.PT;

import java.util.List;

import org.egov.inbox.service.PtInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of property tax.
 */
@Service
public class PTModuleHandler implements ModuleInboxHandler {

	@Autowired
	private PtInboxFilterService ptService;

	@Override
	public boolean supports(String moduleName) {
		return PT.equals(moduleName);
	}

	@Override
	public boolean isWorkflowNearingSlaCountRequired() {
		return false;
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return ptService.fetchAcknowledgementIdsCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), ptService.fetchAcknowledgementIdsFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return ACKNOWLEDGEMENT_IDS_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(LOCALITY_PARAM, OFFSET_PARAM);
	}
}
