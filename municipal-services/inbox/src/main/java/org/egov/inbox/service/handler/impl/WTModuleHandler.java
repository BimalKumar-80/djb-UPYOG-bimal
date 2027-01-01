package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.RequestServiceConstants.BOOKING_NO_PARAM;
import static org.egov.inbox.util.RequestServiceConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.RequestServiceConstants.MOBILE_NUMBER_PARAM;
import static org.egov.inbox.util.RequestServiceConstants.OFFSET_PARAM;
import static org.egov.inbox.util.RequestServiceConstants.REQUEST_SERVICE_WATER_TANKER;
import static org.egov.inbox.util.RequestServiceConstants.STATUS_PARAM;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;

import org.egov.inbox.service.WTInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.egov.inbox.web.model.Inbox;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Inbox of water tanker booking and of fixed point tankers. The counts by status come from request-service.
 */
@Service
public class WTModuleHandler implements ModuleInboxHandler {

	private static final Set<String> MODULES = Set.of(REQUEST_SERVICE_WATER_TANKER,
			"request-service.water_tanker_fixedpoint", "request-service.watertanker_fixedpoint");

	private static final String FIXED_POINT = "watertanker-fixedpoint";

	@Autowired
	private WTInboxFilterService wtService;

	@Override
	public boolean supports(String moduleName) {
		return moduleName != null && MODULES.contains(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		// Asked before the search, which puts the numbers found into the field of the booking number
		boolean narrowed = isNarrowed(ctx);
		List<String> ids = Objects.requireNonNullElse(wtService.fetchApplicationNumbersFromSearcher(
				ctx.getCriteria(), ctx.getStatusIdNameMap(), ctx.getRequestInfo()), List.of());
		if (narrowed)
			ctx.setTotalCount(ids.size());
		ctx.useApplicationIds(getApplicationIdParamKey(), ids);
	}

	/** True when the user searches for certain bookings, the count of the workflow is then too high */
	private static boolean isNarrowed(InboxContext ctx) {
		Stream<String> fields = Stream.of(MOBILE_NUMBER_PARAM, BOOKING_NO_PARAM);
		if (ctx.getCriteria().getProcessSearchCriteria().getBusinessService().contains(FIXED_POINT))
			fields = Stream.concat(fields, Stream.of("fromDate", "toDate"));
		return fields.map(ctx.getModuleSearchCriteria()::get).filter(Objects::nonNull)
				.anyMatch(value -> StringUtils.hasText(value.toString()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return BOOKING_NO_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(LOCALITY_PARAM, OFFSET_PARAM, STATUS_PARAM);
	}

	@Override
	public boolean isBusinessObjectRequired() {
		return true;
	}

	@Override
	public PostAssembleResult enrichStatusCountPostAssemble(InboxContext ctx,
			List<HashMap<String, Object>> statusCountMap, List<String> inputStatuses, List<Inbox> inboxes,
			Integer totalCount) {
		Map<String, Integer> exactCounts = wtService.fetchStatusCounts(ctx.getCriteria(), ctx.getRequestInfo());
		ctx.setStatusCounts(exactCounts);
		if (exactCounts == null || exactCounts.isEmpty())
			return new PostAssembleResult(statusCountMap, totalCount);

		String businessService = ctx.getCriteria().getProcessSearchCriteria().getBusinessService().get(0);
		List<HashMap<String, Object>> exactStatusCountMap = new ArrayList<>();
		exactCounts.forEach((status, count) -> exactStatusCountMap.add(new HashMap<>(Map.of("applicationstatus",
				status, "statusid", status, "businessservice", businessService, "count", count))));
		return new PostAssembleResult(exactStatusCountMap,
				exactCounts.values().stream().mapToInt(Integer::intValue).sum());
	}
}
