import { ChoiceChips, Dropdown, EmptyState, Loader, SubmitBar, TextInput, Toast } from "@djb25/digit-ui-react-components";
import React, { useState, useMemo, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import WSApplication from "./ws-application";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";
import DisconnectionAppointmentModal from "../../../components/DisconnectionAppointmentModal";

const PAGE_SIZE = 10;
const NO_FILTERS = { applicationNo: "", status: null };

/* Amendments and older applications carry the service only in their number */
const getService = ({ applicationNo, serviceType }) => (serviceType === "SEWERAGE" || applicationNo?.includes("SW") ? "SEWERAGE" : "WATER");

const chunkArray = (arr, size = 100) => {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

export const WSMyApplications = () => {
  const { t } = useTranslation();
  const user = Digit.UserService.getUser();
  const tenantId = "dl.djb";
  const userMobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber;

  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [searchParams, setSearchParams] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [service, setService] = useState("ALL");
  /* Kept so the list and the status choices stay on the page while the next answer is loading */
  const loaded = useRef({ applications: [], statuses: [] });

  let filter1 = {
    tenantId: tenantId,
    mobileNumber: userMobileNumber,
    limit: pageSize,
    offset: 0,
    ...(searchParams?.applicationNo?.trim() ? { applicationNumber: searchParams.applicationNo.trim() } : {}),
    ...(searchParams?.status?.code ? { applicationStatus: searchParams.status.code } : {}),
  };

  const {
    isLoading,
    isError,
    error,
    data,
    revalidate: revalidateWS,
  } = Digit.Hooks.ws.useMyApplicationSearch({ filters: filter1 }, { filters: filter1 });

  const {
    isLoading: isSWLoading,
    isError: isSWError,
    error: SWerror,
    data: SWdata,
    revalidate: revalidateSW,
  } = Digit.Hooks.ws.useMyApplicationSearch({ filters: filter1, BusinessService: "SW" }, { filters: filter1 });
  const applicationNos = [...(data?.WaterConnection || []), ...(SWdata?.SewerageConnections || [])].map(({ applicationNo }) => applicationNo).join(",");
  let workflowDetails = Digit.Hooks.useWorkflowDetails({
    tenantId: tenantId,
    id: applicationNos,
    moduleCode: "NewWS1,NewSW1",
    config: {
      enabled: !!applicationNos,
    },
  });
  const {
    isLoading: PTisLoading,
    isError: PTisError,
    error: PTerror,
    data: PTdata,
  } = Digit.Hooks.pt.usePropertySearch(
    { tenantId: tenantId, filters: { mobileNumber: userMobileNumber } },
    { filters: { mobileNumber: userMobileNumber }, enabled: userMobileNumber ? true : false },
  );

  const userConnectionsEnabled = !!(userMobileNumber && tenantId);

  const {
    isLoading: isConnectionsLoading,
    data: userConnections,
    error: connectionsError,
  } = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: 0 } },
    {
      filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: 0 },
      enabled: userConnectionsEnabled,
    },
  );

  const {
    isLoading: isSWConnectionsLoading,
    data: userSWConnections,
    error: swConnectionsError,
  } = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: 0 }, BusinessService: "SW" },
    {
      filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: 0 },
      enabled: userConnectionsEnabled,
    },
  );

  // Active fetching flag: handles disabled state, errors, and prevents infinite loading
  const isConnectionsFetching =
    userConnectionsEnabled && ((isConnectionsLoading && !connectionsError) || (isSWConnectionsLoading && !swConnectionsError));

  const [billAmendments, setBillAmendments] = useState([]);
  const [isBillAmendLoading, setIsBillAmendLoading] = useState(false);
  const [selectedDisconnectionApp, setSelectedDisconnectionApp] = useState(null);
  const [toast, setToast] = useState(null);

  // Extract unique valid connection numbers strictly from established user connections
  const wsConnectionKeys = useMemo(() => {
    const codes = new Set();
    (userConnections?.WaterConnection || []).forEach((c) => {
      if (c?.connectionNo && typeof c.connectionNo === "string" && c.connectionNo.trim().length > 0) {
        codes.add(c.connectionNo.trim());
      }
    });
    return Array.from(codes).sort().join(",");
  }, [userConnections?.WaterConnection]);

  const swConnectionKeys = useMemo(() => {
    const codes = new Set();
    (userSWConnections?.SewerageConnections || []).forEach((c) => {
      if (c?.connectionNo && typeof c.connectionNo === "string" && c.connectionNo.trim().length > 0) {
        codes.add(c.connectionNo.trim());
      }
    });
    return Array.from(codes).sort().join(",");
  }, [userSWConnections?.SewerageConnections]);

  useEffect(() => {
    let isMounted = true;
    const fetchBillAmendments = async () => {
      if (!userMobileNumber) return;

      // Protection: if connections are still actively loading (and not errored/disabled), wait to prevent flicker
      if (isConnectionsFetching) return;

      const wsCodes = wsConnectionKeys ? wsConnectionKeys.split(",").filter(Boolean) : [];
      const swCodes = swConnectionKeys ? swConnectionKeys.split(",").filter(Boolean) : [];
      const searchAppNo = searchParams?.applicationNo?.trim();

      // If user has no established connections and no application number searched, or if connections errored out:
      if (wsCodes.length === 0 && swCodes.length === 0 && !searchAppNo) {
        setBillAmendments([]);
        setIsBillAmendLoading(false);
        return;
      }

      setIsBillAmendLoading(true);
      try {
        const amendmentPromises = [];

        // 1. Batch WS amendments in safe chunks of 100 (keeps URL length well within Tomcat's 8 KB limit)
        if (wsCodes.length > 0) {
          const wsChunks = chunkArray(wsCodes, 100);
          wsChunks.forEach((chunk) => {
            amendmentPromises.push(
              Digit.PaymentService.searchAmendment(tenantId, {
                consumerCode: chunk.join(","),
                businessService: "WS",
              }).catch(() => ({ Amendments: [] })),
            );
          });
        }

        // 2. Batch SW amendments in safe chunks of 100
        if (swCodes.length > 0) {
          const swChunks = chunkArray(swCodes, 100);
          swChunks.forEach((chunk) => {
            amendmentPromises.push(
              Digit.PaymentService.searchAmendment(tenantId, {
                consumerCode: chunk.join(","),
                businessService: "SW",
              }).catch(() => ({ Amendments: [] })),
            );
          });
        }

        // 3. Search by specific amendment application number if entered in search filter
        if (searchAppNo) {
          if (searchAppNo.includes("SW")) {
            amendmentPromises.push(
              Digit.PaymentService.searchAmendment(tenantId, { amendmentId: searchAppNo, businessService: "SW" }).catch(() => ({ Amendments: [] })),
            );
          } else {
            amendmentPromises.push(
              Digit.PaymentService.searchAmendment(tenantId, { amendmentId: searchAppNo, businessService: "WS" }).catch(() => ({ Amendments: [] })),
            );
          }
        }

        const responses = await Promise.all(amendmentPromises);
        const allAmendmentsMap = new Map();
        responses.forEach((res) => {
          (res?.Amendments || []).forEach((amend) => {
            if (amend?.amendmentId) {
              allAmendmentsMap.set(amend.amendmentId, amend);
            }
          });
        });

        if (isMounted) {
          setBillAmendments(Array.from(allAmendmentsMap.values()));
        }
      } catch (err) {
        console.warn("Could not fetch bill amendments in My Applications", err);
      } finally {
        if (isMounted) {
          setIsBillAmendLoading(false);
        }
      }
    };
    fetchBillAmendments();
    return () => {
      isMounted = false;
    };
  }, [tenantId, userMobileNumber, wsConnectionKeys, swConnectionKeys, searchParams?.applicationNo, isConnectionsFetching]);

  const isLoadingList = isLoading || isSWLoading || PTisLoading || isBillAmendLoading || isConnectionsFetching;

  let { WaterConnection: WSapplicationsList = [] } = data || {};
  let { SewerageConnections: SWapplicationsList = [] } = SWdata || {};
  WSapplicationsList =
    WSapplicationsList?.map((ob) => {
      return { ...ob, sla: workflowDetails?.data?.processInstances?.filter((pi) => pi.businessId == ob.applicationNo)[0]?.businesssServiceSla };
    }) || [];
  SWapplicationsList =
    SWapplicationsList?.map((ob) => {
      return { ...ob, sla: workflowDetails?.data?.processInstances?.filter((pi) => pi.businessId == ob.applicationNo)[0]?.businesssServiceSla };
    }) || [];
  WSapplicationsList = WSapplicationsList?.filter((ob) => ob?.applicationType !== "MODIFY_WATER_CONNECTION") || [];
  SWapplicationsList = SWapplicationsList?.filter((ob) => ob?.applicationType !== "MODIFY_SEWERAGE_CONNECTION") || [];

  const billAmendApplications = (billAmendments || []).map((amendment) => {
    const isSW = amendment?.businessService === "SW" || amendment?.consumerCode?.includes("SW") || amendment?.amendmentId?.includes("SW");
    return {
      applicationNo: amendment?.amendmentId,
      connectionNo: amendment?.consumerCode,
      applicationType: isSW ? "SW_BILL_AMENDMENT" : "WS_BILL_AMENDMENT",
      applicationStatus: amendment?.status,
      isBillAmendment: true,
      tenantId: amendment?.tenantId || tenantId,
      serviceType: isSW ? "SEWERAGE" : "WATER",
      auditDetails: amendment?.auditDetails || {},
      sla: null,
      propertyId: t("CS_NA"),
    };
  });

  let applicationsList = (WSapplicationsList || []).concat(SWapplicationsList || []).concat(billAmendApplications || []);
  applicationsList =
    applicationsList &&
    applicationsList.map((ob) => {
      return { ...ob, property: PTdata?.Properties?.filter((pt) => pt?.propertyId === ob?.propertyId)[0] };
    });

  const sortedApplications =
    applicationsList?.length > 0
      ? applicationsList.sort(
          (a, b) =>
            (b.auditDetails?.createdTime || b.auditDetails?.lastModifiedTime || 0) -
            (a.auditDetails?.createdTime || a.auditDetails?.lastModifiedTime || 0),
        )
      : [];

  let filteredApplications = sortedApplications;
  if (searchParams) {
    if (searchParams.applicationNo) {
      filteredApplications = filteredApplications.filter((app) =>
        app.applicationNo?.toLowerCase().includes(searchParams.applicationNo.toLowerCase()),
      );
    }
    if (searchParams.status && searchParams.status.code) {
      filteredApplications = filteredApplications.filter((app) => app.applicationStatus === searchParams.status.code);
    }
  }

  if (!isLoadingList) {
    const statuses = [...new Set(sortedApplications.map(({ applicationStatus }) => applicationStatus).filter(Boolean))];
    loaded.current = { applications: filteredApplications, statuses: searchParams ? loaded.current.statuses : statuses };
  }
  const { applications, statuses } = loaded.current;
  const statusOptions = statuses.map((code) => ({ code, i18nKey: `CS_${code}` }));
  const shownApplications = applications.filter((application) => service === "ALL" || getService(application) === service);

  const getCount = (code) => applications.filter((application) => getService(application) === code).length;
  const services = [
    { code: "ALL", name: t("ES_COMMON_ALL"), count: applications.length },
    { code: "WATER", name: t("WS_MY_CONNECTIONS_WATER"), count: getCount("WATER") },
    { code: "SEWERAGE", name: t("WS_MY_CONNECTIONS_SEWERAGE"), count: getCount("SEWERAGE") },
  ];

  const waterTotal = data?.TotalCount ?? data?.totalCount ?? 0;
  const sewerageTotal = SWdata?.TotalCount ?? SWdata?.totalCount ?? 0;
  const hasMore = Math.max(waterTotal, sewerageTotal, data?.WaterConnection?.length === pageSize ? pageSize + 1 : 0, SWdata?.SewerageConnections?.length === pageSize ? pageSize + 1 : 0) > pageSize;
  const hasFailed = !isLoadingList && !data?.WaterConnection && !SWdata?.SewerageConnections;

  const search = (changes) => {
    const next = { ...filters, ...changes };
    setFilters(next);
    setPageSize(PAGE_SIZE);
    setSearchParams(next.applicationNo.trim() || next.status ? next : null);
  };

  const clear = () => {
    setService("ALL");
    search(NO_FILTERS);
  };

  const isFiltered = Boolean(searchParams) || service !== "ALL";
  const clearButton = (
    <button type="button" className="record-page__clear" onClick={clear}>
      {t("WS_MY_CONNECTIONS_CLEAR", "Clear filters")}
    </button>
  );

  const renderList = () => {
    if (isLoadingList && (!applications.length || pageSize === PAGE_SIZE)) return <Loader type="list" />;

    if (hasFailed && !applications.length)
      return <EmptyState title={t("WS_MY_APPLICATIONS_ERROR", "Your applications could not be loaded. Please try again.")} />;

    if (!shownApplications.length)
      return isFiltered ? (
        <EmptyState title={t("WS_NO_APPLICATION_FOUND_MSG")} text={t("CS_EMPTY_SEARCH_HINT", "Check the search details and try again.")}>
          {clearButton}
        </EmptyState>
      ) : (
        <EmptyState title={t("WS_NO_APPLICATION_FOUND_MSG")} text={t("CS_EMPTY_APPLICATIONS_HINT", "Applications you submit will appear here.")}>
          <Link to="/digit-ui/citizen/ws/info">
            <SubmitBar label={t("ACTION_TEST_APPLY_NEW_CONNECTION")} />
          </Link>
        </EmptyState>
      );

    return (
      <React.Fragment>
        <div className="record-page__list">
          {shownApplications.map((application) => (
            <WSApplication
              key={application.applicationNo}
              application={application}
              service={getService(application)}
              mobileNumber={userMobileNumber}
              onScheduleDisconnection={setSelectedDisconnectionApp}
            />
          ))}
        </div>
        {hasMore && (
          <button type="button" className="record-page__more" disabled={isLoadingList} onClick={() => setPageSize(pageSize + PAGE_SIZE)}>
            {t("WS_MY_CONNECTIONS_MORE", "Show more")}
          </button>
        )}
      </React.Fragment>
    );
  };

  return (
    <React.Fragment>
      <div className="record-page">
        <WSInfoLabel t={t} />
        <section className="record-page__head">
          <div>
            <h1 className="record-page__title">{t("ACTION_TEXT_WS_MY_APPLICATION")}</h1>
            <p className="record-page__text">{t("WS_HOME_MY_APPLICATIONS_DESC", "Track the applications you made")}</p>
          </div>

          {(applications.length > 0 || isFiltered) && (
            <div className="record-page__filters">
              <ChoiceChips label={t("WS_MYCONNECTIONS_SERVICE")} options={services} value={service} onChange={setService} />

              <form
                className="record-page__search"
                onSubmit={(event) => {
                  event.preventDefault();
                  search({});
                }}
              >
                {(statusOptions.length > 1 || filters.status) && (
                  <Dropdown
                    t={t}
                    option={statusOptions}
                    optionKey="i18nKey"
                    selected={filters.status}
                    select={(status) => search({ status })}
                    placeholder={t("WS_STATUS")}
                  />
                )}
                <TextInput
                  name="applicationNo"
                  value={filters.applicationNo}
                  onChange={(event) => setFilters({ ...filters, applicationNo: event.target.value })}
                  placeholder={t("WS_MYCONNECTIONS_APPLICATION_NO")}
                />
                <SubmitBar label={t("ES_COMMON_SEARCH")} submit />
                {isFiltered && clearButton}
              </form>
            </div>
          )}
        </section>

        <div aria-live="polite">{renderList()}</div>
      </div>

      {selectedDisconnectionApp && (
        <DisconnectionAppointmentModal
          application={selectedDisconnectionApp}
          t={t}
          onClose={() => setSelectedDisconnectionApp(null)}
          onSuccess={(successMsg) => {
            setSelectedDisconnectionApp(null);
            setToast({ key: "success", message: successMsg });
            if (typeof revalidateWS === "function") revalidateWS();
            if (typeof revalidateSW === "function") revalidateSW();
          }}
        />
      )}

      {toast && (
        <Toast
          error={toast.key === "error"}
          warning={toast.key === "warning"}
          success={toast.key === "success"}
          label={toast.message}
          onClose={() => setToast(null)}
          isDleteBtn={true}
        />
      )}
    </React.Fragment>
  );
};
