package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.CommonConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.CommonConstants.OFFSET_PARAM;
import static org.egov.inbox.util.GarbageConstants.APPLICATION_STATUS;
import static org.egov.inbox.util.GarbageConstants.GARBAGE_SERVICE;
import static org.egov.inbox.util.GarbageConstants.GC_APPLICATION_NUMBER_PARAM;

import java.util.List;

import org.egov.inbox.service.GCInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of garbage collection.
 */
@Service
public class GCModuleHandler implements ModuleInboxHandler {

	@Autowired
	private GCInboxFilterService gcService;

	@Override
	public boolean supports(String moduleName) {
		return GARBAGE_SERVICE.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), gcService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
		ctx.keepOnlyRequestedStatus();
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return gcService.fetchApplicationCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public String getApplicationIdParamKey() {
		return GC_APPLICATION_NUMBER_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(APPLICATION_STATUS, LOCALITY_PARAM, OFFSET_PARAM);
	}
}
