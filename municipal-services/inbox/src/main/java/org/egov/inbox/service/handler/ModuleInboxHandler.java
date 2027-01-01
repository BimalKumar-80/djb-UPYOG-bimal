package org.egov.inbox.service.handler;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

import org.egov.common.contract.request.RequestInfo;
import org.egov.inbox.service.WorkflowService;
import org.egov.inbox.web.model.Inbox;
import org.egov.inbox.web.model.workflow.ProcessInstanceResponse;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * What is special about the inbox of one module. Each module has its own class, everything that is the same for all
 * modules stays in InboxService and InboxAssembler. A new module needs a new handler class and nothing else here.
 */
public interface ModuleInboxHandler {

	/** True when this handler is for the module named in the request */
	boolean supports(String moduleName);

	/** Finds the applications of this page and notes them in the context */
	void fetchApplicationIds(InboxContext ctx);

	/** Number of all matching applications, or -1 to use the number given by the workflow */
	default int fetchCount(InboxContext ctx) {
		return -1;
	}

	/** Search field of the module for application numbers */
	String getApplicationIdParamKey();

	/** Search fields not sent to the module, because the searcher has already applied them */
	default List<String> paramsToRemove() {
		return List.of();
	}

	/** Name of the module in the workflow */
	default String getInternalModuleName(String moduleName) {
		return moduleName;
	}

	default boolean isWorkflowTotalCountRequired() {
		return true;
	}

	default boolean isWorkflowNearingSlaCountRequired() {
		return true;
	}

	/** Corrects the counts by status before the applications are searched */
	default List<HashMap<String, Object>> enrichStatusCountPreFetch(InboxContext ctx,
			List<HashMap<String, Object>> statusCountMap, Map<String, List<String>> tenantAndApplnNumbersMap,
			List<String> roles, List<String> inputStatuses) {
		return statusCountMap;
	}

	/** Corrects the counts after the inbox rows are made, and may add to the rows */
	default PostAssembleResult enrichStatusCountPostAssemble(InboxContext ctx,
			List<HashMap<String, Object>> statusCountMap, List<String> inputStatuses, List<Inbox> inboxes,
			Integer totalCount) {
		return new PostAssembleResult(statusCountMap, totalCount);
	}

	default ProcessInstanceResponse getProcessInstances(ProcessInstanceSearchCriteria processCriteria,
			RequestInfo requestInfo, WorkflowService workflowService,
			Map<String, List<String>> tenantAndApplnNumbersMap, List<Object> businessIds, List<String> roles) {
		return workflowService.getProcessInstance(processCriteria, requestInfo);
	}

	/** Records of the module by application number */
	default Map<String, Object> buildBusinessMap(JSONArray businessObjects, String businessIdParam) {
		return StreamSupport.stream(businessObjects.spliterator(), false)
				.collect(Collectors.toMap(record -> ((JSONObject) record).get(businessIdParam).toString().trim(),
						record -> record, (first, second) -> first, LinkedHashMap::new));
	}

	/** True when the handler makes the inbox rows itself, without the search of the module */
	default boolean isInboxFetchedByHandler() {
		return false;
	}

	/** Inbox rows made by the handler, see isInboxFetchedByHandler */
	default List<Inbox> fetchInboxes(InboxContext ctx) {
		return List.of();
	}

	/** True when a row is left out if the module has no record for its application number */
	default boolean isBusinessObjectRequired() {
		return false;
	}

	/** Records of a second service by consumer code, null when the module has no second service */
	default Map<String, Object> fetchServiceObjects(InboxContext ctx, JSONArray businessObjects) {
		return null;
	}

	record PostAssembleResult(List<HashMap<String, Object>> statusCountMap, Integer totalCount) {
	}
}
