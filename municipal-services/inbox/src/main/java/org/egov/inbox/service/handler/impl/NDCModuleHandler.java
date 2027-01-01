package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.CommonConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.CommonConstants.OFFSET_PARAM;
import static org.egov.inbox.util.NdcConstants.APPLICATION_STATUS;
import static org.egov.inbox.util.NdcConstants.NDC_APPLICATION_NO_PARAM;
import static org.egov.inbox.util.NdcConstants.NDC_MODULE;

import java.util.List;

import org.egov.inbox.service.NDCInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of no dues certificates.
 */
@Service
public class NDCModuleHandler implements ModuleInboxHandler {

	@Autowired
	private NDCInboxFilterService ndcService;

	@Override
	public boolean supports(String moduleName) {
		return NDC_MODULE.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), ndcService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
		ctx.keepOnlyRequestedStatus();
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return ndcService.fetchApplicationCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public String getApplicationIdParamKey() {
		return NDC_APPLICATION_NO_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(APPLICATION_STATUS, LOCALITY_PARAM, OFFSET_PARAM);
	}
}
