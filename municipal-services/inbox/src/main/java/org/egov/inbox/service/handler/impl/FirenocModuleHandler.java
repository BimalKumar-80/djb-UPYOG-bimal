package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.CommonConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.CommonConstants.OFFSET_PARAM;
import static org.egov.inbox.util.CommonConstants.SORT_ORDER_PARAM;
import static org.egov.inbox.util.FirenocConstants.APPLICATION_STATUS;
import static org.egov.inbox.util.FirenocConstants.FIRENOC_APPLICATION_NUMBER_PARAM;
import static org.egov.inbox.util.FirenocConstants.FIRENOC_SERVICE;

import java.util.List;

import org.egov.inbox.service.FirenocInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of fire NOC (the firenoc-services module).
 */
@Service
public class FirenocModuleHandler implements ModuleInboxHandler {

	@Autowired
	private FirenocInboxFilterService firenocService;

	@Override
	public boolean supports(String moduleName) {
		return FIRENOC_SERVICE.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), firenocService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
		ctx.keepOnlyRequestedStatus();
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return firenocService.fetchApplicationCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public String getApplicationIdParamKey() {
		return FIRENOC_APPLICATION_NUMBER_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(APPLICATION_STATUS, LOCALITY_PARAM, OFFSET_PARAM, SORT_ORDER_PARAM);
	}
}
