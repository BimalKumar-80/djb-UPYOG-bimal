package org.egov.inbox.service.handler;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egov.inbox.service.ModuleSearchService;
import org.egov.inbox.service.WorkflowService;
import org.egov.inbox.web.model.Inbox;
import org.egov.inbox.web.model.InboxSearchCriteria;
import org.egov.inbox.web.model.workflow.ProcessInstance;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;

/**
 * Makes the inbox rows: the record of the module and its place in the workflow, put together by application number.
 */
@Service
public class InboxAssembler {

	@Autowired
	private ModuleSearchService moduleSearchService;

	@Autowired
	private WorkflowService workflowService;

	public List<Inbox> assemble(InboxContext ctx, ModuleInboxHandler handler,
			Map<String, List<String>> tenantAndApplnNumbersMap, List<String> roles) {
		if (handler.isInboxFetchedByHandler())
			return handler.fetchInboxes(ctx);
		if (ctx.isSearchResultEmpty())
			return new ArrayList<>();

		InboxSearchCriteria criteria = ctx.getCriteria();
		ProcessInstanceSearchCriteria processCriteria = criteria.getProcessSearchCriteria();
		JSONArray businessObjects = moduleSearchService.fetchModuleObjects(ctx.getModuleSearchCriteria(),
				processCriteria.getBusinessService(), criteria.getTenantId(), ctx.getRequestInfo(), ctx.getSrvMap());
		Map<String, Object> businessMap = handler.buildBusinessMap(businessObjects,
				ctx.getSrvMap().get("businessIdProperty"));
		processCriteria.setBusinessIds(new ArrayList<>(businessMap.keySet()));
		processCriteria.setIsProcessCountCall(false);

		Map<String, Object> serviceObjects = handler.fetchServiceObjects(ctx, businessObjects);

		List<ProcessInstance> processInstances = handler.getProcessInstances(processCriteria, ctx.getRequestInfo(),
				workflowService, tenantAndApplnNumbersMap, new ArrayList<>(businessMap.keySet()), roles)
				.getProcessInstances();
		if (businessMap.isEmpty() || CollectionUtils.isEmpty(processInstances))
			return new ArrayList<>();
		Map<String, ProcessInstance> processMap = new HashMap<>();
		processInstances.forEach(process -> processMap.put(process.getBusinessId(), process));

		// The searcher gives the order of the rows, without it the module does
		List<Inbox> inboxes = new ArrayList<>();
		for (String key : ctx.getBusinessKeys().isEmpty() ? businessMap.keySet() : ctx.getBusinessKeys()) {
			if (processMap.get(key) == null || handler.isBusinessObjectRequired() && businessMap.get(key) == null)
				continue;
			Inbox inbox = new Inbox();
			inbox.setProcessInstance(processMap.get(key));
			inbox.setBusinessObject(ModuleSearchService.toMap((JSONObject) businessMap.get(key)));
			if (serviceObjects != null)
				inbox.setServiceObject(ModuleSearchService
						.toMap((JSONObject) serviceObjects.get(inbox.getBusinessObject().get("consumerCode"))));
			inboxes.add(inbox);
		}
		return inboxes;
	}
}
