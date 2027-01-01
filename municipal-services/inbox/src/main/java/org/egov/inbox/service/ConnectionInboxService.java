package org.egov.inbox.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.egov.inbox.repository.ElasticSearchRepository;
import org.egov.inbox.service.handler.InboxContext;
import org.egov.inbox.web.model.Inbox;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Inbox rows of water and sewerage connections. Both are read from Elasticsearch, with the days left for each row.
 */
@Service
public class ConnectionInboxService {

	@Autowired
	private ElasticSearchRepository elasticSearchRepository;

	@Autowired
	private SlaCalculator slaCalculator;

	@Autowired
	private ObjectMapper mapper;

	public List<Inbox> fetchInboxes(InboxContext ctx) {
		JsonNode hits = mapper.convertValue(
				elasticSearchRepository.elasticSearchApplications(ctx.getCriteria(), (List<String>) null),
				JsonNode.class).get("hits");
		// Elasticsearch 7 and later: an object with the value, before: a plain number
		JsonNode total = hits.get("total");
		ctx.setTotalCount(total.isObject() ? total.get("value").asInt() : total.asInt());

		List<Inbox> inboxes = new ArrayList<>();
		for (JsonNode hit : hits.get("hits"))
			inboxes.add(toInbox(ctx, hit.get("_source").get("Data")));
		return inboxes;
	}

	private Inbox toInbox(InboxContext ctx, JsonNode data) {
		Map<String, Object> record = mapper.convertValue(data, new TypeReference<Map<String, Object>>() {
		});
		JSONObject businessObject = new JSONObject();
		businessObject.put("Data", data);
		businessObject.put("serviceSLA", slaCalculator.daysLeftForService(ctx.getBusinessServiceSlaMap(), record));
		businessObject.put("stateSLA", slaCalculator.daysLeftForState(ctx.getStateSlaMap(), record));
		Inbox inbox = new Inbox();
		inbox.setBusinessObject(ModuleSearchService.toMap(businessObject));
		return inbox;
	}
}
