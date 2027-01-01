package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.PTConstants.ACKNOWLEDGEMENT_IDS_PARAM;
import static org.egov.inbox.util.PTConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.PTConstants.OFFSET_PARAM;
import static org.egov.inbox.util.PTConstants.STATUS_PARAM;
import static org.egov.inbox.util.PTRConstants.PTR;

import java.util.List;

import org.egov.inbox.service.PtrInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of pet registration.
 */
@Service
public class PTRModuleHandler implements ModuleInboxHandler {

	@Autowired
	private PtrInboxFilterService ptrService;

	@Override
	public boolean supports(String moduleName) {
		return PTR.equals(moduleName);
	}

	@Override
	public boolean isWorkflowNearingSlaCountRequired() {
		return false;
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), ptrService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return ACKNOWLEDGEMENT_IDS_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(LOCALITY_PARAM, OFFSET_PARAM, STATUS_PARAM);
	}
}
