package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.BSConstants.ASSIGNEE_PARAM;
import static org.egov.inbox.util.BSConstants.BS_APPLICATION_NUMBER_PARAM;
import static org.egov.inbox.util.BSConstants.BS_BUSINESS_SERVICE_PARAM;
import static org.egov.inbox.util.BSConstants.BS_CONSUMER_NO_PARAM;
import static org.egov.inbox.util.BSConstants.BS_SW;
import static org.egov.inbox.util.BSConstants.BS_SW_MODULENAME;
import static org.egov.inbox.util.BSConstants.BS_WS;
import static org.egov.inbox.util.BSConstants.BS_WS_MODULENAME;
import static org.egov.inbox.util.BSConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.BSConstants.MOBILE_NUMBER_PARAM;
import static org.egov.inbox.util.BSConstants.OFFSET_PARAM;
import static org.egov.inbox.util.BSConstants.STATUS_PARAM;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

import org.egov.inbox.service.BillingAmendmentInboxFilterService;
import org.egov.inbox.service.ModuleSearchService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;

/**
 * Inbox of bill amendments for water and sewerage. Each row also has the connection the bill belongs to.
 */
@Service
public class BSModuleHandler implements ModuleInboxHandler {

	@Autowired
	private BillingAmendmentInboxFilterService billService;

	@Autowired
	private ModuleSearchService moduleSearchService;

	@Override
	public boolean supports(String moduleName) {
		return BS_WS.equalsIgnoreCase(moduleName) || BS_SW.equalsIgnoreCase(moduleName);
	}

	/** The workflow knows the amendments under WS and SW */
	@Override
	public String getInternalModuleName(String moduleName) {
		return BS_WS.equalsIgnoreCase(moduleName) ? BS_WS_MODULENAME : BS_SW_MODULENAME;
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return withModuleName(ctx, () -> billService.fetchApplicationCountFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		Map<String, List<String>> found = withModuleName(ctx, () -> billService.fetchConsumerNumbersFromSearcher(
				ctx.getCriteria(), ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
		List<String> consumerCodes = found.get("consumerCodes");
		if (CollectionUtils.isEmpty(consumerCodes)) {
			ctx.setSearchResultEmpty(true);
			return;
		}
		// The module is searched by consumer code, the rows are known by amendment number
		HashMap<String, Object> search = ctx.getModuleSearchCriteria();
		search.put(getApplicationIdParamKey(), consumerCodes);
		search.put(BS_BUSINESS_SERVICE_PARAM, ctx.getCriteria().getProcessSearchCriteria().getModuleName());
		search.put("isPropertyDetailsRequired", true);
		ctx.getBusinessKeys().addAll(found.get("amendmentIds"));
	}

	/** The searcher has its own addresses for water and sewerage and tells them apart by the name of the request */
	private <T> T withModuleName(InboxContext ctx, Supplier<T> search) {
		ProcessInstanceSearchCriteria processCriteria = ctx.getCriteria().getProcessSearchCriteria();
		String workflowName = processCriteria.getModuleName();
		processCriteria.setModuleName(BS_WS_MODULENAME.equals(workflowName) ? BS_WS : BS_SW);
		try {
			return search.get();
		} finally {
			processCriteria.setModuleName(workflowName);
		}
	}

	@Override
	public String getApplicationIdParamKey() {
		return BS_CONSUMER_NO_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(MOBILE_NUMBER_PARAM, ASSIGNEE_PARAM, LOCALITY_PARAM, OFFSET_PARAM);
	}

	@Override
	public Map<String, Object> fetchServiceObjects(InboxContext ctx, JSONArray businessObjects) {
		if (businessObjects.length() == 0)
			return Map.of();
		HashMap<String, Object> search = new HashMap<>(ctx.getModuleSearchCriteria());
		String businessService = search.remove(BS_BUSINESS_SERVICE_PARAM).toString();
		Map<String, String> connectionMap = moduleSearchService.fetchConnectionServiceMap(businessService);
		Object consumerCodes = search.remove(BS_CONSUMER_NO_PARAM);
		search.remove(BS_APPLICATION_NUMBER_PARAM);
		search.remove(STATUS_PARAM);
		search.put(connectionMap.get("consumerCodeParam"), consumerCodes);
		search.put("searchType", "CONNECTION");
		JSONArray connections = moduleSearchService.fetchModuleSearchObjects(search, List.of(businessService),
				ctx.getCriteria().getTenantId(), ctx.getRequestInfo(), connectionMap);
		return StreamSupport.stream(connections.spliterator(), false)
				.collect(Collectors.toMap(connection -> ((JSONObject) connection).get("connectionNo").toString(),
						connection -> connection, (first, second) -> first, LinkedHashMap::new));
	}
}
