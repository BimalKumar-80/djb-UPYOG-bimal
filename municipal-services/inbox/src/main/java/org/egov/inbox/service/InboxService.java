package org.egov.inbox.service;

import static org.egov.inbox.util.TLConstants.REQUESTINFO_PARAM;
import static org.egov.inbox.util.TLConstants.SEARCH_CRITERIA_PARAM;
import static org.egov.inbox.util.TLConstants.TENANT_ID_PARAM;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.inbox.config.InboxConfiguration;
import org.egov.inbox.service.handler.InboxAssembler;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleHandlerRegistry;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.egov.inbox.service.handler.ModuleInboxHandler.PostAssembleResult;
import org.egov.inbox.util.ErrorConstants;
import org.egov.inbox.util.FSMConstants;
import org.egov.inbox.web.model.Inbox;
import org.egov.inbox.web.model.InboxResponse;
import org.egov.inbox.web.model.InboxSearchCriteria;
import org.egov.inbox.web.model.workflow.BusinessService;
import org.egov.inbox.web.model.workflow.ProcessInstance;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.egov.inbox.web.model.workflow.State;
import org.egov.tracer.model.CustomException;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;
import org.springframework.util.ObjectUtils;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestTemplate;

import com.jayway.jsonpath.JsonPath;

import lombok.extern.slf4j.Slf4j;

/**
 * The steps of an inbox search that are the same for all modules. What is special about a module is in its handler,
 * see the package handler.impl.
 */
@Slf4j
@Service
public class InboxService {

	@Autowired
	private InboxConfiguration config;

	@Autowired
	private WorkflowService workflowService;

	@Autowired
	private ModuleSearchService moduleSearchService;

	@Autowired
	private ModuleHandlerRegistry registry;

	@Autowired
	private InboxAssembler inboxAssembler;

	@Autowired
	private RestTemplate restTemplate;

	public InboxResponse fetchInboxData(InboxSearchCriteria criteria, RequestInfo requestInfo) {
		ProcessInstanceSearchCriteria processCriteria = criteria.getProcessSearchCriteria();
		if (ObjectUtils.isEmpty(processCriteria.getModuleName()))
			throw new CustomException(ErrorConstants.MODULE_NAME_MISSING, "Module name is missing in the request");
		if (criteria.getModuleSearchCriteria() == null)
			criteria.setModuleSearchCriteria(new HashMap<>());

		ModuleInboxHandler handler = registry.getHandler(processCriteria.getModuleName());
		processCriteria.setTenantId(criteria.getTenantId());
		processCriteria.setModuleName(handler.getInternalModuleName(processCriteria.getModuleName()));
		log.info("Inbox of {}, handled by {}", processCriteria.getModuleName(), handler.getClass().getSimpleName());

		InboxContext ctx = InboxContext.builder().criteria(criteria).requestInfo(requestInfo)
				.moduleSearchCriteria(criteria.getModuleSearchCriteria()).totalCount(0).build();
		if (handler.isWorkflowTotalCountRequired())
			ctx.setTotalCount(
					workflowService.getProcessCount(criteria.getTenantId(), requestInfo, processCriteria));
		Integer nearingSlaCount = 0;
		if (handler.isWorkflowNearingSlaCountRequired())
			nearingSlaCount = workflowService.getNearingSlaProcessCount(criteria.getTenantId(), requestInfo,
					processCriteria);

		List<String> inputStatuses = CollectionUtils.isEmpty(processCriteria.getStatus()) ? new ArrayList<>()
				: new ArrayList<>(processCriteria.getStatus());
		checkVendorOfDso(criteria, requestInfo);
		List<HashMap<String, Object>> statusCountMap = fetchAllStatusCounts(processCriteria, requestInfo);
		processCriteria.setStatus(inputStatuses);

		if (CollectionUtils.isEmpty(processCriteria.getBusinessService()))
			throw new CustomException(ErrorConstants.MODULE_SEARCH_INVLAID,
					"Bussiness Service is mandatory for module search");
		ctx.setSrvMap(moduleSearchService.fetchAppropriateServiceMap(processCriteria.getBusinessService(),
				processCriteria.getModuleName()));

		List<Inbox> inboxes;
		if (ctx.getModuleSearchCriteria().isEmpty()) {
			inboxes = fetchInboxesFromWorkflow(ctx);
		} else {
			List<String> roles = requestInfo.getUserInfo().getRoles().stream().map(Role::getCode).toList();
			Map<String, List<String>> tenantAndApplnNumbersMap = new HashMap<>();
			prepareModuleSearch(ctx);
			statusCountMap = handler.enrichStatusCountPreFetch(ctx, statusCountMap, tenantAndApplnNumbersMap, roles,
					inputStatuses);
			int count = handler.fetchCount(ctx);
			if (count >= 0)
				ctx.setTotalCount(count);
			handler.fetchApplicationIds(ctx);
			if (!ctx.isSearchResultEmpty())
				handler.paramsToRemove().forEach(ctx.getModuleSearchCriteria()::remove);
			inboxes = inboxAssembler.assemble(ctx, handler, tenantAndApplnNumbersMap, roles);
		}

		PostAssembleResult result = handler.enrichStatusCountPostAssemble(ctx, statusCountMap, inputStatuses, inboxes,
				ctx.getTotalCount());

		InboxResponse response = new InboxResponse();
		response.setTotalCount(result.totalCount());
		response.setNearingSlaCount(nearingSlaCount);
		response.setStatusMap(result.statusCountMap());
		response.setStatusCounts(ctx.getStatusCounts());
		response.setItems(inboxes);
		return response;
	}

	/** An operator of cleaning vehicles must be registered as a vendor, the inbox is refused otherwise */
	private void checkVendorOfDso(InboxSearchCriteria criteria, RequestInfo requestInfo) {
		if (!FSMConstants.FSM_DSO.equals(requestInfo.getUserInfo().getRoles().get(0).getCode()))
			return;
		Map<String, Object> search = Map.of(TENANT_ID_PARAM, criteria.getTenantId(), FSMConstants.OWNER_ID,
				requestInfo.getUserInfo().getUuid());
		Object vendors = restTemplate.postForObject(config.getSearcherHost() + config.getFsmInboxDSoIDEndpoint(),
				Map.of(REQUESTINFO_PARAM, requestInfo, SEARCH_CRITERIA_PARAM, search), Map.class);
		JsonPath.read(vendors, "$.vendor[0].id");
	}

	/** Counts for all statuses and persons, whatever the user has chosen to see */
	private List<HashMap<String, Object>> fetchAllStatusCounts(ProcessInstanceSearchCriteria processCriteria,
			RequestInfo requestInfo) {
		String moduleName = processCriteria.getModuleName();
		String assignee = processCriteria.getAssignee();
		processCriteria.setAssignee(null);
		processCriteria.setStatus(null);
		List<HashMap<String, Object>> statusCountMap = workflowService.getProcessStatusCount(requestInfo,
				processCriteria);
		processCriteria.setModuleName(moduleName);
		processCriteria.setAssignee(assignee == null ? "" : assignee);
		return statusCountMap;
	}

	/** Without any search field the workflow gives the applications of this page, and the module their records */
	private List<Inbox> fetchInboxesFromWorkflow(InboxContext ctx) {
		InboxSearchCriteria criteria = ctx.getCriteria();
		ProcessInstanceSearchCriteria processCriteria = criteria.getProcessSearchCriteria();
		processCriteria.setOffset(criteria.getOffset());
		processCriteria.setLimit(criteria.getLimit());
		Map<String, ProcessInstance> processMap = workflowService
				.getProcessInstance(processCriteria, ctx.getRequestInfo()).getProcessInstances().stream()
				.collect(Collectors.toMap(ProcessInstance::getBusinessId, Function.identity()));

		HashMap<String, Object> search = new HashMap<>();
		search.put(ctx.getSrvMap().get("applNosParam"), String.join(",", processMap.keySet()));
		search.put("tenantId", criteria.getTenantId());
		search.put("limit", -1);
		ctx.setModuleSearchCriteria(search);
		JSONArray records = moduleSearchService.fetchModuleObjects(search, processCriteria.getBusinessService(),
				criteria.getTenantId(), ctx.getRequestInfo(), ctx.getSrvMap());
		String businessIdParam = ctx.getSrvMap().get("businessIdProperty");
		Map<String, Object> recordMap = StreamSupport.stream(records.spliterator(), false).collect(
				Collectors.toMap(record -> ((JSONObject) record).get(businessIdParam).toString(), record -> record));

		List<Inbox> inboxes = new ArrayList<>();
		if (recordMap.isEmpty())
			return inboxes;
		processMap.forEach((applicationNumber, process) -> {
			Inbox inbox = new Inbox();
			inbox.setProcessInstance(process);
			inbox.setBusinessObject(ModuleSearchService.toMap((JSONObject) recordMap.get(applicationNumber)));
			inboxes.add(inbox);
		});
		return inboxes;
	}

	/** Adds to the search of the module the page and the states the user may act on, and notes the time limits */
	private void prepareModuleSearch(InboxContext ctx) {
		InboxSearchCriteria criteria = ctx.getCriteria();
		ProcessInstanceSearchCriteria processCriteria = criteria.getProcessSearchCriteria();
		HashMap<String, Object> search = ctx.getModuleSearchCriteria();
		search.put("tenantId", criteria.getTenantId());
		search.put("offset", criteria.getOffset());
		search.put("limit", criteria.getLimit());

		List<BusinessService> businessServices = new ArrayList<>();
		for (String name : processCriteria.getBusinessService()) {
			BusinessService businessService = workflowService.getBusinessService(criteria.getTenantId(),
					ctx.getRequestInfo(), name);
			businessServices.add(businessService);
			ctx.getBusinessServiceSlaMap().put(businessService.getBusinessService(),
					businessService.getBusinessServiceSla());
			ctx.getStateSlaMap().put(businessService.getBusinessService(), slaByState(businessService));
		}

		HashMap<String, String> statusIdNameMap = workflowService.getActionableStatusesForRole(ctx.getRequestInfo(),
				businessServices, processCriteria);
		ctx.setStatusIdNameMap(statusIdNameMap);
		if (statusIdNameMap.isEmpty())
			return;
		String statusParam = ctx.getSrvMap().get("applsStatusParam");
		List<String> statuses = CollectionUtils.isEmpty(processCriteria.getStatus())
				? new ArrayList<>(statusIdNameMap.values())
				: processCriteria.getStatus().stream().map(statusIdNameMap::get).collect(Collectors.toList());
		search.put(ObjectUtils.isEmpty(statusParam) ? "applicationStatus" : statusParam,
				StringUtils.collectionToCommaDelimitedString(statuses));
	}

	private static Map<String, Long> slaByState(BusinessService businessService) {
		Map<String, Long> slaByState = new HashMap<>();
		if (businessService.getStates() != null)
			for (State state : businessService.getStates())
				if (state.getState() != null && state.getSla() != null)
					slaByState.put(state.getState(), state.getSla());
		return slaByState;
	}
}
