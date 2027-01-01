package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.BpaConstants.BPAREG;
import static org.egov.inbox.util.TLConstants.APPLICATION_NUMBER_PARAM;
import static org.egov.inbox.util.TLConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.TLConstants.OFFSET_PARAM;
import static org.egov.inbox.util.TLConstants.STATUS_PARAM;
import static org.egov.inbox.util.TLConstants.TL;

import java.util.List;

import org.egov.inbox.service.TLInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of trade licence, and of the registration of architects and builders, which is a licence too.
 */
@Service
public class TLModuleHandler implements ModuleInboxHandler {

	@Autowired
	private TLInboxFilterService tlService;

	@Override
	public boolean supports(String moduleName) {
		return TL.equals(moduleName) || BPAREG.equals(moduleName);
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return tlService.fetchApplicationCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), tlService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return APPLICATION_NUMBER_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(STATUS_PARAM, LOCALITY_PARAM, OFFSET_PARAM);
	}
}
