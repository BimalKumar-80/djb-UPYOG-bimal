package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.NocConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.NocConstants.MOBILE_NUMBER_PARAM;
import static org.egov.inbox.util.NocConstants.NOC;
import static org.egov.inbox.util.NocConstants.NOC_APPLICATION_NUMBER_PARAM;
import static org.egov.inbox.util.NocConstants.OFFSET_PARAM;
import static org.egov.inbox.util.NocConstants.STATUS_PARAM;

import java.util.List;

import org.egov.inbox.service.NOCInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of no objection certificates.
 */
@Service
public class NOCModuleHandler implements ModuleInboxHandler {

	@Autowired
	private NOCInboxFilterService nocService;

	@Override
	public boolean supports(String moduleName) {
		return NOC.equals(moduleName);
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return nocService.fetchApplicationCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), nocService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return NOC_APPLICATION_NUMBER_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(STATUS_PARAM, MOBILE_NUMBER_PARAM, LOCALITY_PARAM, OFFSET_PARAM);
	}
}
