package org.egov.inbox.module;

import static org.egov.inbox.module.FakeServices.map;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

import org.egov.InboxApplication;
import org.egov.inbox.config.InboxConfiguration;
import org.egov.inbox.service.handler.ModuleInboxHandler;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Sends real requests to the whole service for every module and compares the calls it makes and the
 * answer it gives with the recorded ones in src/test/resources/inbox-answers.
 *
 * To record again after an intended change: run with -Dinbox.answers.record=true and read the
 * difference before committing it.
 */
@ExtendWith(OutputCaptureExtension.class)
@SpringBootTest(classes = InboxApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class InboxModulesTest {

	private static final FakeServices SERVICES = new FakeServices();
	private static final Path FOLDER = Paths.get("src/test/resources/inbox-answers");

	/** module name, then the business services the screen sends */
	private static final String[][] MODULES = {
			{ "ws-services", "NewWS1,ModifyWSConnection,DisconnectWSConnection,mutationWSConnection,WSReconnection" },
			{ "sw-services", "NewSW1,ModifySWConnection,DisconnectSWConnection" },
			{ "PT", "PT.CREATE,PT.MUTATION,PT.UPDATE" },
			{ "pt-services", "PT.CREATE,PT.MUTATION,PT.UPDATE" },
			{ "tl-services", "NewTL,EDITRENEWAL,DIRECTRENEWAL" },
			{ "BPAREG", "ARCHITECT,ENGINEER,STRUCTURALENGINEER,BUILDER" },
			{ "bpa-services", "BPA_LOW,BPA,BPA_OC" },
			{ "noc-services", "FIRE_NOC_SRV,AIRPORT_NOC_SRV" },
			{ "fsm", "FSM" },
			{ "FSM", "FSM,FSM_VEHICLE_TRIP" },
			{ "pet-services", "ptr" },
			{ "asset-services", "asset-create" },
			{ "ewaste-services", "ewst" },
			{ "chb-services", "booking-refund" },
			{ "sv-services", "street-vending" },
			{ "request-service.water_tanker", "watertanker" },
			{ "request-service.water_tanker_fixedpoint", "watertanker-fixedpoint" },
			{ "request-service.watertanker_fixedpoint", "watertanker-fixedpoint" },
			{ "request-service.mobile_toilet", "mobileToilet" },
			{ "request-service.tree_pruning", "treePruning" },
			{ "cnd-service", "cnd" },
			{ "pgr-ai-services", "PGRAI" },
			{ "bsWs-service", "WS.AMENDMENT" },
			{ "bsSw-service", "SW.AMENDMENT" },
			{ "NDC", "ndc-services" },
			{ "Challan_Generation", "Challan_Generation" },
			{ "garbage-service", "garbage-service" },
			{ "fireNoc", "FIRENOC" } };

	/** Every number field a module screen can search by */
	private static final String[] NUMBER_FIELDS = { "applicationNumber", "applicationNo", "applicationNumbers",
			"applicationNos", "acknowledgementIds", "bookingNo", "requestId", "serviceRequestId", "sourceRefId",
			"propertyId", "consumerNo", "consumerCode", "licenseNumber", "approvalNo" };

	@Autowired
	private TestRestTemplate client;
	@Autowired
	private ConfigurableEnvironment environment;
	@Autowired
	private InboxConfiguration configuration;
	@Autowired
	private List<ModuleInboxHandler> handlers;

	@DynamicPropertySource
	static void useFakeServices(DynamicPropertyRegistry registry) throws IOException {
		Map<String, String> settings = new LinkedHashMap<>();
		PropertiesLoaderUtils.loadProperties(new ClassPathResource("application.properties")).forEach((key, value) -> {
			if (String.valueOf(value).contains("http"))
				settings.put((String) key, ((String) value).replaceAll("https?://[^/\"\\s]+", SERVICES.url()));
		});
		settings.put("egov.enc.host", SERVICES.url());
		settings.put("spring.datasource.url", "jdbc:postgresql://127.0.0.1:1/none");
		settings.put("spring.kafka.bootstrap-servers", "127.0.0.1:1");
		settings.put("server.tomcat.threads.max", "8");
		settings.put("service.call.read.timeout.ms", "3000");
		settings.forEach((key, value) -> registry.add(key, () -> value));
	}

	static Stream<String> modules() {
		return Stream.of(MODULES).map(m -> m[0]);
	}

	@AfterEach
	void allServicesRunning() {
		SERVICES.stop("");
		SERVICES.refuse("");
		SERVICES.hang("");
		SERVICES.situation();
		configuration.setEmployeeZoneRequired(false);
	}

	@Test
	void everyServiceAddressPointsToTheFakeServices() {
		List<String> outside = new ArrayList<>();
		environment.getPropertySources().forEach(source -> {
			if (source instanceof EnumerablePropertySource)
				for (String key : ((EnumerablePropertySource<?>) source).getPropertyNames())
					if (key.endsWith(".host") && String.valueOf(environment.getProperty(key)).startsWith("http")
							&& !environment.getProperty(key).startsWith(SERVICES.url()))
						outside.add(key);
		});
		assertEquals(Collections.emptyList(), outside);
	}

	@ParameterizedTest(name = "{0}")
	@MethodSource("modules")
	void moduleAnswersAsRecorded(String module) throws IOException {
		Map<String, Object> bodies = new LinkedHashMap<>();
		bodies.put("open the inbox", inbox(module, "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"), null, null));
		bodies.put("newest first", inbox(module, "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "DESC"), null, null));
		bodies.put("sort order without a field", inbox(module, "EMPLOYEE", map("sortOrder", "ASC"), null, null));
		bodies.put("no sort order", inbox(module, "EMPLOYEE", map(), null, null));
		bodies.put("by mobile number",
				inbox(module, "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "DESC", "mobileNumber", "9999999999"), null, null));
		bodies.put("by unknown mobile number", inbox(module, "EMPLOYEE",
				map("sortBy", "createdTime", "sortOrder", "ASC", "mobileNumber", FakeServices.UNKNOWN_MOBILE), null, null));
		bodies.put("by number fields", inbox(module, "EMPLOYEE", numberFields(), null, null));
		bodies.put("by locality", inbox(module, "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC", "locality", "LOC1"), null, null));
		bodies.put("by status", inbox(module, "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"),
				"S-" + businessServices(module)[0] + "-PENDING", null));
		bodies.put("assigned to me", inbox(module, "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"), null, "U-9"));
		bodies.put("other module fields", inbox(module, "EMPLOYEE",
				map("sortBy", "createdTime", "sortOrder", "ASC", "applicationType", "NEW", "applicationStatus", "PENDING", "serviceCode", "S1",
						"vendingType", "FIXED", "vendingZone", "Z1", "communityHallCode", "H1", "businessService",
						"WS", "assignee", "U-9", "zone", "ZRO-1"),
				null, null));
		bodies.put("citizen", inbox(module, "CITIZEN", map("sortBy", "createdTime", "sortOrder", "ASC"), null, null));
		bodies.put("no search fields at all", inbox(module, "EMPLOYEE", null, null, null));
		Map<String, String> answers = new LinkedHashMap<>();
		bodies.forEach((name, body) -> record(answers, name, "/inbox/v1/_search", body));
		compare(fileName(module), answers);
	}

	@Test
	void otherAddressesAnswerAsRecorded() throws IOException {
		Map<String, String> answers = new LinkedHashMap<>();
		Map<String, Object> search = map("tenantId", "dl.djb", "applicationNo", "A", "fromDate", 1700000000000L,
				"sortOrder", "ASC");
		record(answers, "new inbox", "/inbox/v2/_search", newInbox(search, null));
		record(answers, "new inbox, chosen status", "/inbox/v2/_search",
				newInbox(map("tenantId", "dl.djb"), "S-PQM-PENDING"));
		record(answers, "new inbox, needed field missing", "/inbox/v2/_search",
				newInbox(map("applicationNo", "A"), null));
		record(answers, "new inbox, no such module", "/inbox/v2/_search",
				inbox("none", "EMPLOYEE", map("tenantId", "dl.djb"), null, null));
		record(answers, "new inbox, chosen fields", "/inbox/v2/_getFields",
				map("RequestInfo", requestInfo("EMPLOYEE"), "SearchCriteria", map("tenantId", "dl.djb", "moduleName",
						"pqm", "offset", 0, "limit", 10, "moduleSearchCriteria", map("tenantId", "dl.djb"))));
		record(answers, "new inbox, lists, dates and person", "/inbox/v2/_search", newInboxWithEverything());
		record(answers, "new inbox, field not in the master", "/inbox/v2/_search",
				newInbox(map("tenantId", "dl.djb", "strange", "x"), null));
		record(answers, "new inbox, needed field empty", "/inbox/v2/_search", newInbox(map("tenantId", ""), null));
		record(answers, "new inbox, chosen fields, needed field empty", "/inbox/v2/_getFields",
				map("RequestInfo", requestInfo("EMPLOYEE"), "SearchCriteria", map("tenantId", "dl.djb", "moduleName",
						"pqm", "moduleSearchCriteria", map("tenantId", "", "sortOrder", "ASC"))));
		record(answers, "new inbox, role without work", "/inbox/v2/_search",
				newInbox("NONE", map("tenantId", "dl.djb"), null));
		record(answers, "dashboard figures", "/inbox/v1/dss/_search",
				map("RequestInfo", requestInfo("EMPLOYEE"), "tenantId", "dl.djb", "module", "ws"));
		record(answers, "dashboard figures without login details", "/inbox/v1/dss/_search",
				map("tenantId", "dl.djb", "module", "ws"));
		record(answers, "dashboard figures, no such module", "/inbox/v1/dss/_search",
				map("tenantId", "dl.djb", "module", "none"));
		record(answers, "who saw my data", "/inbox/v1/elastic/_search",
				map("RequestInfo", requestInfo("CITIZEN"), "InboxElasticSearchCriteria",
						map("indexKey", "AUDIT", "tenantId", "dl.djb", "limit", 5, "offset", 0)));
		record(answers, "who saw my data, no such index", "/inbox/v1/elastic/_search",
				map("RequestInfo", requestInfo("CITIZEN"), "InboxElasticSearchCriteria",
						map("indexKey", "NONE", "tenantId", "dl.djb")));
		record(answers, "who saw my data, dates and many rows", "/inbox/v1/elastic/_search",
				map("RequestInfo", requestInfo("CITIZEN"), "InboxElasticSearchCriteria", map("indexKey", "AUDIT",
						"tenantId", "dl.djb", "limit", 300, "sortOrder", "asc", "fromDate", 1, "toDate", 2)));
		for (String service : new String[] { "/audit-index/", "/user/" }) {
			SERVICES.refuse(service);
			record(answers, "who saw my data, refused by " + service, "/inbox/v1/elastic/_search",
					map("RequestInfo", requestInfo("CITIZEN"), "InboxElasticSearchCriteria",
							map("indexKey", "AUDIT", "tenantId", "dl.djb")));
		}
		SERVICES.refuse("");
		compare("other-addresses", answers);
	}

	@Test
	void wrongRequestsAreRefusedAsRecorded() throws IOException {
		Map<String, String> answers = new LinkedHashMap<>();
		Map<String, Object> noTenant = inbox("tl-services", "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"), null, null);
		criteria(noTenant).remove("tenantId");
		record(answers, "no tenant", "/inbox/v1/_search", noTenant);
		Map<String, Object> tooMany = inbox("tl-services", "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"), null, null);
		criteria(tooMany).put("limit", 301);
		record(answers, "more than 300 rows", "/inbox/v1/_search", tooMany);
		record(answers, "more than 300 rows, new inbox", "/inbox/v2/_search", tooMany);
		record(answers, "no index name", "/inbox/v1/elastic/_search", map("RequestInfo", requestInfo("CITIZEN"),
				"InboxElasticSearchCriteria", map("tenantId", "dl.djb")));
		Map<String, Object> unknown = inbox("tl-services", "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"), null, null);
		process(unknown).put("businessService", Collections.singletonList("NotKnown"));
		record(answers, "business service not set up", "/inbox/v1/_search", unknown);
		Map<String, Object> noService = inbox("tl-services", "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"), null, null);
		process(noService).put("businessService", Collections.emptyList());
		record(answers, "no business service", "/inbox/v1/_search", noService);
		record(answers, "empty body", "/inbox/v1/_search", map());
		compare("wrong-requests", answers);
	}

	@ParameterizedTest(name = "{0}")
	@MethodSource("modules")
	void moduleAnswersAsRecordedWhenDataOrServicesAreMissing(String module) throws IOException {
		Map<String, String> answers = new LinkedHashMap<>();
		Map<String, Object> open = inbox(module, "EMPLOYEE", sorted(), null, null);
		Map<String, Object> byMobile = inbox(module, "EMPLOYEE", sorted("mobileNumber", "9999999999"), null, null);
		for (String name : new String[] { "nothing found", "no workflow records", "no records",
				"answer without records" }) {
			SERVICES.situation(name);
			record(answers, name, "/inbox/v1/_search", open);
		}
		SERVICES.situation();
		for (String service : new String[] { "/egov-searcher/", "/egov-wf/process/_search", "/user/" }) {
			SERVICES.stop(service);
			record(answers, service + " stopped", "/inbox/v1/_search", byMobile);
			SERVICES.stop("");
			SERVICES.refuse(service);
			record(answers, service + " refuses", "/inbox/v1/_search", byMobile);
			SERVICES.refuse("");
		}
		Map<String, Object> full = inbox(module, "EMPLOYEE", sorted("status", "PENDING", "appStatus", "PENDING",
				"serviceType", "BUILDING_PLAN_SCRUTINY", "mobileNumber", "9999999999", "vendingType", "FIXED",
				"vendingZone", "Z1", "fromDate", 1700000000000L, "toDate", "1800000000000", "bookingNo", "A-1"), null,
				null);
		record(answers, "every remaining search field", "/inbox/v1/_search", full);
		record(answers, "empty search fields", "/inbox/v1/_search", inbox(module, "EMPLOYEE",
				sorted("mobileNumber", "", "bookingNo", "", "fromDate", "", "toDate", ""), null, null));
		Map<String, Object> dated = inbox(module, "EMPLOYEE", sorted(), null, null);
		process(dated).putAll(map("fromDate", 1700000000000L, "toDate", 1800000000000L, "ids",
				Collections.singletonList("PI-A-1"), "businessIds", Collections.singletonList("A-1")));
		record(answers, "workflow dates and numbers", "/inbox/v1/_search", dated);
		Map<String, Object> noPage = inbox(module, "EMPLOYEE", sorted(), null, null);
		criteria(noPage).remove("limit");
		criteria(noPage).remove("offset");
		record(answers, "no page size", "/inbox/v1/_search", noPage);
		for (String roles : new String[] { "FSM_DSO", "WT_VENDOR,CITIZEN", "SUPERUSER", "NONE" })
			record(answers, "roles " + roles, "/inbox/v1/_search", inbox(module, roles, sorted(), null, null));
		compare(fileName(module) + "-missing-data", answers);
	}

	@Test
	void specialSituationsAnswerAsRecorded() throws IOException {
		Map<String, String> answers = new LinkedHashMap<>();
		for (String module : new String[] { "ws-services", "sw-services" }) {
			for (String name : new String[] { "no employee", "no area", "several zones", "old total", "late",
					"no application date", "no details", "no history", "state limit in history",
					"history without dates" }) {
				SERVICES.situation(name);
				record(answers, module + ", " + name, "/inbox/v1/_search",
						inbox(module, "EMPLOYEE", sorted(), null, null));
			}
			SERVICES.situation();
			for (String service : new String[] { "hrms", "/_encrypt", "-services/_search" }) {
				SERVICES.stop(service);
				record(answers, module + ", stopped " + service, "/inbox/v1/_search",
						inbox(module, "EMPLOYEE", sorted(), null, null));
			}
			SERVICES.stop("");
			record(answers, module + ", chosen zones", "/inbox/v1/_search",
					inbox(module, "EMPLOYEE", sorted("zone", new String[] { "1", "7" }), null, null));
			record(answers, module + ", text with a quote", "/inbox/v1/_search",
					inbox(module, "EMPLOYEE", sorted("applicationNumber", "A\"1"), null, null));
		}
		for (String user : new String[] { "CITIZEN", "CITIZEN,BPA_ARCHITECT" })
			for (String name : new String[] { "", "two offices", "architect", "nothing found" }) {
				SERVICES.situation(name);
				String title = "building plans for " + user + ", " + name;
				record(answers, title, "/inbox/v1/_search", inbox("bpa-services", user, sorted(), null, null));
				record(answers, title + ", no search fields", "/inbox/v1/_search",
						inbox("bpa-services", user, map(), null, null));
				record(answers, title + ", mobile number, newest first", "/inbox/v1/_search",
						inbox("bpa-services", user,
								map("sortOrder", "DESC", "mobileNumber", "9999999999", "locality", "L"), null, null));
				record(answers, title + ", unknown mobile number", "/inbox/v1/_search",
						inbox("bpa-services", user, sorted("mobileNumber", FakeServices.UNKNOWN_MOBILE), null, null));
			}
		for (String user : new String[] { "EMPLOYEE", "FSM_DSO" }) {
			for (String[] names : new String[][] { { "vehicle trips" }, { "vehicle trips", "no workflow records" },
					{ "no workflow records" }, { "only trips" } }) {
				SERVICES.situation(names);
				record(answers, "fsm for " + user + ", " + String.join(" and ", names), "/inbox/v1/_search",
						inbox("FSM", user, sorted(), "S-FSM_VEHICLE_TRIP-WAITING_FOR_DISPOSAL", null));
			}
		}
		for (String module : new String[] { "request-service.water_tanker",
				"request-service.watertanker_fixedpoint" }) {
			SERVICES.situation("no status counts");
			for (Map<String, Object> fields : Arrays.asList(sorted(),
					sorted("fromDate", 1700000000000L), sorted("toDate", 1800000000000L),
					sorted("bookingNo", "A-1"), sorted("mobileNumber", "9999999999", "locality", "L")))
				record(answers, module + " without counts, by " + fields.keySet(), "/inbox/v1/_search",
						inbox(module, "EMPLOYEE", fields, null, null));
			SERVICES.situation();
		}
		Map<String, Object> mixed = inbox("PT", "EMPLOYEE", sorted(), null, null);
		process(mixed).put("businessService", new String[] { "PT.CREATE", "NewTL" });
		record(answers, "two modules in one request", "/inbox/v1/_search", mixed);
		for (String field : new String[] { "challanNumber", "id", "accountId", "referenceId", "receiptNumber",
				"offenceTypeName", "offenceCategoryName", "offenceSubcategoryName", "challanStatus" })
			record(answers, "challans by " + field, "/inbox/v1/_search",
					inbox("Challan_Generation", "EMPLOYEE", sorted(field, "X-1"), null, null));
		for (String status : new String[] { "PENDING", "S-Challan_Generation-PENDING" })
			record(answers, "challans in the state " + status, "/inbox/v1/_search",
					inbox("Challan_Generation", "EMPLOYEE", sorted(), status, null));
		record(answers, "garbage by applicationNumber", "/inbox/v1/_search",
				inbox("garbage-service", "EMPLOYEE", sorted("applicationNumber", "A-1"), null, null));
		for (String field : new String[] { "uuid", "wfStatus" })
			record(answers, "no dues certificates by " + field, "/inbox/v1/_search",
					inbox("NDC", "EMPLOYEE", sorted(field, "X-1"), null, null));
		SERVICES.situation("nothing counted");
		record(answers, "building plans, nothing in the locality", "/inbox/v1/_search",
				inbox("bpa-services", "EMPLOYEE", sorted("locality", "L"), null, null));
		SERVICES.situation("no records");
		for (String module : new String[] { "PT", "FSM" })
			record(answers, module + ", no records and no search fields", "/inbox/v1/_search",
					inbox(module, "EMPLOYEE", map(), null, null));
		Map<String, Object> noModule = inbox("PT", "EMPLOYEE", sorted(), null, null);
		process(noModule).remove("moduleName");
		record(answers, "no module name", "/inbox/v1/_search", noModule);
		compare("special-situations", answers);
	}

	@ParameterizedTest(name = "{0}")
	@MethodSource("modules")
	void moduleHasExactlyOneHandler(String module) {
		// pt-services is the old name of property tax, it is searched without the searcher
		assertEquals(module.equals("pt-services") ? 0 : 1, handlers.stream().filter(handler -> handler.supports(module)).count());
	}

	/** The tracer library writes the address of every call itself, its lines are not checked here */
	@ParameterizedTest(name = "{0}")
	@MethodSource("modules")
	void mobileNumberIsNotWrittenToTheLog(String module, CapturedOutput log) {
		Map<String, Object> request = inbox(module, "EMPLOYEE", sorted("mobileNumber", "9999999999"), null, null);
		send("/inbox/v1/_search", request);
		SERVICES.refuse("/user/");
		send("/inbox/v1/_search", request);
		assertEquals(List.of(), log.getOut().lines()
				.filter(line -> line.contains("9999999999") && !line.contains("RestTemplateLoggingInterceptor")).toList());
	}

	@Test
	void hangingModuleLeavesTheOthersAndTheHealthCheckFree() throws Exception {
		SERVICES.hang("inboxpetsearch");
		ExecutorService users = Executors.newFixedThreadPool(12);
		try {
			long start = System.currentTimeMillis();
			List<Future<ResponseEntity<Object>>> waiting = new ArrayList<>();
			for (int i = 0; i < 12; i++)
				waiting.add(users.submit(() -> send("/inbox/v1/_search",
						inbox("pet-services", "EMPLOYEE", sorted(), null, null))));
			Thread.sleep(300);
			assertEquals(200, open("ws-services"));
			assertEquals(200, open("tl-services"));
			client.getForEntity("/inbox/actuator/health", Object.class);
			assertTrue(System.currentTimeMillis() - start < 2500, "another module had to wait for the hanging one");
			for (Future<ResponseEntity<Object>> answer : waiting)
				assertEquals("errors [MODULE_NOT_ANSWERING]", errorCodes(answer.get(20, TimeUnit.SECONDS).getBody()));
			SERVICES.hang("");
			assertEquals(200, open("pet-services"), "the module must work again when its service answers");
		} finally {
			users.shutdownNow();
		}
	}

	@Test
	void officerWithoutZoneIsRefusedOnlyWhenTheZoneIsRequired() {
		SERVICES.situation("no area");
		assertEquals(200, open("ws-services"));
		configuration.setEmployeeZoneRequired(true);
		ResponseEntity<Object> answer = send("/inbox/v1/_search",
				inbox("ws-services", "EMPLOYEE", sorted(), null, null));
		assertEquals("errors [EMPLOYEE_ZONE_MISSING]", errorCodes(answer.getBody()));
		assertEquals(200, send("/inbox/v1/_search", inbox("ws-services", "SUPERUSER", sorted(), null, null))
				.getStatusCodeValue());
		SERVICES.situation();
		assertEquals(200, open("ws-services"));
	}

	@Test
	void stoppedModuleServiceFailsOnlyItsOwnInbox() {
		SERVICES.stop("/property-services/");
		assertEquals(400, open("PT"));
		for (String[] module : MODULES)
			if (!module[0].equals("PT") && !module[0].equals("pt-services"))
				assertEquals(200, open(module[0]), module[0]);
		SERVICES.stop("");
		assertEquals(200, open("PT"));
	}

	private int open(String module) {
		return send("/inbox/v1/_search", inbox(module, "EMPLOYEE", map("sortBy", "createdTime", "sortOrder", "ASC"), null, null))
				.getStatusCodeValue();
	}

	private ResponseEntity<Object> send(String path, Object body) {
		return client.postForEntity(URI.create(client.getRootUri().replaceAll("/inbox$", "") + path), body,
				Object.class);
	}

	private void record(Map<String, String> answers, String name, String path, Object body) {
		SERVICES.takeCalls();
		ResponseEntity<Object> response = send(path, body);
		StringBuilder text = new StringBuilder("status " + response.getStatusCodeValue() + "\n");
		SERVICES.takeCalls().forEach(call -> text.append("  calls ").append(call).append('\n'));
		text.append("  gives ").append(response.getStatusCodeValue() == 200 ? Answers.normalise(response.getBody())
				: errorCodes(response.getBody())).append('\n');
		answers.put(name, text.toString());
	}

	/** Only the codes, and one name for every unexpected error: the tracer library names those differently */
	private static String errorCodes(Object body) {
		List<String> codes = new ArrayList<>();
		if (body instanceof Map && ((Map<?, ?>) body).get("Errors") instanceof List)
			((List<?>) ((Map<?, ?>) body).get("Errors")).forEach(e -> {
				String code = String.valueOf(((Map<?, ?>) e).get("code"));
				codes.add(code.endsWith("Exception") || code.equals("BadRequest")
						|| code.startsWith("An unhandled exception") ? "unexpected" : code);
			});
		Collections.sort(codes);
		return "errors " + codes;
	}

	private void compare(String name, Map<String, String> answers) throws IOException {
		StringBuilder all = new StringBuilder();
		answers.forEach((title, text) -> all.append("# ").append(title).append(": ").append(text));
		Path file = FOLDER.resolve(name + ".txt");
		if (Boolean.getBoolean("inbox.answers.record")) {
			Files.createDirectories(FOLDER);
			Files.write(file, all.toString().getBytes(StandardCharsets.UTF_8));
		}
		assertTrue(Files.exists(file), "nothing recorded for " + name);
		assertEquals(new String(Files.readAllBytes(file), StandardCharsets.UTF_8), all.toString());
	}

	/** FSM and fsm are two modules, and some disks do not tell capital letters apart */
	private static String fileName(String module) {
		return module.equals("FSM") ? "fsm-and-vehicle-trip" : module;
	}

	private static Map<String, Object> sorted(Object... fields) {
		Map<String, Object> search = map("sortBy", "createdTime", "sortOrder", "ASC");
		search.putAll(map(fields));
		return search;
	}

	private static Map<String, Object> numberFields() {
		Map<String, Object> fields = map("sortBy", "createdTime", "sortOrder", "ASC");
		for (String field : NUMBER_FIELDS)
			fields.put(field, "A-1");
		return fields;
	}

	private static String[] businessServices(String module) {
		return Stream.of(MODULES).filter(m -> m[0].equals(module)).findFirst().map(m -> m[1]).orElse("none").split(",");
	}

	private static Map<String, Object> newInboxWithEverything() {
		Map<String, Object> request = newInbox(map("tenantId", new String[] { "dl.djb", "dl.ndmc" }, "applicationNo",
				new String[] { "A", "B" }, "sortOrder", "DESC", "sortBy", "createdTime"), null);
		process(request).putAll(map("assignee", "U-9", "fromDate", 1700000000000L, "toDate", 1800000000000L));
		return request;
	}

	private static Map<String, Object> newInbox(Map<String, Object> search, String status) {
		return newInbox("EMPLOYEE", search, status);
	}

	private static Map<String, Object> newInbox(String roles, Map<String, Object> search, String status) {
		Map<String, Object> request = inbox("pqm", roles, search, status, null);
		process(request).put("businessService", Collections.singletonList("PQM"));
		return request;
	}

	private static Map<String, Object> inbox(String module, String userType, Map<String, Object> search, String status,
			String assignee) {
		Map<String, Object> process = map("moduleName", module, "businessService", businessServices(module), "status",
				status == null ? Collections.emptyList() : Collections.singletonList(status));
		if (assignee != null)
			process.put("assignee", assignee);
		Map<String, Object> criteria = map("tenantId", "dl.djb", "limit", 10, "offset", 0, "processSearchCriteria",
				process);
		if (search != null)
			criteria.put("moduleSearchCriteria", search);
		return map("RequestInfo", requestInfo(userType), "inbox", criteria);
	}

	/** One role, or several with a comma; only EMPLOYEE and CITIZEN are also user types */
	private static Map<String, Object> requestInfo(String roles) {
		String userType = roles.startsWith("CITIZEN") ? "CITIZEN" : "EMPLOYEE";
		List<Object> roleList = new ArrayList<>();
		for (String role : roles.split(","))
			roleList.add(map("code", role, "name", role, "tenantId", "dl.djb"));
		return map("apiId", "test", "msgId", "1|en_IN", "authToken", "token", "userInfo",
				map("id", 9, "uuid", "U-9", "userName", "tester", "mobileNumber", "9999999999", "type", userType,
						"tenantId", "dl.djb", "roles",
						roleList));
	}

	@SuppressWarnings("unchecked")
	private static Map<String, Object> criteria(Map<String, Object> request) {
		return (Map<String, Object>) request.get("inbox");
	}

	@SuppressWarnings("unchecked")
	private static Map<String, Object> process(Map<String, Object> request) {
		return (Map<String, Object>) criteria(request).get("processSearchCriteria");
	}
}
