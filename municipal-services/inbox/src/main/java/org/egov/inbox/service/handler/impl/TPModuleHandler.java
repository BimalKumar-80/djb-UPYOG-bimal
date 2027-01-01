package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.RequestServiceConstants.BOOKING_NO_PARAM;
import static org.egov.inbox.util.RequestServiceConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.RequestServiceConstants.OFFSET_PARAM;
import static org.egov.inbox.util.RequestServiceConstants.REQUEST_SERVICE_TREE_PRUNING;
import static org.egov.inbox.util.RequestServiceConstants.STATUS_PARAM;

import java.util.List;

import org.egov.inbox.service.TPInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of tree pruning.
 */
@Service
public class TPModuleHandler implements ModuleInboxHandler {

	@Autowired
	private TPInboxFilterService tpService;

	@Override
	public boolean supports(String moduleName) {
		return REQUEST_SERVICE_TREE_PRUNING.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), tpService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return BOOKING_NO_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(LOCALITY_PARAM, OFFSET_PARAM, STATUS_PARAM);
	}
}
