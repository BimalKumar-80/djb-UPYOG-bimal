import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  SearchForm,
  Table,
  Card,
  Loader,
  Toast,
  CollapsibleCardPage,
  MobileNumber,
  SearchField,
  SubmitBar,
  TextInput,
  WrapUnMaskComponent,
} from "@djb25/digit-ui-react-components";
import { useForm, Controller } from "react-hook-form";
import SearchFields from "./SearchFields";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import MobileSearchWater from "./MobileSearchWater";
import { useNavigate } from "react-router-dom";
import _ from "lodash";
import { formatPropertyAddress } from "../../utils";
const SearchWaterConnection = ({ tenantId, onSubmit, data, count, resultOk, businessService, isLoading }) => {
  const navigate = useNavigate();
  const [result, setResult] = useState([]);
  const [showToast, setShowToast] = useState(null);
  // const replaceUnderscore = (str) => {
  //   str = str.replace(/_/g, " ");
  //   return str;
  // };

  const convertEpochToDate = (dateEpoch) => {
    if (dateEpoch == null || dateEpoch === undefined || dateEpoch === "") {
      return "NA";
    }
    const dateFromApi = new Date(dateEpoch);
    let month = dateFromApi.getMonth() + 1;
    let day = dateFromApi.getDate();
    let year = dateFromApi.getFullYear();
    month = (month > 9 ? "" : "0") + month;
    day = (day > 9 ? "" : "0") + day;
    return `${day}/${month}/${year}`;
  };

  useEffect(() => {
    (async () => {
      const payload = {
        BulkBillCriteria: {
          tenantId: Digit.ULBService.getCurrentTenantId(),
        },
      };
      let data = await Digit.WSService.WSSewsearchDemand(payload, window.location.href.includes("ws/sewerage/search-demand") ? "sw" : "ws");
      setResult(data.connection);
    })();
  }, []);

  const { t } = useTranslation();
  const { register, control, handleSubmit, setValue, getValues, reset } = useForm({
    defaultValues: {
      offset: 0,
      limit: 10,
      sortBy: "commencementDate",
      sortOrder: "DESC",
      searchType: "CONNECTION",
    },
  });

  // useEffect(() => {
  //   register("offset", 0);
  //   register("limit", 10);
  //   register("sortBy", "commencementDate");
  //   register("searchType", "CONNECTION");
  //   register("sortOrder", "DESC");
  //   register("propertyId", "");
  // }, [register]);

  const onSort = useCallback((args) => {
    if (args.length === 0) return;
    setValue("sortBy", args.id);
    setValue("sortOrder", args.desc ? "DESC" : "ASC");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onPageSizeChange(e) {
    setValue("limit", Number(e.target.value));
    handleSubmit(onSubmit)();
  }

  function nextPage() {
    setValue("offset", getValues("offset") + getValues("limit"));
    handleSubmit(onSubmit)();
  }
  function previousPage() {
    setValue("offset", getValues("offset") - getValues("limit"));
    handleSubmit(onSubmit)();
  }
  const isMobile = window.Digit.Utils.browser.isMobile();

  if (isMobile) {
    return <MobileSearchWater {...{ Controller, register, control, t, reset, previousPage, handleSubmit, tenantId, data, onSubmit }} />;
  }
  //need to get from workflow
  const GetCell = (value) => <span className="cell-text">{value}</span>;
  const columns = useMemo(
    () => [
      {
        Header: t("WS_COMMON_TABLE_COL_CONSUMER_NO_LABEL"),
        disableSortBy: true,
        accessor: "connectionNo",
        Cell: ({ row }) => {
          return (
            <div>
              {row.original["connectionNo"] ? (
                <span className={"link"}>
                  <Link
                    to={`/digit-ui/employee/ws/connection-details?applicationNumber=${row.original["connectionNo"]}&tenantId=${tenantId}&service=${
                      row.original?.["service"]
                    }&connectionType=${row.original?.["connectionType"]}&due=${row.original?.due || 0}&from=WS_SEWERAGE_CONNECTION_SEARCH_LABEL`}
                  >
                    {row.original["connectionNo"] || "NA"}
                  </Link>
                </span>
              ) : (
                <span>{t("NA")}</span>
              )}
            </div>
          );
        },
      },
      {
        Header: t("WS_COMMON_TABLE_COL_SERVICE_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          return GetCell(t(`WS_${row.original?.["service"]}`));
        },
      },

      {
        Header: t("WS_COMMON_TABLE_COL_OWN_NAME_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          let fullName = row.original?.["ownerNames"] || "NA";
          if (row?.original?.connectionHolders && row.original.connectionHolders.length > 0) {
            fullName = row.original.connectionHolders
              .map((holder) => {
                return `${holder?.name || ""} ${holder?.middleName || ""} ${holder?.lastName || ""}`.replace(/\s+/g, " ").trim();
              })
              .join(", ");
          }
          return GetCell(fullName || "NA");
        },
      },
      {
        Header: t("WS_COMMON_TABLE_COL_STATUS_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          return GetCell(t(`WS_${row.original?.["status"]?.toUpperCase()}`));
        },
      },
      {
        Header: t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          if (row?.original?.["due"] <= 0) {
            return GetCell(`${row.original?.["due"]}`);
          } else {
            return GetCell(`${row.original?.["due"] || "NA"}`);
          }
        },
      },
      {
        Header: t("WS_COMMON_TABLE_COL_ADDRESS"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const property = row.original?.property;
          const propertyAddress = row.original?.propertyAddress || property?.address;
          const formattedAddress = formatPropertyAddress(propertyAddress, t) || row.original?.["address"] || t("CS_NA");

          const ownerUuid = property?.owners?.[0]?.uuid;
          const propId = row.original?.propertyId || property?.propertyId;

          if (ownerUuid && propId) {
            const privacy = {
              uuid: ownerUuid,
              fieldName: ["houseNo", "buildingName", "street", "landmark", "locality", "subLocality", "block", "zone", "pincode"],
              model: "Property",
              hide: !propertyAddress,
              showValue: true,
              loadData: {
                serviceName: "/property-services/property/_search",
                requestBody: {},
                requestParam: {
                  tenantId: tenantId,
                  propertyIds: propId,
                },
                jsonPath: "Properties[0].address.street",
                isArray: false,
                d: (res) => formatPropertyAddress(_.get(res, "Properties[0].address", {}), t),
              },
            };
            return (
              <span className="cell-text">
                <WrapUnMaskComponent value={formattedAddress} iseyevisible={String(formattedAddress)?.includes("*")} privacy={privacy} />
              </span>
            );
          }

          return GetCell(formattedAddress);
        },
      },
      {
        Header: t("WS_COMMON_TABLE_COL_DUE_DATE_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const status = row.original?.["status"]?.toUpperCase() || "";
          const dueDate = row.original?.dueDate === "NA" ? t("WS_NA") : convertEpochToDate(row.original?.dueDate);
          return GetCell(status === "INACTIVE" ? t("WS_NA") : t(`${dueDate}`));
        },
      },

      {
        Header: t("WS_COMMON_TABLE_COL_ACTION_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const amount = row.original?.due;

          if (amount || amount === 0) {
            return GetCell(getActionItem(row.original?.status, row));
          } else {
            return GetCell(t(`${"WS_NA"}`));
          }
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const columns2 = useMemo(
    () => [
      {
        Header: t("WS_COMMON_TABLE_COL_CONSUMER_NO_LABEL"),
        disableSortBy: true,
        accessor: "connectionNo",
        Cell: ({ row }) => {
          return (
            <div>
              {row.original["connectionNo"] ? (
                <span className={"link"}>
                  <Link
                    to={`/digit-ui/employee/ws/connection-details?applicationNumber=${row.original["connectionNo"]}&tenantId=${tenantId}&service=${
                      row.original?.["service"]
                    }&connectionType=${row.original?.["connectionType"]}&due=${row.original?.due || 0}&from=WS_SEWERAGE_CONNECTION_SEARCH_LABEL`}
                  >
                    {row.original["connectionNo"] || "NA"}
                  </Link>
                </span>
              ) : (
                <span>{t("NA")}</span>
              )}
            </div>
          );
        },
      },
      {
        Header: t("WS_COMMON_TABLE_COL_applicationNo_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          return <div>{row.original["applicationNo"]}</div>;
        },
      },

      {
        Header: t("WS_COMMON_TABLE_COL_propertyId_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          return GetCell(t(`WS_${row.original?.["propertyId"]?.toUpperCase()}`));
        },
      },

      {
        Header: t("WS_COMMON_TABLE_COL_ACTION_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          return GetCell(generateDemand1(row));
          //return (<div style={{cursor :"pointer", color :"#a82227"}}>{t(`${"WS_COMMON_COLLECT_DEMAND"}`)} </div>)
        },
      },
    ],
    [],
  );

  const generateDemand1 = (row) => {
    return (
      <div>
        <span className="link">
          <button
            onClick={() => {
              generateDemand(row);
            }}
          >
            {t(`${"WS_COMMON_COLLECT_DEMAND"}`)}{" "}
          </button>
        </span>
      </div>
    );
  };
  const generateDemand = async (row) => {
    const payload = {
      BulkBillCriteria: {
        tenantId: Digit.ULBService.getCurrentTenantId(),
        consumerCode: row.original["connectionNo"],
      },
    };
    let data = await Digit.WSService.WSSewsearchDemandGen(payload, window.location.href.includes("ws/sewerage/search-demand") ? "sw" : "ws");

    setShowToast({
      label: `${data}`,
    });
    navigate(
      `/digit-ui/employee/payment/collect/SW/${encodeURIComponent(row.original?.["connectionNo"])}/${row.original?.["tenantId"]}?tenantId=${
        row.original?.["tenantId"]
      }?workflow=WS&ISWSCON`,
    );
  };
  const getActionItem = (status, row) => {
    const userInfo = Digit.UserService.getUser();
    const userRoles = userInfo.info.roles.map((roleData) => roleData.code);
    const isUserAllowedToAddMeterReading = userRoles.filter((role) => role === "WS_CEMP" || role === "SW_CEMP").length > 0;
    if (!isUserAllowedToAddMeterReading) return null;
    switch (status) {
      case "Active":
        return (
          <div>
            <span className="link">
              {row.original?.service === "WATER" ? (
                <Link
                  to={{
                    pathname: `/digit-ui/employee/payment/collect/${row.original?.["service"] === "WATER" ? "WS" : "SW"}/${encodeURIComponent(
                      row.original?.["connectionNo"],
                    )}/${row.original?.["tenantId"]}`,
                    search: `?tenantId=${row.original?.["tenantId"]}&workflow=WS&ISWSCON`,
                  }}
                >
                  {t(`${"WS_COMMON_COLLECT_LABEL"}`)}{" "}
                </Link>
              ) : (
                <Link
                  to={{
                    pathname: `/digit-ui/employee/payment/collect/${row.original?.["service"] === "WATER" ? "WS" : "SW"}/${encodeURIComponent(
                      row.original?.["connectionNo"],
                    )}/${row.original?.["tenantId"]}`,
                    search: `?tenantId=${row.original?.["tenantId"]}&workflow=SW&ISWSCON`,
                  }}
                >
                  {t(`${"WS_COMMON_COLLECT_LABEL"}`)}{" "}
                </Link>
              )}
            </span>
          </div>
        );
    }
  };

  const connectionNumberRegistration = register("connectionNumber", {
    pattern: {
      value: /^[a-zA-Z0-9/-]*$/,
      message: t("ERR_INVALID_CONSUMER_NO"),
    },
  });

  const mobileNumberRegistration = register("mobileNumber", {
    minLength: {
      value: 10,
      message: t("CORE_COMMON_MOBILE_ERROR"),
    },
    maxLength: {
      value: 10,
      message: t("CORE_COMMON_MOBILE_ERROR"),
    },
    pattern: {
      value: /^[6789][0-9]{9}$/,
      message: t("CORE_COMMON_MOBILE_ERROR"),
    },
  });

  return (
    <React.Fragment>
      <div className="employee-wrapper">
        {/* <div className="header" styles={{ display: "flex" }}>
        {window.location.href.includes("water") ? t("WS_WATER_SEARCH_CONNECTION_SUB_HEADER") : t("WS_SEWERAGE_SEARCH_CONNECTION_SUB_HEADER")}
      </div> */}
        {window.location.href.includes("search-demand") ? (
          ""
        ) : (
          <CollapsibleCardPage
            title={t("WS_SEARCH_FILTERS_LABEL") || "Search Filters"}
            defaultOpen={true}
            tabs={[t("WS_SMART_SEARCH"), t("WS_ADVANCED_SEARCH")]} // Define tab names
            defaultTab={t("WS_SMART_SEARCH")}
          >
            {(activeTab) => (
              <form className="ws-search-form" onSubmit={handleSubmit(onSubmit)}>
                {/* --- SMART SEARCH --- */}
                {activeTab === t("WS_SMART_SEARCH") && (
                  <div className="wt-search-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                    <div className="search-field-wrapper">
                      <label>{t("WS_MOBILE_NUMBER")}</label>
                      <MobileNumber
                        name={mobileNumberRegistration.name}
                        inputRef={mobileNumberRegistration.ref}
                        onChange={(val) =>
                          mobileNumberRegistration.onChange({
                            target: { name: mobileNumberRegistration.name, value: val },
                          })
                        }
                        onBlur={mobileNumberRegistration.onBlur}
                        type="number"
                        maxlength={10}
                      />
                      {/* <CardLabelError>{formState?.errors?.["mobileNumber"]?.message}</CardLabelError> */}
                    </div>

                    <div className="search-field-wrapper">
                      <label>{t("WS_MYCONNECTIONS_CONSUMER_NO")}</label>
                      <TextInput
                        name={connectionNumberRegistration.name}
                        inputRef={connectionNumberRegistration.ref}
                        onChange={connectionNumberRegistration.onChange}
                        onBlur={connectionNumberRegistration.onBlur}
                      />
                    </div>
                  </div>
                )}
                {/* --- ADVANCED SEARCH --- */}
                {activeTab === t("WS_ADVANCED_SEARCH") && (
                  <SearchForm className="ws-search-form-wrapper formcomposer-section-grid" onSubmit={onSubmit} handleSubmit={handleSubmit}>
                    <SearchFields {...{ register, control, reset, tenantId, t }} hideSubmitButton={true} />
                  </SearchForm>
                )}
                <SearchField className="ws-submit">
                  <SubmitBar label={t("WS_SEARCH_CONNECTION_SEARCH_BUTTON")} className="submit-bar generic-button" submit />
                  <button
                    className="clear-search generic-button"
                    onClick={() => {
                      reset({
                        searchType: "CONNECTION",
                        mobileNumber: "",
                        offset: 0,
                        limit: 10,
                        sortBy: "commencementDate",
                        sortOrder: "DESC",
                        propertyId: "",
                        connectionNumber: "",
                        oldConnectionNumber: "",
                      });
                    }}
                  >
                    {t("WS_SEARCH_CONNECTION_RESET_BUTTON")}
                  </button>
                </SearchField>
              </form>
            )}
          </CollapsibleCardPage>
        )}
        {isLoading ? <Loader type="table" /> : null}
        {data?.display && !resultOk ? (
          <Card style={{ marginTop: 20 }}>
            {t(data?.display)
              .split("\\n")
              .map((text, index) => (
                <p key={index} style={{ textAlign: "center" }}>
                  {text}
                </p>
              ))}
          </Card>
        ) : // <></>
        resultOk ? (
          <Table
            t={t}
            data={data}
            totalRecords={count}
            columns={columns}
            getCellProps={(cellInfo) => {
              return {
                style: {
                  minWidth: cellInfo.column.Header === t("ES_INBOX_APPLICATION_NO") ? "240px" : "",
                  padding: "20px 18px",
                  fontSize: "16px",
                },
              };
            }}
            onPageSizeChange={onPageSizeChange}
            currentPage={getValues("offset") / getValues("limit")}
            onNextPage={nextPage}
            onPrevPage={previousPage}
            pageSizeLimit={getValues("limit")}
            onSort={onSort}
            disableSort={false}
            autoSort={false}
            sortParams={[{ id: getValues("sortBy"), desc: getValues("sortOrder") === "DESC" ? true : false }]}
          />
        ) : null}

        {window.location.href.includes("search-demand") ? (
          result?.length > 0 ? (
            <Table
              t={t}
              data={result}
              totalRecords={count}
              columns={columns2}
              getCellProps={(cellInfo) => {
                return {
                  style: {
                    minWidth: cellInfo.column.Header === t("ES_INBOX_APPLICATION_NO") ? "240px" : "",
                    padding: "20px 18px",
                    fontSize: "16px",
                  },
                };
              }}
              onPageSizeChange={onPageSizeChange}
              currentPage={getValues("offset") / getValues("limit")}
              onNextPage={nextPage}
              onPrevPage={previousPage}
              pageSizeLimit={getValues("limit")}
              onSort={onSort}
              disableSort={false}
              autoSort={false}
              sortParams={[{ id: getValues("sortBy"), desc: getValues("sortOrder") === "DESC" ? true : false }]}
            />
          ) : (
            <Card style={{ marginTop: 20 }}>{<p style={{ textAlign: "center" }}>No Data Found</p>}</Card>
          )
        ) : (
          ""
        )}
        {showToast?.label && (
          <Toast
            label={showToast?.label}
            onClose={(w) => {
              setShowToast((x) => null);
            }}
          />
        )}
      </div>
    </React.Fragment>
  );
};

export default SearchWaterConnection;
