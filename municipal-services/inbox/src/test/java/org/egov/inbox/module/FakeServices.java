package org.egov.inbox.module;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.Executors;
import java.util.concurrent.locks.LockSupport;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * Stands in for every service the inbox calls (workflow, searcher, user, MDMS, Elasticsearch and the
 * module services) and keeps a note of each call, so a test can check both the calls and the answer.
 */
class FakeServices {

	static final String UNKNOWN_MOBILE = "9000000000";
	private static final long DAY = 86400000L;
	/** Keeps the dates away from whole days, where the days left would change with the millisecond */
	private static final long SIX_HOURS = DAY / 4;
	private static final List<String> IDS = Arrays.asList("A-1", "A-2");

	/** Names under which the module services return their records */
	private static final String[] RECORD_ROOTS = { "Licenses", "BPA", "Noc", "fsm", "vehicleTrip",
			"SewerageConnections", "WaterConnection", "ServiceWrappers", "Properties", "Amendments", "Assets",
			"hallsBookingApplication", "cndApplicationDetail", "EwasteApplication", "mobileToiletBookingDetails",
			"PetRegistrationApplications", "SVDetail", "treePruningBookingDetails", "waterTankerBookingDetail",
			"Applications", "challans", "garbageAccounts", "FireNOCs" };

	/** Names under which the searcher returns its rows */
	private static final String[] SEARCHER_ROOTS = { "Properties", "Licenses", "BPAs", "BPA", "Noc",
			"PetRegistrationApplications", "Asset", "EwasteApplication", "hallsBookingApplication", "StreetVending",
			"waterTankerBookingDetail", "mobileToiletBookingDetails", "treePruningBookingDetails",
			"cndApplicationDetail", "ServiceRequests", "BillAmendments", "Amendments", "WaterConnections",
			"SewerageConnections", "Applications", "challanApplication", "garbageAccounts", "FireNOCs" };

	private final ObjectMapper mapper = new ObjectMapper();
	private final List<String> calls = Collections.synchronizedList(new ArrayList<>());
	private final HttpServer server;
	private volatile String stopped = "";
	private volatile String refusing = "";
	private volatile String hanging = "";
	private volatile List<String> situation = Collections.emptyList();

	FakeServices() {
		// Without this every answer waits a moment on Linux, and the image build takes ten minutes longer
		System.setProperty("sun.net.httpserver.nodelay", "true");
		try {
			server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 50);
		} catch (IOException e) {
			throw new IllegalStateException(e);
		}
		server.setExecutor(Executors.newCachedThreadPool(r -> {
			Thread t = new Thread(r);
			t.setDaemon(true);
			return t;
		}));
		server.createContext("/", this::handle);
		server.start();
	}

	String url() {
		return "http://127.0.0.1:" + server.getAddress().getPort();
	}

	List<String> takeCalls() {
		synchronized (calls) {
			List<String> taken = new ArrayList<>(calls);
			calls.clear();
			return taken;
		}
	}

	/** Services whose path contains this text drop the connection; empty means all are running */
	void stop(String pathPart) {
		stopped = pathPart;
	}

	/** Services whose path contains this text take the request and do not answer, until this is called with "" */
	void hang(String pathPart) {
		hanging = pathPart;
	}

	/** Services whose path contains this text answer 400 with an error */
	void refuse(String pathPart) {
		refusing = pathPart;
	}

	/** What is special about the data this time, for example "no employee" */
	void situation(String... names) {
		situation = Arrays.asList(names);
	}

	private boolean is(String name) {
		return situation.contains(name);
	}

	private void handle(HttpExchange exchange) throws IOException {
		try {
			String path = exchange.getRequestURI().getPath().replaceAll("/+", "/");
			Map<String, String> query = new TreeMap<>();
			String raw = exchange.getRequestURI().getRawQuery();
			if (raw != null)
				for (String pair : raw.split("&")) {
					String[] kv = pair.split("=", 2);
					query.put(kv[0], kv.length > 1 ? URLDecoder.decode(kv[1], "UTF-8") : "");
				}
			byte[] sent = read(exchange.getRequestBody());
			Object body = sent.length == 0 ? null : mapper.readValue(sent, Object.class);
			String call = exchange.getRequestMethod() + " " + path + (query.isEmpty() ? "" : " " + query) + " "
					+ Answers.normalise(body);
			boolean dropped = !stopped.isEmpty() && path.contains(stopped);
			// Java may send a request again by itself when the connection is dropped; note it once
			if (!dropped || calls.isEmpty() || !calls.get(calls.size() - 1).equals(call))
				calls.add(call);
			if (dropped)
				return;
			while (!hanging.isEmpty() && path.contains(hanging))
				LockSupport.parkNanos(50_000_000L);
			boolean refused = !refusing.isEmpty() && path.contains(refusing);
			byte[] answer = mapper.writeValueAsBytes(refused
					? map("Errors", Collections.singletonList(map("code", "REFUSED", "message", "not allowed")))
					: reply(path, query, body));
			exchange.getResponseHeaders().add("Content-Type", "application/json");
			exchange.sendResponseHeaders(refused ? 400 : 200, answer.length);
			exchange.getResponseBody().write(answer);
		} finally {
			exchange.close();
		}
	}

	private static byte[] read(InputStream in) throws IOException {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		byte[] buffer = new byte[4096];
		for (int n = in.read(buffer); n > 0; n = in.read(buffer))
			out.write(buffer, 0, n);
		return out.toByteArray();
	}

	private Object reply(String path, Map<String, String> query, Object body) {
		if (path.contains("/businessservice/_search"))
			return businessServices(query.get("businessServices"));
		if (path.endsWith("/process/_count"))
			return 7;
		if (path.endsWith("/_nearingslacount"))
			return 1;
		if (path.endsWith("/_statuscount"))
			return statusCount(query.get("businessService"));
		if (path.contains("/egov-wf/process/_search"))
			return processInstances(query.get("businessIds"), query.get("status"));
		if (path.contains("/egov-searcher/"))
			return searcherRows(body);
		if (path.startsWith("/user/"))
			return map("user", String.valueOf(body).contains(UNKNOWN_MOBILE) ? Collections.emptyList()
					: Collections.singletonList(user()));
		if (path.contains("/_encrypt"))
			return encrypted(body);
		if (path.contains("mdms"))
			return masters();
		if (path.contains("hrms"))
			return employees();
		if (path.contains("getChartV2"))
			return map("responseData", map("chartType", "metric", "data", Collections.singletonList(
					map("headerName", "Total", "headerValue", 1234.5, "headerSymbol", "number"))));
		if (path.startsWith("/audit-index/"))
			return auditHits();
		if (path.startsWith("/new-inbox/"))
			return newInboxHits();
		if (path.startsWith("/water-services/"))
			return connectionHits("NewWS1");
		if (path.startsWith("/sewerage-services/"))
			return connectionHits("NewSW1");
		if (path.contains("fetchApplicationStatusCount"))
			return map("applicationStatusCount", Collections
					.singletonList(map("count", 1, "applicationstatus", "WAITING_FOR_DISPOSAL")));
		if (path.contains("searchTrip"))
			return map("vehicleTripDetail", !is("vehicle trips") ? Collections.emptyList()
					: Collections.singletonList(map("id", "T-1", "referenceNo", "A-1", "status", "ACTIVE")));
		if (path.contains("fetchApplicationIds"))
			return map("applicationIds", IDS);
		if (path.startsWith("/challan-generation/"))
			return records("challanNo");
		if (path.startsWith("/gc-services/"))
			return records("grbgApplicationNumber");
		return records("applicationNo");
	}

	private Object businessServices(String codes) {
		List<Object> services = new ArrayList<>();
		for (String code : codes.split(","))
			services.add(map("tenantId", "dl.djb", "uuid", "B-" + code, "businessService", code, "business", "x",
					"businessServiceSla", 10 * DAY, "states", Arrays.asList(state(code, "PENDING", "EMPLOYEE"),
							state(code, "APPROVAL", "EMPLOYEE,CITIZEN"), state(code, "OTHER_OFFICE", "APPROVER"),
							state(code, "WAITING_FOR_DISPOSAL", "FSM_DSO"), state(code, "ASSIGNED", "WT_VENDOR"),
							map("uuid", "S-" + code + "-NEW", "tenantId", "dl.djb"))));
		return map("BusinessServices", services);
	}

	private Map<String, Object> state(String code, String name, String roles) {
		String uuid = "S-" + code + "-" + name;
		return map("uuid", uuid, "tenantId", "dl.djb", "state", name, "applicationStatus", name, "sla", 4 * DAY,
				"actions", Collections.singletonList(map("uuid", "ACT", "active", true, "action", "FORWARD", "currentState", uuid,
						"nextState", uuid, "roles", Arrays.asList(roles.split(",")))));
	}

	private Object employees() {
		if (is("no employee"))
			return map("Employees", Collections.emptyList());
		List<Object> areas = new ArrayList<>();
		areas.add(map("zone", "ZRO-1", "isActive", true));
		if (is("several zones")) {
			areas.add(map("zone", "ZRO-7", "isActive", null));
			areas.add(map("zone", "ZRO-9", "isActive", false));
			areas.add(map("zone", "North Zone", "isActive", true));
			areas.add(map("isActive", true));
		}
		return map("Employees", Collections
				.singletonList(map("uuid", "U-9", "jurisdictions", is("no area") ? Collections.emptyList() : areas)));
	}

	private Object statusCount(String code) {
		List<Object> counts = new ArrayList<>();
		for (String name : new String[] { "PENDING", "APPROVAL" })
			counts.add(map("count", 3, "applicationstatus", name, "statusid", "S-" + code + "-" + name,
					"businessservice", code));
		return counts;
	}

	private Object processInstances(String businessIds, String status) {
		List<Object> instances = new ArrayList<>();
		// An application is never in a state of a vehicle trip, so the first search by state finds nothing
		if (is("no workflow records") || is("only trips") && status != null)
			return map("ProcessInstances", instances);
		for (String id : (businessIds == null ? "A-1,A-2" : businessIds).split(","))
			instances.add(map("id", "PI-" + id, "tenantId", "dl.djb", "businessId", id, "businessService", "x",
					"moduleName", "m", "state",
					state("x", is("vehicle trips") ? "DSO_INPROGRESS" : "PENDING", "EMPLOYEE")));
		return map("ProcessInstances", instances);
	}

	/** One row when a locality is asked for, otherwise both */
	private Object searcherRows(Object body) {
		List<Object> rows = new ArrayList<>();
		List<String> found = is("nothing found") ? Collections.emptyList()
				: String.valueOf(body).contains("locality=") ? IDS.subList(1, 2) : IDS;
		for (String id : found) {
			Map<String, Object> row = map("tenantid", is("two offices") && id.equals("A-2") ? "dl.ndmc" : "dl.djb", "consumercode", "C-" + id);
			for (String key : new String[] { "acknowldgementnumber", "applicationnumber", "applicationno",
					"application_no", "application_number", "booking_no", "requestid", "servicerequestid",
					"amendmentid", "uuid", "challanno" })
				row.put(key, id);
			rows.add(row);
		}
		Map<String, Object> reply = new LinkedHashMap<>();
		for (String root : SEARCHER_ROOTS)
			reply.put(root, rows);
		reply.put("TotalCount", Collections.singletonList(map("count", is("nothing counted") ? 0.0 : (double) rows.size())));
		reply.put("totalCount", Collections.singletonList(map("totalcount", (double) rows.size())));
		reply.put("vendor", Collections.singletonList(map("id", "V-1")));
		return reply;
	}

	/** Records of a module, which keeps its application number in the given field */
	private Object records(String numberField) {
		if (is("answer without records"))
			return map("ResponseInfo", null);
		List<Object> records = new ArrayList<>();
		for (String id : is("no records") ? Collections.<String>emptyList() : IDS) {
			Map<String, Object> record = record(id);
			record.put(numberField, id);
			records.add(record);
		}
		Map<String, Object> reply = new LinkedHashMap<>();
		for (String root : RECORD_ROOTS)
			reply.put(root, records);
		if (!is("no status counts"))
			reply.put("statusCounts", map("PENDING", 2, "APPROVAL", 1));
		return reply;
	}

	private Map<String, Object> record(String id) {
		Map<String, Object> record = map("tenantId", "dl.djb", "consumerCode", "C-" + id, "connectionNo", "C-" + id,
				"service", map("serviceRequestId", id), "owners",
				Arrays.asList(map("name", "Owner", "documents", Collections.singletonList(map("type", "ID")))), "tags",
				Arrays.asList("a", Arrays.asList(1, 2)));
		for (String key : new String[] { "applicationNo", "applicationNumber", "acknowldgementNumber", "bookingNo",
				"requestId", "amendmentId", "id" })
			record.put(key, id);
		return record;
	}

	private Object connectionHits(String businessService) {
		long changed = System.currentTimeMillis() - (is("late") ? 9 : 3) * DAY - SIX_HOURS;
		List<Object> hits = new ArrayList<>();
		for (String id : is("nothing found") ? Collections.<String>emptyList() : IDS) {
			Map<String, Object> data = record(id);
			data.put("additionalDetails", is("no application date") ? map("locality", "L")
					: map("appCreatedDate", changed));
			if (is("no details"))
				data.remove("additionalDetails");
			Map<String, Object> history = map("businessService", businessService, "auditDetails",
					map("lastModifiedTime", changed), "state", map("state", "PENDING"));
			if (is("state limit in history"))
				history.put("stateSla", 5 * DAY);
			if (is("history without dates"))
				history.remove("auditDetails");
			if (!is("no history") || id.equals("A-1"))
				data.put("history", Collections.singletonList(history));
			hits.add(map("_source", map("Data", data)));
		}
		Object total = is("old total") ? (Object) hits.size() : map("value", hits.size(), "relation", "eq");
		return map("hits", map("total", total, "hits", hits));
	}

	private Object newInboxHits() {
		long threeDaysAgo = System.currentTimeMillis() - 3 * DAY - SIX_HOURS;
		List<Object> hits = new ArrayList<>();
		for (String id : IDS)
			hits.add(map("_source", map("Data", map("applicationNo", id, "auditDetails",
					map("createdTime", threeDaysAgo, "lastModifiedTime", threeDaysAgo), "currentProcessInstance",
					map("id", "PI-" + id, "businessId", id, "businessService", "PQM", "state",
							state("PQM", "PENDING", "EMPLOYEE"))))));
		return map("hits", map("total", map("value", 2, "relation", "eq"), "hits", hits), "aggregations",
				map("statusCount", map("buckets",
						Collections.singletonList(map("key", "S-PQM-PENDING", "doc_count", 2)))));
	}

	private Object auditHits() {
		Map<String, Object> data = map("timestamp", 1700000000000L, "userId", "U-1", "plainAccessRequest",
				map("plainRequestFields", Collections.singletonList("mobileNumber")));
		return map("hits", map("total", map("value", 1, "relation", "eq"), "hits",
				Collections.singletonList(map("_source", map("Data", data)))));
	}

	private Object user() {
		return map("uuid", "U-1", "name", "Test Citizen", "createdDate", "01-01-2024 10:00:00", "lastModifiedDate",
				"02-01-2024 10:00:00", "dob", "1990-01-01", "pwdExpiryDate", "01-01-2025 10:00:00", "roles",
				is("architect") ? Arrays.asList(map("code", "CITIZEN"), map("code", "BPA_ARCHITECT"))
						: Collections.singletonList(map("code", "CITIZEN", "name", "Citizen")));
	}

	@SuppressWarnings("unchecked")
	private Object encrypted(Object body) {
		List<Object> values = new ArrayList<>();
		for (Object request : (List<Object>) ((Map<String, Object>) body).get("encryptionRequests"))
			values.add(hide(((Map<String, Object>) request).get("value")));
		return values;
	}

	private Object hide(Object value) {
		if (value instanceof List) {
			List<Object> list = new ArrayList<>();
			((List<?>) value).forEach(v -> list.add(hide(v)));
			return list;
		}
		if (value instanceof Map) {
			Map<Object, Object> result = new LinkedHashMap<>();
			((Map<?, ?>) value).forEach((k, v) -> result.put(k, hide(v)));
			return result;
		}
		return value == null ? null : "1|" + value;
	}

	private Object masters() {
		List<Object> policies = new ArrayList<>();
		for (String model : new String[] { "InboxWnS", "User" })
			policies.add(map("model", model, "uniqueIdentifier", map("name", "id", "jsonPath", "id"), "attributes",
					Collections.singletonList(map("name", "mobileNumber", "jsonPath", "mobileNumber", "patternId", "p",
							"defaultVisibility", "PLAIN")),
					"roleBasedDecryptionPolicy", Collections.emptyList()));
		Map<String, Object> security = map("SecurityPolicy", policies, "MaskingPatterns", Collections.emptyList(),
				"DecryptionABAC", Collections.emptyList(), "EncryptionPolicy", Collections.emptyList());
		Map<String, Object> newInbox = map("module", "pqm", "index", "new-inbox", "allowedSearchCriteria",
				Arrays.asList(map("name", "tenantId", "path", "Data.tenantId.keyword", "isMandatory", true),
						map("name", "status", "path", "Data.currentProcessInstance.state.uuid.keyword", "isMandatory",
								false),
						map("name", "applicationNo", "path", "Data.applicationNo.keyword", "isMandatory", false,
								"operator", "WILDCARD"),
						map("name", "fromDate", "path", "Data.auditDetails.createdTime", "isMandatory", false,
								"operator", "GTE")),
				"sortBy", map("path", "Data.auditDetails.createdTime", "defaultOrder", "DESC"), "sourceFilterPathList",
				Arrays.asList("Data.applicationNo", "Data.currentProcessInstance"));
		Map<String, Object> dashboard = map("AggregationData",
				Collections.singletonList(map("module", "ws", "visualizationCode", Arrays.asList(
						map("code", "totalCollection", "dateRange", 0), map("code", "lastMonth", "dateRange", 1)))),
				"ElasticSearchQueries",
				Collections.singletonList(map("indexKey", "AUDIT", "indexName", "audit-index", "query",
						"{\"from\":$offset,\"size\":$limit,\"sort\":\"$sortOrder\",\"from_date\":$fromDate,\"to_date\":$toDate,\"ids\":\"$uuid\"}",
						"placeHolders",
						Arrays.asList("$offset", "$limit", "$sortOrder", "$fromDate", "$toDate", "$uuid"))));
		return map("MdmsRes", map("DataSecurity", security, "INBOX",
				map("InboxQueryConfiguration", Collections.singletonList(newInbox)), "inbox-dss", dashboard));
	}

	static Map<String, Object> map(Object... pairs) {
		Map<String, Object> map = new LinkedHashMap<>();
		for (int i = 0; i < pairs.length; i += 2)
			map.put((String) pairs[i], pairs[i + 1]);
		return map;
	}
}
