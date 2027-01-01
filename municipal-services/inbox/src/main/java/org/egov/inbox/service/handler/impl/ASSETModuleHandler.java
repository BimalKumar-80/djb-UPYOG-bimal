package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.AssetConstants.ASSET;
import static org.egov.inbox.util.PTConstants.ACKNOWLEDGEMENT_IDS_PARAM;
import static org.egov.inbox.util.PTConstants.OFFSET_PARAM;

import org.egov.inbox.service.AssetInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of assets.
 */
@Service
public class ASSETModuleHandler implements ModuleInboxHandler {

	@Autowired
	private AssetInboxFilterService assetService;

	@Override
	public boolean supports(String moduleName) {
		return ASSET.equals(moduleName);
	}

	@Override
	public boolean isWorkflowNearingSlaCountRequired() {
		return false;
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), assetService.fetchApplicationNumbersFromSearcher(
				ctx.getCriteria(), ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
		// The numbers are those of this page already, a second offset would skip them
		ctx.getModuleSearchCriteria().put(OFFSET_PARAM, 0);
	}

	@Override
	public String getApplicationIdParamKey() {
		return ACKNOWLEDGEMENT_IDS_PARAM;
	}
}
