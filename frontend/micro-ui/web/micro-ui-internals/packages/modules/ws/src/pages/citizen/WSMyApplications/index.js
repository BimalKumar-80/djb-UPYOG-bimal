import { Loader, SearchForm, Table, SearchField, Dropdown, TextInput, DatePicker, SubmitBar, Toast } from "@djb25/digit-ui-react-components";
import { useForm, Controller } from "react-hook-form";
import React, { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import WSApplication from "./ws-application";
import { stringReplaceAll, getAddress, getServiceTypeDisplay } from "../../../utils";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";
import DisconnectionAppointmentModal from "../../../components/DisconnectionAppointmentModal";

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
  let filter = window.location.href.split("/").pop();
  let t1;
  let off;
  if (!isNaN(parseInt(filter))) {
    off = filter;
    t1 = parseInt(filter) + 50;
  } else {
    t1 = 4;
  }

  const userMobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber;

  const [pageOffset, setPageOffset] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [searchParams, setSearchParams] = useState(null);

  let filter1 = {
    tenantId: tenantId,
    mobileNumber: userMobileNumber,
    limit: pageSize,
    offset: pageOffset,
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
  let applicationNoWS = (data && data?.WaterConnection?.map((ob) => ob.applicationNo).join(",")) || "";
  let applicaionNoSW = (SWdata && SWdata?.SewerageConnections?.map((ob) => ob.applicationNo).join(",")) || "";
  let applicationNos = applicationNoWS.concat(applicaionNoSW);
  let workflowDetails = Digit.Hooks.useWorkflowDetails({
    tenantId: tenantId,
    id: applicationNos,
    moduleCode: "NewWS1,NewSW1",
    config: {
      enabled: !!applicationNos,
    },
  });
  let propertyWS = (data && data?.WaterConnection?.map((ob) => ob?.propertyId).join(",")) || "";
  let propertySW = (SWdata && SWdata?.SewerageConnections?.map((ob) => ob?.propertyId).join(",")) || "";
  let propertyNos = propertyWS.concat(propertySW);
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
    { filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: pageOffset } },
    {
      filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: pageOffset },
      enabled: userConnectionsEnabled,
    },
  );

  const {
    isLoading: isSWConnectionsLoading,
    data: userSWConnections,
    error: swConnectionsError,
  } = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: pageOffset }, BusinessService: "SW" },
    {
      filters: { tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION", limit: pageSize, offset: pageOffset },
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

  const isMobile = window.Digit.Utils.browser.isMobile();

  const GetCell = (value) => <span className="cell-text">{value}</span>;

  const columns = useMemo(() => {
    return [
      {
        Header: t("WS_MYCONNECTIONS_APPLICATION_NO"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const app = row.original;
          const link = app?.isBillAmendment
            ? `/digit-ui/citizen/ws/bill-amendment/application-details?applicationNumber=${encodeURI(app?.applicationNo)}`
            : `/digit-ui/citizen/ws/connection/application/${encodeURI(app?.applicationNo)}`;
          return (
            <span className="link">
              <Link to={link}>{app?.applicationNo || "NA"}</Link>
            </span>
          );
        },
      },
      {
        Header: t("WS_MYCONNECTIONS_CONSUMER_NO"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(row.original?.connectionNo || "-"),
      },
      {
        Header: t("WS_SERVICE_NAME"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const app = row.original;
          return GetCell(getServiceTypeDisplay(app, t));
        },
      },
      {
        Header: t("WS_CONSUMER_NAME"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const app = row.original;
          if (app?.isBillAmendment && app?.connectionNo) {
            return GetCell(app?.connectionNo);
          }
          const getFullName = (holder) => `${holder?.name || ""} ${holder?.middleName || ""} ${holder?.lastName || ""}`.replace(/\s+/g, " ").trim();

          const names =
            row.original?.connectionHolders?.map(getFullName).filter(Boolean).join(", ") ||
            row.original?.property?.owners
              ?.sort((a, b) => a?.additionalDetails?.ownerSequence - b?.additionalDetails?.ownerSequence)
              .map(getFullName)
              .filter(Boolean)
              .join(", ") ||
            t("CS_NA");

          return GetCell(names);
        },
      },
      {
        Header: t("WS_STATUS"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(t(`CS_${row.original?.applicationStatus}`, row.original?.applicationStatus) || t("CS_NA")),
      },
      // {
      //   Header: t("WS_APPLICATION_CREATED_TIME"),
      //   disableSortBy: true,
      //   Cell: ({ row }) => GetCell(row.original?.auditDetails.createdTime || t("CS_NA")),
      // },
      {
        Header: t("WS_APPLICATION_CREATED_TIME"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const createdTime = row.original?.auditDetails?.createdTime;

          return GetCell(
            createdTime
              ? new Date(createdTime).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })
              : t("CS_NA"),
          );
        },
      },
      {
        Header: t("WS_SLA"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const slaDays = Math.round(row.original?.sla / (24 * 60 * 60 * 1000));
          return GetCell(slaDays ? `${slaDays} Days` : t("CS_NA"));
        },
      },
      {
        Header: t("dueAmount"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const dueAmounts = (row.original?.dueVerification || [])
            .map((item) => item?.dueAmount)
            .filter((amount) => amount !== null && amount !== undefined && amount !== "");

          return GetCell(dueAmounts.length > 0 ? dueAmounts.map((amount) => `₹${Number(amount).toLocaleString("en-IN")}`).join(", ") : t("CS_NA"));
        },
      },
      {
        Header: t("WS_VIEW_DETAILS"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const application = row.original;
          const link = application?.isBillAmendment
            ? `/digit-ui/citizen/ws/bill-amendment/application-details?applicationNumber=${encodeURI(application?.applicationNo)}`
            : `/digit-ui/citizen/ws/connection/application/${encodeURI(application?.applicationNo)}`;
          return (
            <span className="link">
              <Link to={link}>{t("WS_VIEW_DETAILS_LABEL")}</Link>
            </span>
          );
        },
      },
      {
        Header: t("MAKE_PAYMENT"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const application = row.original;
          const isMutation =
            application?.applicationType?.includes("MUTATION") ||
            Boolean(application?.additionalDetails?.reasonForNameChange) ||
            Boolean(application?.additionalDetails?.relationshipWithExistingConsumer);
          const isReconnection = application?.applicationType?.includes("RECONNECT") || application?.applicationNo?.includes("RC");
          const businessService =
            application?.applicationNo?.includes("SW") || application?.serviceType === "SEWERAGE"
              ? application?.applicationNo?.includes("DC") || application?.applicationType?.includes("DISCONNECT")
                ? "SW.DISCONNECTION"
                : isReconnection
                  ? "SWReconnection"
                  : isMutation
                    ? "SW.MUTATION"
                    : "SW.ONE_TIME_FEE"
              : application?.applicationNo?.includes("DC") || application?.applicationType?.includes("DISCONNECT")
                ? "WS.DISCONNECTION"
                : isReconnection
                  ? "WSReconnection"
                  : isMutation
                    ? "WS.MUTATION"
                    : "WS.ONE_TIME_FEE";

          if (application?.applicationStatus === "INITIATED" && isMutation) {
            const serviceParam = application?.applicationNo?.includes("SW") || application?.serviceType === "SEWERAGE" ? "SEWERAGE" : "WATER";
            return (
              <span className="link">
                <Link
                  to={{
                    pathname: `/digit-ui/citizen/ws/mutation-application/verification`,
                    search: `?applicationNumber=${encodeURIComponent(application?.applicationNo)}&tenantId=${application?.tenantId || "dl.djb"}&service=${serviceParam}`,
                    state: { applicationData: application },
                  }}
                >
                  {t("Verify through OTP")}
                </Link>
              </span>
            );
          }

          const isDisconnection = application?.applicationNo?.includes("DC") || application?.applicationType?.includes("DISCONNECT");
          if (isDisconnection && application?.applicationStatus === "PENDING_FOR_DISCONNECTION_EXECUTION") {
            const isAppointmentScheduled = Boolean(
              application?.additionalDetails?.disconnectionAppointment?.status === "SCHEDULED" ||
              application?.additionalDetails?.disconnectionAppointment?.isConfirmed,
            );
            return (
              <button
                type="button"
                onClick={() => setSelectedDisconnectionApp(application)}
                style={{
                  background: "#0b2e5b",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "4px",
                  padding: "6px 12px",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {isAppointmentScheduled ? t("Reschedule Disconnection") : t("Schedule Disconnection")}
              </button>
            );
          }

          return application?.applicationStatus === "PENDING_FOR_PAYMENT" ||
            application?.applicationStatus === "PENDING_FOR_FINAL_PAYMENT" ||
            application?.applicationStatus === "PENDING_FOR_ADDITIONAL_PAYMENT" ||
            application?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_ZRO" ||
            application?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_EE" ||
            application?.applicationStatus?.includes?.("PENDING_FOR_INFRA_PAYMENT") ? (
            <span className="link">
              <Link
                to={{
                  pathname: `/digit-ui/citizen/payment/my-bills/${businessService}/${stringReplaceAll(application?.applicationNo, "/", "+") || stringReplaceAll(application?.applicationNo, "/", "+")}`,
                  search: `?workflow=WNS&tenantId=${application?.tenantId}&ConsumerName=${
                    application?.connectionHolders?.map((owner) => owner.name).join(",") ||
                    application?.property?.owners?.map((owner) => owner.name).join(",")
                  }&isDisoconnectFlow=${application?.applicationNo?.includes("DC") ? true : false}&consumerCode=${application?.applicationNo}`,
                  state: { fromMyApplications: true },
                }}
              >
                {t("MAKE_PAYMENT")}
              </Link>
            </span>
          ) : null;
        },
      },
    ];
  }, [t]);

  const { register, control, handleSubmit, reset } = useForm({
    defaultValues: {
      applicationNo: "",
      fromDate: "",
      toDate: "",
      status: "",
    },
  });

  const onSubmitForm = (data) => {
    setSearchParams(data);
    setPageOffset(0);
  };

  if (isLoading || isSWLoading || PTisLoading || isBillAmendLoading || isConnectionsFetching) {
    return <Loader />;
  }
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

  const statusCounts = sortedApplications.reduce((acc, app) => {
    const status = app.applicationStatus || "UNKNOWN";
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});

  const action = Object.keys(statusCounts).map((status) => ({
    i18nKey: status === "UNKNOWN" ? "UNKNOWN" : `CS_${status}`,
    code: status,
  }));

  const today = new Date();
  const fromDateFormatted = "";
  const setShowToast = () => {};
  const previousPage = () => setPageOffset(0);

  return (
    <React.Fragment>
      <WSInfoLabel t={t} />
      <div
        className="summary-cards-container"
        style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          width: "100%",
        }}
      >
        {(() => {
          const statusCounts = sortedApplications.reduce((acc, app) => {
            const status = app.applicationStatus || "UNKNOWN";
            acc[status] = (acc[status] || 0) + 1;
            return acc;
          }, {});

          const wsTotalCount = data?.TotalCount ?? data?.totalCount;
          const swTotalCount = SWdata?.TotalCount ?? SWdata?.totalCount;
          const waterCount =
            !searchParams && typeof wsTotalCount === "number"
              ? wsTotalCount
              : sortedApplications.filter((app) => app?.applicationNo?.includes("WS")).length;
          const sewerageCount =
            !searchParams && typeof swTotalCount === "number"
              ? swTotalCount
              : sortedApplications.filter((app) => app?.applicationNo?.includes("SW")).length;
          const totalApplicationsCount =
            !searchParams && (typeof wsTotalCount === "number" || typeof swTotalCount === "number")
              ? (wsTotalCount || 0) + (swTotalCount || 0) + (billAmendApplications?.length || 0)
              : sortedApplications?.length || 0;

          const cards = [
            { label: "TOTAL_APPLICATIONS", name: "Total Applications", count: totalApplicationsCount, color: "#0b2e5b" },
            { label: "WATER", count: waterCount, color: "#3B82F6" },
            { label: "SEWERAGE", count: sewerageCount, color: "#F59E0B" },
            ...Object.entries(statusCounts).map(([status, count], idx) => {
              const colors = ["#10B981", "#A855F7", "#EF4444", "#64748B", "#F97316", "#06B6D4"];
              return {
                label: status === "UNKNOWN" ? "UNKNOWN" : `CS_${status}`,
                count: count,
                color: colors[idx % colors.length],
              };
            }),
          ];

          return cards.map((card, idx) => (
            <div
              key={idx}
              className="summary-card"
              style={{
                backgroundColor: "#fff",
                borderRadius: "6px",
                padding: "12px 14px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                flex: "1 1 110px",
                maxWidth: "200px",
                minWidth: "100px",
                border: "1px solid #E2E8F0",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  fontSize: "10px",
                  color: "#64748B",
                  fontWeight: "600",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                title={t(card.label, card.name)}
              >
                {t(card.label, card.name)}
              </div>
              <div style={{ fontSize: "24px", fontWeight: "700", color: card.color, marginTop: "8px" }}>{String(card.count).padStart(2, "0")}</div>
            </div>
          ));
        })()}
      </div>

      <SearchForm t={t} onSubmit={onSubmitForm} handleSubmit={handleSubmit} className="formcomposer-section-grid">
        <SearchField>
          <label>{t("WS_STATUS")}</label>
          <Controller
            control={control}
            name="status"
            render={({ field: props }) => (
              <Dropdown
                selected={props.value}
                select={props.onChange}
                onBlur={props.onBlur}
                option={action}
                optionKey="i18nKey"
                t={t}
                disable={false}
              />
            )}
          />
        </SearchField>
        <SearchField>
          <label>{t("WS_MYCONNECTIONS_APPLICATION_NO")}</label>
          {(() => {
            const { ref, ...rest } = register("applicationNo");
            return <TextInput {...rest} inputRef={ref} />;
          })()}
        </SearchField>
        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "24px" }}>
          <p
            style={{ cursor: "pointer", color: "#0b2e5b", fontWeight: "600", margin: 0 }}
            onClick={() => {
              reset({
                applicationNo: "",
                status: "",
                fromDate: fromDateFormatted,
                toDate: today,
                offset: 0,
                limit: 10,
                sortBy: "commencementDate",
                sortOrder: "DESC",
              });
              setSearchParams(null);
              setShowToast(null);
              previousPage();
            }}
          >
            {t(`ES_COMMON_CLEAR_ALL`)}
          </p>
          <SubmitBar label={t("ES_COMMON_SEARCH")} submit style={{ margin: 0 }} />
        </div>
      </SearchForm>

      <div>
        {filteredApplications?.length > 0 ? (
          isMobile ? (
            filteredApplications.map((application, index) => (
              <div key={index}>
                <WSApplication application={application} onScheduleDisconnection={(app) => setSelectedDisconnectionApp(app)} />
              </div>
            ))
          ) : (
            <Table
              t={t}
              data={pageOffset === 0 ? filteredApplications : filteredApplications.filter((app) => !app?.isBillAmendment)}
              totalRecords={(() => {
                const wsTotal = data?.TotalCount ?? data?.totalCount ?? 0;
                const swTotal = SWdata?.TotalCount ?? SWdata?.totalCount ?? 0;
                const serverMaxCount = Math.max(wsTotal, swTotal);
                if (serverMaxCount > 0) return serverMaxCount;
                const hasMoreFromServer = WSapplicationsList.length >= pageSize || SWapplicationsList.length >= pageSize;
                return hasMoreFromServer ? pageOffset + pageSize + 1 : pageOffset + filteredApplications.length;
              })()}
              columns={columns}
              onPageSizeChange={(e) => {
                setPageSize(Number(e.target.value));
                setPageOffset(0);
              }}
              currentPage={Math.floor(pageOffset / pageSize)}
              onNextPage={() => setPageOffset(pageOffset + pageSize)}
              onPrevPage={() => setPageOffset(Math.max(0, pageOffset - pageSize))}
              pageSizeLimit={pageSize}
              disableSort={true}
              autoSort={false}
            />
          )
        ) : (
          <p style={{ marginLeft: "16px", marginTop: "16px" }}>{t("WS_NO_APPLICATION_FOUND_MSG")}</p>
        )}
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
