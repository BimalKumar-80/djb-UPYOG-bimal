package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.BpaConstants.OFFSET_PARAM;
import static org.egov.inbox.util.CommunityHallConstants.CHB;
import static org.egov.inbox.util.CommunityHallConstants.CHB_BOOKING_NO_PARAM;
import static org.egov.inbox.util.CommunityHallConstants.STATUS_PARAM;

import java.util.List;

import org.egov.inbox.service.CommunityHallInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of community hall booking.
 */
@Service
public class CHBModuleHandler implements ModuleInboxHandler {

	@Autowired
	private CommunityHallInboxFilterService chbService;

	@Override
	public boolean supports(String moduleName) {
		return CHB.equals(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), chbService.fetchApplicationNumbersFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return CHB_BOOKING_NO_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(OFFSET_PARAM, STATUS_PARAM);
	}
}
