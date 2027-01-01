package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.PGRAiConstants.PGR_MODULE;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

import org.egov.inbox.service.PGRAiInboxFilterService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of complaints. The module is searched with the fields of the request, the numbers from the searcher only
 * give the order of the rows.
 */
@Service
public class PGRAiModuleHandler implements ModuleInboxHandler {

	@Autowired
	private PGRAiInboxFilterService pgrAiService;

	@Override
	public boolean supports(String moduleName) {
		return PGR_MODULE.equals(moduleName);
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return pgrAiService.fetchApplicationIdsCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.getBusinessKeys().addAll(pgrAiService.fetchApplicationIdsFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return null;
	}

	/** The complaint number is one level deeper, under service */
	@Override
	public Map<String, Object> buildBusinessMap(JSONArray businessObjects, String businessIdParam) {
		return StreamSupport.stream(businessObjects.spliterator(), false)
				.collect(Collectors.toMap(
						record -> ((JSONObject) record).getJSONObject("service").get(businessIdParam).toString(),
						record -> record, (first, second) -> first, LinkedHashMap::new));
	}
}
