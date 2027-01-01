package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.BpaConstants.BPA;
import static org.egov.inbox.util.BpaConstants.BPA_APPLICATION_NUMBER_PARAM;
import static org.egov.inbox.util.BpaConstants.CITIZEN;
import static org.egov.inbox.util.BpaConstants.COUNT;
import static org.egov.inbox.util.BpaConstants.LOCALITY_PARAM;
import static org.egov.inbox.util.BpaConstants.MOBILE_NUMBER_PARAM;
import static org.egov.inbox.util.BpaConstants.OFFSET_PARAM;
import static org.egov.inbox.util.BpaConstants.STATUS_ID;
import static org.egov.inbox.util.BpaConstants.STATUS_PARAM;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egov.common.contract.request.RequestInfo;
import org.egov.inbox.service.BPAInboxFilterService;
import org.egov.inbox.service.WorkflowService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.egov.inbox.web.model.workflow.ProcessInstance;
import org.egov.inbox.web.model.workflow.ProcessInstanceResponse;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Inbox of building plans. A citizen or architect may have applications in several cities, and sees them in one inbox.
 */
@Service
public class BPAModuleHandler implements ModuleInboxHandler {

	@Autowired
	private BPAInboxFilterService bpaService;

	@Autowired
	private WorkflowService workflowService;

	@Override
	public boolean supports(String moduleName) {
		return BPA.equals(moduleName);
	}

	@Override
	public int fetchCount(InboxContext ctx) {
		return bpaService.fetchApplicationCountFromSearcher(ctx.getCriteria(), ctx.getStatusIdNameMap(),
				ctx.getRequestInfo());
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		ctx.useApplicationIds(getApplicationIdParamKey(), bpaService.fetchApplicationNumbersFromSearcher(
				ctx.getCriteria(), ctx.getStatusIdNameMap(), ctx.getRequestInfo()));
	}

	@Override
	public String getApplicationIdParamKey() {
		return BPA_APPLICATION_NUMBER_PARAM;
	}

	@Override
	public List<String> paramsToRemove() {
		return List.of(STATUS_PARAM, MOBILE_NUMBER_PARAM, LOCALITY_PARAM, OFFSET_PARAM);
	}

	@Override
	public List<HashMap<String, Object>> enrichStatusCountPreFetch(InboxContext ctx,
			List<HashMap<String, Object>> statusCountMap, Map<String, List<String>> tenantAndApplnNumbersMap,
			List<String> roles, List<String> inputStatuses) {
		if (roles.contains(CITIZEN))
			statusCountMap = countInAllCities(ctx, tenantAndApplnNumbersMap);
		if (ctx.getModuleSearchCriteria().get(LOCALITY_PARAM) != null)
			countInLocality(ctx, statusCountMap, inputStatuses);
		return statusCountMap.stream().filter(statusCount -> !statusCount.isEmpty()).toList();
	}

	/** Counts by status for the applications of the citizen, added up over the cities */
	private List<HashMap<String, Object>> countInAllCities(InboxContext ctx,
			Map<String, List<String>> tenantAndApplnNumbersMap) {
		bpaService.fetchTenantWiseApplicationNumbersForCitizenInboxFromSearcher(ctx.getCriteria(),
				ctx.getStatusIdNameMap(), ctx.getRequestInfo())
				.forEach(application -> tenantAndApplnNumbersMap
						.computeIfAbsent(application.get("tenantid"), tenant -> new ArrayList<>())
						.add(application.get("applicationno")));

		ProcessInstanceSearchCriteria processCriteria = ctx.getCriteria().getProcessSearchCriteria();
		String tenantId = processCriteria.getTenantId();
		List<String> businessIds = processCriteria.getBusinessIds();
		List<String> status = processCriteria.getStatus();
		if (!ctx.getStatusIdNameMap().isEmpty())
			processCriteria.setStatus(new ArrayList<>(ctx.getStatusIdNameMap().keySet()));

		List<HashMap<String, Object>> total = new ArrayList<>();
		tenantAndApplnNumbersMap.forEach((tenant, applicationNumbers) -> {
			processCriteria.setTenantId(tenant);
			processCriteria.setBusinessIds(applicationNumbers);
			List<HashMap<String, Object>> ofTenant = workflowService.getProcessStatusCount(ctx.getRequestInfo(),
					processCriteria);
			if (total.isEmpty())
				total.addAll(ofTenant);
			else
				ofTenant.forEach(statusCount -> total.stream()
						.filter(sum -> sum.containsValue(statusCount.get(STATUS_ID)))
						.forEach(sum -> sum.put(COUNT, number(sum) + number(statusCount))));
		});

		processCriteria.setTenantId(tenantId);
		processCriteria.setBusinessIds(businessIds);
		processCriteria.setStatus(status);
		return total;
	}

	private static int number(Map<String, Object> statusCount) {
		return Integer.parseInt(String.valueOf(statusCount.get(COUNT)));
	}

	/** The workflow cannot count by locality, so each status is counted with the searcher */
	private void countInLocality(InboxContext ctx, List<HashMap<String, Object>> statusCountMap,
			List<String> inputStatuses) {
		ProcessInstanceSearchCriteria processCriteria = ctx.getCriteria().getProcessSearchCriteria();
		for (Map<String, Object> statusCount : statusCountMap) {
			processCriteria.setStatus(new ArrayList<>(List.of(String.valueOf(statusCount.get(STATUS_ID)))));
			int count = fetchCount(ctx);
			if (count == 0)
				statusCount.clear();
			else
				statusCount.put(COUNT, count);
		}
		processCriteria.setStatus(inputStatuses);
	}

	@Override
	public ProcessInstanceResponse getProcessInstances(ProcessInstanceSearchCriteria processCriteria,
			RequestInfo requestInfo, WorkflowService workflowService,
			Map<String, List<String>> tenantAndApplnNumbersMap, List<Object> businessIds, List<String> roles) {
		if (!roles.contains(CITIZEN))
			return workflowService.getProcessInstance(processCriteria, requestInfo);

		List<ProcessInstance> processInstances = new ArrayList<>();
		ProcessInstanceResponse merged = new ProcessInstanceResponse();
		merged.setProcessInstances(processInstances);
		tenantAndApplnNumbersMap.forEach((tenant, applicationNumbers) -> {
			List<String> ofTenant = businessIds.stream().map(String::valueOf).filter(applicationNumbers::contains)
					.toList();
			if (ofTenant.isEmpty())
				return;
			processCriteria.setTenantId(tenant);
			processCriteria.setBusinessIds(ofTenant);
			ProcessInstanceResponse response = workflowService.getProcessInstance(processCriteria, requestInfo);
			merged.setResponseInfo(response.getResponseInfo());
			processInstances.addAll(response.getProcessInstances());
		});
		return merged;
	}
}
