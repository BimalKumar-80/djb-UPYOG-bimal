package org.egov.inbox.service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

import org.egov.common.contract.request.RequestInfo;
import org.egov.inbox.config.InboxConfiguration;
import org.egov.inbox.repository.ServiceRequestRepository;
import org.egov.inbox.util.ErrorConstants;
import org.egov.inbox.util.FSMConstants;
import org.egov.inbox.web.model.RequestInfoWrapper;
import org.egov.tracer.model.CustomException;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;
import org.springframework.util.ObjectUtils;
import org.springframework.util.StringUtils;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;

import lombok.extern.slf4j.Slf4j;

/**
 * Searches the records of a module at the address given in service.search.mapping.
 */
@Slf4j
@Service
public class ModuleSearchService {

	/** Search fields that have another name in the modules */
	private static final Map<String, String> MODULE_FIELD_NAMES = Map.of("appStatus", "applicationStatus",
			"consumerNo", "connectionNumber");

	private final InboxConfiguration config;

	private final ServiceRequestRepository serviceRequestRepository;

	private final ObjectMapper mapper;

	@Autowired
	public ModuleSearchService(InboxConfiguration config, ServiceRequestRepository serviceRequestRepository,
			ObjectMapper mapper) {
		this.config = config;
		this.serviceRequestRepository = serviceRequestRepository;
		this.mapper = mapper;
		this.mapper.configure(SerializationFeature.FAIL_ON_EMPTY_BEANS, false);
	}

	/** Address and field names for these business services, which must all belong to one module. FSM may mix its own */
	public Map<String, String> fetchAppropriateServiceMap(List<String> businessServiceName, String moduleName) {
		String key = findKey(config.getServiceSearchMapping(), businessServiceName.get(0));
		if (!FSMConstants.FSM_MODULE.equalsIgnoreCase(moduleName)
				&& !businessServiceName.stream().allMatch(key::contains)) {
			throw new CustomException("EG_INBOX_SEARCH_ERROR", "Cross module search is NOT allowed.");
		}
		return config.getServiceSearchMapping().get(key);
	}

	/** Address and field names of the connections a bill amendment belongs to */
	public Map<String, String> fetchConnectionServiceMap(String businessService) {
		return config.getBsServiceSearchMapping().get(findKey(config.getBsServiceSearchMapping(), businessService));
	}

	private static String findKey(Map<String, Map<String, String>> mapping, String businessService) {
		return mapping.keySet().stream().filter(key -> key.contains(businessService)).findFirst()
				.orElseThrow(() -> new CustomException("EG_INBOX_SEARCH_ERROR",
						"Inbox service is not configured for the provided business services"));
	}

	/** Records of the module */
	public JSONArray fetchModuleObjects(HashMap<String, Object> moduleSearchCriteria,
			List<String> businessServiceName, String tenantId, RequestInfo requestInfo, Map<String, String> srvMap) {
		HashMap<String, Object> search = new HashMap<>();
		moduleSearchCriteria.forEach((param, value) -> search
				.put(value instanceof Collection ? param : MODULE_FIELD_NAMES.getOrDefault(param, param), value));
		return search(search, businessServiceName, tenantId, requestInfo, srvMap);
	}

	/** Records of the module, all of them and with the fields just as given */
	public JSONArray fetchModuleSearchObjects(HashMap<String, Object> moduleSearchCriteria,
			List<String> businessServiceName, String tenantId, RequestInfo requestInfo, Map<String, String> srvMap) {
		HashMap<String, Object> search = new HashMap<>(moduleSearchCriteria);
		search.remove("limit");
		return search(search, businessServiceName, tenantId, requestInfo, srvMap);
	}

	private JSONArray search(Map<String, Object> search, List<String> businessServiceName, String tenantId,
			RequestInfo requestInfo, Map<String, String> srvMap) {
		if (CollectionUtils.isEmpty(srvMap) || ObjectUtils.isEmpty(srvMap.get("searchPath"))) {
			throw new CustomException(ErrorConstants.INVALID_MODULE_SEARCH_PATH,
					"search path not configured for the businessService : " + businessServiceName);
		}
		StringBuilder url = new StringBuilder(srvMap.get("searchPath")).append("?tenantId=").append(tenantId);
		search.forEach((param, value) -> {
			if (value != null && !param.equalsIgnoreCase("tenantId"))
				url.append("&").append(param).append("=").append(value instanceof Collection<?> values
						? StringUtils.collectionToCommaDelimitedString(values) : value);
		});
		log.info("Searching {} by {}", srvMap.get("searchPath"), search.keySet());

		Object result = serviceRequestRepository.fetchResult(url,
				RequestInfoWrapper.builder().requestInfo(requestInfo).build());
		Map<?, ?> response;
		try {
			response = mapper.convertValue(result, Map.class);
		} catch (IllegalArgumentException e) {
			throw new CustomException(ErrorConstants.PARSING_ERROR, "Failed to parse response of the module search");
		}
		try {
			return new JSONObject(response).getJSONArray(srvMap.get("dataRoot"));
		} catch (Exception e) {
			throw new CustomException(ErrorConstants.INVALID_MODULE_DATA,
					"search api could not find data in dataroot " + srvMap.get("dataRoot"));
		}
	}

	public static Map<String, Object> toMap(JSONObject object) throws JSONException {
		Map<String, Object> map = new HashMap<>();
		if (object == null)
			return map;
		Iterator<String> keys = object.keys();
		while (keys.hasNext()) {
			String key = keys.next();
			map.put(key, toPlain(object.get(key)));
		}
		return map;
	}

	private static List<Object> toList(JSONArray array) throws JSONException {
		List<Object> list = new ArrayList<>();
		for (int i = 0; i < array.length(); i++)
			list.add(toPlain(array.get(i)));
		return list;
	}

	private static Object toPlain(Object value) {
		if (value instanceof JSONArray array)
			return toList(array);
		if (value instanceof JSONObject object)
			return toMap(object);
		return value;
	}
}
