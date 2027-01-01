package org.egov.inbox.service.handler.impl;

import static org.egov.inbox.util.FSMConstants.APPLICATIONSTATUS;
import static org.egov.inbox.util.FSMConstants.CITIZEN_FEEDBACK_PENDING_STATE;
import static org.egov.inbox.util.FSMConstants.COMPLETED_STATE;
import static org.egov.inbox.util.FSMConstants.COUNT;
import static org.egov.inbox.util.FSMConstants.DISPOSED_STATE;
import static org.egov.inbox.util.FSMConstants.DSO_INPROGRESS_STATE;
import static org.egov.inbox.util.FSMConstants.FSM_MODULE;
import static org.egov.inbox.util.FSMConstants.FSM_VEHICLE_TRIP_MODULE;
import static org.egov.inbox.util.FSMConstants.STATUSID;
import static org.egov.inbox.util.FSMConstants.VEHICLE_LOG;
import static org.egov.inbox.util.FSMConstants.WAITING_FOR_DISPOSAL_STATE;
import static org.egov.inbox.util.TLConstants.BUSINESS_SERVICE_PARAM;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.egov.inbox.config.InboxConfiguration;
import org.egov.inbox.model.vehicle.VehicleSearchCriteria;
import org.egov.inbox.model.vehicle.VehicleTripDetail;
import org.egov.inbox.model.vehicle.VehicleTripDetailResponse;
import org.egov.inbox.model.vehicle.VehicleTripSearchCriteria;
import org.egov.inbox.repository.ServiceRequestRepository;
import org.egov.inbox.service.ModuleSearchService;
import org.egov.inbox.service.WorkflowService;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.egov.inbox.util.ErrorConstants;
import org.egov.inbox.web.model.Inbox;
import org.egov.inbox.web.model.VehicleCustomResponse;
import org.egov.inbox.web.model.workflow.BusinessService;
import org.egov.inbox.web.model.workflow.ProcessInstance;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.egov.inbox.web.model.workflow.State;
import org.egov.tracer.model.CustomException;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Inbox of septic tank cleaning. The trips of the vehicles have their own workflow, they are added to the counts and to
 * the rows.
 */
@Service
public class FSMModuleHandler implements ModuleInboxHandler {

	private static final List<String> TRIP_STATES = List.of(WAITING_FOR_DISPOSAL_STATE, DISPOSED_STATE);

	private static final Set<String> STATES_WITH_TRIP = Set.of(DSO_INPROGRESS_STATE, CITIZEN_FEEDBACK_PENDING_STATE,
			COMPLETED_STATE);

	@Autowired
	private InboxConfiguration config;

	@Autowired
	private WorkflowService workflowService;

	@Autowired
	private ServiceRequestRepository serviceRequestRepository;

	@Autowired
	private ModuleSearchService moduleSearchService;

	@Autowired
	private ObjectMapper mapper;

	/** The screen sends fsm in small letters */
	@Override
	public boolean supports(String moduleName) {
		return FSM_MODULE.equalsIgnoreCase(moduleName);
	}

	@Override
	public void fetchApplicationIds(InboxContext ctx) {
		// fsm itself finds the applications
	}

	@Override
	public String getApplicationIdParamKey() {
		return "applicationNos";
	}

	@Override
	public PostAssembleResult enrichStatusCountPostAssemble(InboxContext ctx,
			List<HashMap<String, Object>> statusCountMap, List<String> inputStatuses, List<Inbox> inboxes,
			Integer totalCount) {
		String tenantId = ctx.getCriteria().getTenantId();
		List<Map<String, Object>> tripCounts = fetchTripCounts(tenantId);
		BusinessService tripWorkflow = workflowService.getBusinessService(tenantId, ctx.getRequestInfo(),
				FSM_VEHICLE_TRIP_MODULE);
		List<HashMap<String, Object>> withTrips = new ArrayList<>(statusCountMap);
		withTrips.addAll(toStatusCounts(tripCounts, tripWorkflow));

		int total = totalCount + withTrips.stream()
				.filter(statusCount -> TRIP_STATES.contains(statusCount.get(APPLICATIONSTATUS))
						&& inputStatuses.contains(statusCount.get(STATUSID)))
				.mapToInt(statusCount -> (int) statusCount.get(COUNT)).sum();

		List<String> withTrip = inboxes.stream().map(Inbox::getProcessInstance)
				.filter(process -> process != null && process.getState() != null
						&& STATES_WITH_TRIP.contains(String.valueOf(process.getState().getApplicationStatus())))
				.map(ProcessInstance::getBusinessId).toList();
		addTrips(inboxes, fetchTrips(withTrip, tenantId));

		if (inboxes.isEmpty() && total > 0
				&& !ctx.getModuleSearchCriteria().containsKey(getApplicationIdParamKey()))
			inboxes.addAll(fetchInboxesOfTrips(ctx, inputStatuses, withTrip));

		return new PostAssembleResult(addUpByStatus(withTrips), total);
	}

	private List<HashMap<String, Object>> toStatusCounts(List<Map<String, Object>> tripCounts,
			BusinessService tripWorkflow) {
		List<HashMap<String, Object>> statusCounts = new ArrayList<>();
		if (tripCounts.isEmpty() || tripWorkflow == null)
			return statusCounts;
		for (State state : tripWorkflow.getStates())
			for (Map<String, Object> tripCount : tripCounts)
				if (tripCount.get(APPLICATIONSTATUS).equals(state.getApplicationStatus()))
					statusCounts.add(statusCount(tripCount.get(COUNT), state.getApplicationStatus(), state.getUuid(),
							FSM_VEHICLE_TRIP_MODULE));
		return statusCounts;
	}

	private static void addTrips(List<Inbox> inboxes, List<VehicleTripDetail> trips) {
		for (Inbox inbox : inboxes) {
			if (inbox.getProcessInstance() == null || inbox.getProcessInstance().getBusinessId() == null)
				continue;
			String applicationNo = inbox.getProcessInstance().getBusinessId();
			inbox.getBusinessObject().put(VEHICLE_LOG,
					trips.stream().filter(trip -> applicationNo.equals(trip.getReferenceNo())).toList());
		}
	}

	/** The user asked only for states of trips: no application is in such a state, so they are found by their trips */
	private List<Inbox> fetchInboxesOfTrips(InboxContext ctx, List<String> inputStatuses, List<String> withTrip) {
		List<String> applicationNos = fetchApplicationNosOfTrips(ctx,
				inputStatuses.stream().filter(Objects::nonNull).toList());
		HashMap<String, Object> search = ctx.getModuleSearchCriteria();
		search.put(getApplicationIdParamKey(), applicationNos);
		search.put("applicationStatus", withTrip);

		ProcessInstanceSearchCriteria processCriteria = ctx.getCriteria().getProcessSearchCriteria();
		processCriteria.setBusinessIds(applicationNos);
		processCriteria.setStatus(null);
		Map<String, ProcessInstance> processInstances = workflowService
				.getProcessInstance(processCriteria, ctx.getRequestInfo()).getProcessInstances().stream()
				.collect(Collectors.toMap(ProcessInstance::getBusinessId, Function.identity()));
		JSONArray records = moduleSearchService.fetchModuleObjects(search, processCriteria.getBusinessService(),
				ctx.getCriteria().getTenantId(), ctx.getRequestInfo(), ctx.getSrvMap());
		Map<String, Object> recordsByNo = buildBusinessMap(records, ctx.getSrvMap().get("businessIdProperty"));
		if (recordsByNo.isEmpty() || processInstances.isEmpty())
			return List.of();
		return applicationNos.stream().map(applicationNo -> {
			Inbox inbox = new Inbox();
			inbox.setProcessInstance(processInstances.get(applicationNo));
			inbox.setBusinessObject(ModuleSearchService.toMap((JSONObject) recordsByNo.get(applicationNo)));
			return inbox;
		}).toList();
	}

	/** Pay now and pay later have their own workflows with the same states, the user sees one line for each state */
	private static List<HashMap<String, Object>> addUpByStatus(List<HashMap<String, Object>> statusCountMap) {
		List<HashMap<String, Object>> sums = new ArrayList<>();
		for (HashMap<String, Object> statusCount : statusCountMap) {
			String status = (String) statusCount.get(APPLICATIONSTATUS);
			HashMap<String, Object> sum = sums.stream()
					.filter(other -> ((String) other.get(APPLICATIONSTATUS)).equalsIgnoreCase(status)).findFirst()
					.orElse(null);
			if (sum == null) {
				sums.add(statusCount(statusCount.get(COUNT), status, statusCount.get(STATUSID),
						statusCount.get(BUSINESS_SERVICE_PARAM)));
				continue;
			}
			sum.put(COUNT, (Integer) statusCount.get(COUNT) + (Integer) sum.get(COUNT));
			sum.put(APPLICATIONSTATUS, status);
			sum.put(BUSINESS_SERVICE_PARAM,
					statusCount.get(BUSINESS_SERVICE_PARAM) + "," + sum.get(BUSINESS_SERVICE_PARAM));
			sum.put(STATUSID, statusCount.get(STATUSID) + "," + sum.get(STATUSID));
		}
		return sums;
	}

	private static HashMap<String, Object> statusCount(Object count, String status, Object statusId,
			Object businessService) {
		HashMap<String, Object> statusCount = new HashMap<>();
		statusCount.put(COUNT, count);
		statusCount.put(APPLICATIONSTATUS, status);
		statusCount.put(STATUSID, statusId);
		statusCount.put(BUSINESS_SERVICE_PARAM, businessService);
		return statusCount;
	}

	private List<Map<String, Object>> fetchTripCounts(String tenantId) {
		VehicleSearchCriteria criteria = new VehicleSearchCriteria();
		criteria.setApplicationStatus(TRIP_STATES);
		criteria.setTenantId(tenantId);
		VehicleCustomResponse response = post(config.getVehicleHost() + config.getVehicleApplicationStatusCountPath(),
				criteria, VehicleCustomResponse.class);
		return response == null || response.getApplicationStatusCount() == null ? List.of()
				: response.getApplicationStatusCount();
	}

	private List<VehicleTripDetail> fetchTrips(List<String> applicationNos, String tenantId) {
		VehicleTripSearchCriteria criteria = new VehicleTripSearchCriteria();
		criteria.setApplicationNos(applicationNos);
		criteria.setTenantId(tenantId);
		VehicleTripDetailResponse response = post(config.getVehicleHost() + config.getVehicleSearchTripPath(),
				criteria, VehicleTripDetailResponse.class);
		return response == null || response.getVehicleTripDetail() == null ? List.of()
				: response.getVehicleTripDetail();
	}

	private List<String> fetchApplicationNosOfTrips(InboxContext ctx, List<String> tripStatuses) {
		VehicleTripSearchCriteria criteria = new VehicleTripSearchCriteria();
		criteria.setApplicationStatus(tripStatuses);
		criteria.setTenantId(ctx.getCriteria().getTenantId());
		criteria.setLimit(ctx.getCriteria().getLimit());
		criteria.setOffset(ctx.getCriteria().getOffset());
		VehicleCustomResponse response = post(config.getFsmHost() + config.getFetchApplicationIds(), criteria,
				VehicleCustomResponse.class);
		return response == null || response.getApplicationIdList() == null ? List.of()
				: response.getApplicationIdList();
	}

	private <T> T post(String url, Object criteria, Class<T> type) {
		Object result = serviceRequestRepository.fetchResult(new StringBuilder(url), criteria);
		try {
			return mapper.convertValue(result, type);
		} catch (IllegalArgumentException e) {
			throw new CustomException(ErrorConstants.PARSING_ERROR, "Failed to parse the answer of " + url);
		}
	}
}
