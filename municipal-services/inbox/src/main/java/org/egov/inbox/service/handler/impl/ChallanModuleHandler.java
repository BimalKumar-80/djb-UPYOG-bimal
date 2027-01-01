package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.ChallanConstants.CHALLAN_GENERATION;
import static org.egov.inbox.util.ChallanConstants.CHALLAN_NUMBER_PARAM;
import static org.egov.inbox.util.ChallanConstants.CHALLAN_STATUS_PARAM;
import static org.egov.inbox.util.CommonConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.CommonConstants.OFFSET_PARAM;
import static org.egov.inbox.util.CommonConstants.STATUS_PARAM;

import java.util.List;

import org.egov.inbox.service.ChallanInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of challans.
 */
@Service
public class ChallanModuleHandler implements ModuleInboxHandler {

	@Autowired
	private ChallanInboxFilterService challanService;

	@Override
	public boolean supports(String moduleName) {
		return CHALLAN_GENERATION.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), challanService.fetchApplicationNumbersFromSearcher(
				ctx.getCriteria(), ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return challanService.fetchApplicationCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public String getApplicationIdParamKey() {
		return CHALLAN_NUMBER_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(STATUS_PARAM, CHALLAN_STATUS_PARAM, LOCALITY_PARAM, OFFSET_PARAM);
	}
}
