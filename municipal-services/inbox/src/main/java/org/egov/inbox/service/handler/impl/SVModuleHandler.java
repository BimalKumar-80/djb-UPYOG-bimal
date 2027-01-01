package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.StreetVendingConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.StreetVendingConstants.OFFSET_PARAM;
import static org.egov.inbox.util.StreetVendingConstants.SV_APPLICATION_NUMBER_PARAM;
import static org.egov.inbox.util.StreetVendingConstants.SV_SERVICES;

import java.util.List;

import org.egov.inbox.service.StreetVendingInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of street vending.
 */
@Service
public class SVModuleHandler implements ModuleInboxHandler {

	@Autowired
	private StreetVendingInboxFilterService svService;

	@Override
	public boolean supports(String moduleName) {
		return SV_SERVICES.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), svService.fetchApplicationIdsFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
		ctx.keepOnlyRequestedStatus();
	}

	@Override
	public String getApplicationIdParamKey() {
		return SV_APPLICATION_NUMBER_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(LOCALITY_PARAM, OFFSET_PARAM);
	}
}
