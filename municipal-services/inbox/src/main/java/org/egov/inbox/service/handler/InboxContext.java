package org.egov.inbox.service.handler;

import static org.egov.inbox.util.StreetVendingConstants.APPLICATION_STATUS;
import static org.egov.inbox.util.StreetVendingConstants.STATUS_PARAM;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egov.common.contract.request.RequestInfo;
import org.egov.inbox.web.model.InboxSearchCriteria;
import org.springframework.util.CollectionUtils;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

/**
 * What one inbox request knows so far. It is passed from step to step and to the handler of the module. Handlers keep
 * nothing themselves, as one handler serves all users at the same time.
 */
@Getter
@Setter
@Builder
public class InboxContext {

	private InboxSearchCriteria criteria;

	private RequestInfo requestInfo;

	/**
	 * Search fields of the request, which become the search of the module. Kept here because some filter services put
	 * another map into the criteria for a citizen, which is only for the searcher.
	 */
	private HashMap<String, Object> moduleSearchCriteria;

	/** Workflow states the user may act on: id and name */
	private HashMap<String, String> statusIdNameMap;

	/** Address and field names of the module's search, from service.search.mapping */
	private Map<String, String> srvMap;

	@Builder.Default
	private List<String> businessKeys = new ArrayList<>();

	private boolean searchResultEmpty;

	private Integer totalCount;

	/** Days allowed for a business service, in milliseconds */
	@Builder.Default
	private Map<String, Long> businessServiceSlaMap = new HashMap<>();

	/** Days allowed for each state of a business service, in milliseconds */
	@Builder.Default
	private Map<String, Map<String, Long>> stateSlaMap = new HashMap<>();

	/** Exact counts by status, only from modules that know them */
	private Map<String, Integer> statusCounts;

	/**
	 * The application numbers found by the searcher become the search of the module itself.
	 *
	 * @param paramKey search field of the module for application numbers
	 * @param ids      application numbers, empty means nothing was found and the module need not be asked
	 */
	public void useApplicationIds(String paramKey, List<String> ids) {
		if (CollectionUtils.isEmpty(ids)) {
			searchResultEmpty = true;
			return;
		}
		moduleSearchCriteria.put(paramKey, ids);
		businessKeys.addAll(ids);
	}

	/** The searcher has already applied the status, so only a status given by the user goes to the module */
	public void keepOnlyRequestedStatus() {
		if (searchResultEmpty)
			return;
		moduleSearchCriteria.remove(STATUS_PARAM);
		if (moduleSearchCriteria.containsKey(APPLICATION_STATUS))
			moduleSearchCriteria.put(STATUS_PARAM, moduleSearchCriteria.get(APPLICATION_STATUS));
	}
}
