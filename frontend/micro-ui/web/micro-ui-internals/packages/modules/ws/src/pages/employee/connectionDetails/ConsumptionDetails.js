import {
  ActionBar,
  Card,
  DatePicker,
  Dropdown,
  FormComposer,
  Header,
  Loader,
  Modal,
  Row,
  StatusTable,
  SubmitBar,
  Table,
  TextInput,
  Toast,
  UploadFile,
  VerticalTimeline,
} from "@djb25/digit-ui-react-components";
import React, { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as func from "../../../utils";

const ConsumptionDetails = ({ view }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const location = useLocation();
  const user = Digit.UserService.getUser();
  const tenantId = user?.info?.tenantId || Digit.ULBService.getCurrentTenantId();
  let filters = func.getQueryStringParams(window.location.search);
  const { applicationNo } = Digit.Hooks.useQueryParams();
  const serviceType = filters?.service;
  let filter1 = { tenantId: tenantId, connectionNos: applicationNo };
  const [openModal, setOpenModal] = useState(false);
  const [meterDetails, setMeterDetails] = useState({});
  const [defaultValues, setDefaultValues] = useState({});
  const businessService = serviceType === "WATER" ? "WS" : "SW";
  const billTenantId = filters?.tenantId || tenantId;
  const { isLoading: isBillLoading, data: billData, refetch: refetchBill } = useQuery({
    queryKey: ["WS_CONSUMPTION_FETCH_BILL", billTenantId, applicationNo, businessService],
    queryFn: async () => {
      try {
        const res = await Digit.PaymentService.fetchBill(billTenantId, {
          consumerCode: applicationNo,
          businessService: businessService || "WS",
        });
        return res?.Bill?.[0] || null;
      } catch (err) {
        return null;
      }
    },
    enabled: Boolean(billTenantId && applicationNo),
  });
  const dueAmount = Number(billData?.totalAmount || 0);
  const mobileView = Digit.Utils.browser.isMobile() ? true : false;
  const [selectMeterStatus, setSelectMeterStatus] = useState("");
  const [showToast, setShowToast] = useState(null);
  const [error, setError] = useState(null);
  const [isEnableLoader, setIsEnableLoader] = useState(false);
  const [currentMeterReading, setCurrentReading] = useState("");
  const [selectedConsumtion, setConsumption] = useState("");
  const [selectReadingQualityCode, setSelectReadingQualityCode] = useState("");
  const [currentBillingPeriod, setBillingPeriod] = useState("");
  const [isAddMeterReadingButtonEnable, setisAddMeterReadingButtonEnable] = useState(false);
  const [billRound, setBillRound] = useState("");
  const [consumerStatus, setConsumerStatus] = useState("");
  const [reqNo, setReqNo] = useState("");
  const [editReason, setEditReason] = useState("");
  const [fileDetails, setFileDetails] = useState(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const userInfo = Digit.UserService.getUser();
  const userRoles = userInfo.info.roles.map((roleData) => roleData.code);
  const isUserAllowedToAddMeterReading = userRoles.filter((role) => role === "WS_CEMP" || role === "SW_CEMP").length > 0;

  const [meterReadingDetailsModal, setMeterReadingDetailsModal] = useState(false);
  const [meterReadingDetailsData, setMeterReadingDetailsData] = useState(null);
  const [selectedMeterReadingRow, setSelectedMeterReadingRow] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  const handleViewMeterReadingDetails = (application) => {
    setIsLoadingDetails(true);
    setSelectedMeterReadingRow(application || null);
    setMeterReadingDetailsModal(true);

    const tenantIdStr = application?.tenantId || tenantId;
    const connectionNoStr = application?.connectionNo || applicationNo;
    const billingCycleIdStr = application?.billingCycleId || application?.billingPeriodId || application?.id;

    fetchBillingStatement(
      { tenantId: tenantIdStr, connectionNo: connectionNoStr, billingCycleId: billingCycleIdStr },
      {
        onSuccess: (data) => {
          setMeterReadingDetailsData(data?.billingStatement);
          setIsLoadingDetails(false);
        },
        onError: (error) => {
          console.error(error);
          setShowToast({ key: "error", message: t("ERROR_FETCHING_METER_READING_DETAILS") });
          setMeterReadingDetailsModal(false);
          setIsLoadingDetails(false);
        },
      },
    );
  };

  const { mutate: fetchBillingStatement } = Digit.Hooks.ws.useWSBillingStatement(businessService);

  const { isLoading, isFetching: isConsumptionFetching, isError, data: response, refetch: refetchConsumption } = Digit.Hooks.ws.useWSConsumptionSearch({ filters: filter1 }, { filters: filter1 });

  const { isLoading: meterStatusLoading, data: mdmsMeterStatus } = Digit.Hooks.ws.useGetMeterStatusList(tenantId);
  const { isLoading: billingPeriodLoading, data: mdmsBillingPeriod } = Digit.Hooks.ws.useGetBillingPeriodValidation(tenantId);
  const { isLoading: readingQualityLoading, data: DJBReadingQualityCode } = Digit.Hooks.ws.useDjbReadingQualityCodeList(tenantId);

  let connectionFilters = {
    connectionNumber: applicationNo,
  };

  const { isLoading: isConnectionDetailsLoading, data: connectionDetailsData } = Digit.Hooks.ws.useOldValue({
    tenantId: tenantId,
    filters: { ...connectionFilters },
    businessService: businessService === "WS" ? "WATER" : "SEWERAGE",
  });

  const { data: meterAccountData } = Digit.Hooks.ws.useWSMeterAccountSearch({
    tenantId,
    filters: { connectionNo: applicationNo, offset: 0, limit: 10 },
    config: { enabled: Boolean(applicationNo) },
  });

  const {
    isLoading: updatingMeterConnectionLoading,
    isError: updateMeterConnectionError,
    data: updateMeterConnectionResponse,
    error: updateMeterError,
    mutate: meterReadingMutation,
  } = Digit.Hooks.ws.useMeterReadingCreateAPI(businessService);

  useEffect(() => {
    if (!isConnectionDetailsLoading) {
      let connectionDetails = businessService == "WS" ? connectionDetailsData?.WaterConnection : connectionDetailsData?.SewerageConnections;
      let connectionData = connectionDetails?.filter((ob) => ob?.applicationType?.includes("DISCONNECT"));
      if (connectionData?.length == 0) setisAddMeterReadingButtonEnable(true);
      connectionData?.map((data) => {
        if (data?.applicationStatus === "DISCONNECTION_EXECUTED" || data?.applicationStatus === "PENDING_FOR_DISCONNECTION_EXECUTION")
          setisAddMeterReadingButtonEnable(false);
        else setisAddMeterReadingButtonEnable(true);
      });
    }
  }, [connectionDetailsData]);

  const convertDateToEpoch = (dateString, dayStartOrEnd = "dayend") => {
    //example input format : "2018-10-02"
    try {
      const parts = dateString.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
      const DateObj = new Date(Date.UTC(parts[1], parts[2] - 1, parts[3]));
      DateObj.setMinutes(DateObj.getMinutes() + DateObj.getTimezoneOffset());
      if (dayStartOrEnd === "dayend") {
        DateObj.setHours(DateObj.getHours() + 24);
        DateObj.setSeconds(DateObj.getSeconds() - 1);
      }
      return DateObj.getTime();
    } catch (e) {
      return dateString;
    }
  };
  const getBillingPeriodFromMdms = mdmsBillingPeriod?.MdmsRes?.["ws-services-masters"]?.billingPeriod?.filter((e) => e.connectionType === "Metered");

  const popUp = () => {
    setOpenModal(true);
    setBillRound("");
    setConsumerStatus("");
    setReqNo("");
    setEditReason("");
    setFileDetails(null);
    const firstReading = response?.meterReadings?.[0];
    setMeterDetails(firstReading);
    const initialStatus = firstReading?.meterStatus
      ? {
          code: firstReading?.meterStatus,
          i18nKey: `WS_SERVICES_CALCULATION_METERSTATUS_${Digit.Utils.locale.getTransformedLocale(firstReading?.meterStatus)}`,
        }
      : "";
    setSelectMeterStatus(initialStatus);
    setBillingPeriod(`${getDate(firstReading?.currentReadingDate)} - ${getDate(convertDateToEpoch(Digit.Utils.date.getDate()))}`);
    if ((initialStatus?.code || "").toLowerCase() === "working") {
      const okOption = ReadingQualityCodeList?.find((item) => (item?.code || "").toLowerCase() === "ok");
      setSelectReadingQualityCode(
        okOption || {
          code: "OK",
          i18nKey: `WS_SERVICES_CALCULATION_DJBREADINGQUALITYCODE_${Digit.Utils.locale.getTransformedLocale("OK")}`,
        },
      );
    } else {
      setSelectReadingQualityCode("");
    }
  };

  const closeModal = () => {
    setOpenModal(false);
    setSelectMeterStatus("");
    setBillRound("");
    setConsumerStatus("");
    setReqNo("");
    setEditReason("");
    setFileDetails(null);
  };

  const handleMeterDocUpload = async (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    setIsUploadingDoc(true);
    try {
      const uploadTenant = tenantId?.split(".")[0] || Digit.ULBService.getStateId() || "dl";
      const res = await Digit.UploadServices.Filestorage("WS", file, uploadTenant);
      const fileStoreId = res?.data?.files?.[0]?.fileStoreId;
      if (!fileStoreId) {
        throw new Error("File upload failed");
      }
      const nowEpoch = String(Date.now());
      const ext = file.name?.includes(".") ? file.name.split(".").pop().toLowerCase() : "";
      setFileDetails({
        fileStoreId,
        createDate: nowEpoch,
        ext,
        lastAccessedDate: nowEpoch,
        lastModifiedDate: String(file.lastModified || Date.now()),
        msg: "Meter reading image uploaded successfully",
        name: file.name,
        size: file.size,
        status: "ACTIVE",
        skipInternalApi: false,
        kno: meterDetails?.connectionNo || applicationNo || "",
        billRound: billRound.trim(),
      });
    } catch (err) {
      const errMsg = err?.response?.data?.Errors?.[0]?.message || err?.message || "Failed to upload document";
      setShowToast({ key: "error", message: errMsg });
      setError(errMsg);
      setTimeout(closeToast, 5000);
    } finally {
      setIsUploadingDoc(false);
    }
  };
  const closeToast = () => {
    setShowToast(false);
    setError(null);
  };

  const onSubmit = async (data) => {
    let fromDate = parseInt(meterDetails?.currentReadingDate);
    let selectedDate = parseInt(convertDateToEpoch(data?.currentReadingDate));
    let toDate = parseInt(convertDateToEpoch(Digit.Utils.date.getDate()));
    if (!selectReadingQualityCode?.code) {
      setShowToast({ key: "error", message: t("ERR_READING_QUALITY_CODE_REQUIRED") });
      setError(t("ERR_READING_QUALITY_CODE_REQUIRED"));
      setTimeout(closeToast, 5000);
      return;
    }
    if (isWorkingMeter) {
      if (!data?.currentReading || data?.currentReading == null || data?.currentReading === "") {
        setShowToast({ key: "error", message: t("ERR_CURRENT_READING_REQUIRED") });
        setError(t("ERR_CURRENT_READING_REQUIRED"));
        setTimeout(closeToast, 5000);
        return;
      }
      if (selectedDate < fromDate || selectedDate > toDate) {
        setShowToast({ key: "error", message: t("ERR_CURRENT_READING_DATE_SHOULD_NOT_BE_LESS_THAN_FROM_DATE_AND_NOT_GREATER_THAN_TO_DATE") });
        setError(t("ERR_CURRENT_READING_DATE_SHOULD_NOT_BE_LESS_THAN_FROM_DATE_AND_NOT_GREATER_THAN_TO_DATE"));
        setTimeout(closeToast, 5000);
        return;
      }
      //check if the current reading is less than last reading
      if (data?.currentReading <= details?.[0]?.currentReading) {
        setShowToast({ key: "error", message: t("CURRENT_READING_ERROR") });
        setError(t("CURRENT_READING_ERROR"));
        setTimeout(closeToast, 5000);
        return;
      }
    } else {
      data.currentReading = parseInt(meterDetails?.currentReading) + parseInt(data?.consumption);
    }
    if (!billRound.trim() || !consumerStatus.trim() || !reqNo.trim() || !fileDetails?.fileStoreId) {
      setShowToast({ key: "error", message: t("ES_COMMON_PLEASE_FILL_ALL_MANDATORY_FIELDS") });
      setError(t("ES_COMMON_PLEASE_FILL_ALL_MANDATORY_FIELDS"));
      setTimeout(closeToast, 5000);
      return;
    }
    let meterReadingsJS = {
      billingPeriod: `${getDate(meterDetails?.currentReadingDate)} - ${getDate(data?.currentReadingDate)}`,
      connectionNo: meterDetails?.connectionNo,
      currentReading: data?.currentReading,
      currentReadingDate: convertDateToEpoch(data?.currentReadingDate),
      lastReading: meterDetails?.currentReading,
      lastReadingDate: meterDetails?.currentReadingDate,
      meterStatus: selectMeterStatus?.code,
      readingQualityCode: selectReadingQualityCode?.code,
      tenantId: meterDetails?.tenantId,
      billRound: billRound.trim(),
      consumerStatus: consumerStatus.trim(),
      reqNo: reqNo.trim(),
      editReason: editReason?.trim() ? editReason.trim() : null,
      fileDetails: {
        ...fileDetails,
        kno: meterDetails?.connectionNo || applicationNo || "",
        billRound: billRound.trim(),
      },
    };
    let meterReadingsPayload = { meterReadings: meterReadingsJS };

    if (meterReadingMutation) {
      setIsEnableLoader(true);
      await meterReadingMutation(meterReadingsPayload, {
        onError: (error, variables) => {
          setIsEnableLoader(false);
          const errMsg =
            error?.response?.data?.Errors?.[0]?.message ||
            error?.response?.data?.Errors?.[0]?.code ||
            (typeof error?.message === "string" ? error.message : null) ||
            "Failed to add meter reading";
          setShowToast({ key: "error", message: errMsg });
          setTimeout(closeToast, 5000);
        },
        onSuccess: async (data, variables) => {
          setIsEnableLoader(false);
          const apiErrors = data?.response?.data?.Errors || data?.data?.Errors;
          if (Array.isArray(apiErrors) && apiErrors.length > 0) {
            const errMsg = apiErrors[0]?.message || apiErrors[0]?.code || "Failed to add meter reading";
            setShowToast({ key: "error", message: errMsg });
            setTimeout(closeToast, 5000);
            return;
          }
          if (data instanceof Error || data?.isAxiosError || data?.error) {
            const errMsg = (typeof data?.message === "string" ? data.message : null) || "Failed to add meter reading";
            setShowToast({ key: "error", message: errMsg });
            setTimeout(closeToast, 5000);
            return;
          }
          closeModal();
          setShowToast({ key: "success", message: "WS_METER_READING_ADDED_SUCCESFULLY" });
          setTimeout(closeToast, 3000);
          refetchConsumption?.();
          refetchBill?.();
        },
      });
    }
  };
  const isWorkingMeter = (selectMeterStatus?.code || "").toLowerCase() === "working";

  const optionsList = useMemo(() => {
    return (
      mdmsMeterStatus?.MdmsRes?.["ws-services-calculation"]?.MeterStatus?.filter((status) =>
        typeof status === "object" ? status?.active === true || status?.active === "true" : true,
      )?.map((status) => {
        const statusCode = typeof status === "object" ? status.name || status.code : status;
        return {
          code: statusCode,
          i18nKey: `WS_SERVICES_CALCULATION_METERSTATUS_${Digit.Utils.locale.getTransformedLocale(statusCode)}`,
        };
      }) || []
    );
  }, [mdmsMeterStatus]);

  const ReadingQualityCodeList = useMemo(() => {
    return (
      DJBReadingQualityCode?.MdmsRes?.["ws-services-calculation"]?.DJBReadingQualityCode?.filter((status) =>
        typeof status === "object" ? status?.active === true || status?.active === "true" : true,
      )?.map((status) => {
        const statusCode = typeof status === "object" ? status.code || status.name : status;
        return {
          code: statusCode,
          i18nKey: `WS_SERVICES_CALCULATION_DJBREADINGQUALITYCODE_${Digit.Utils.locale.getTransformedLocale(statusCode)}`,
        };
      }) || []
    );
  }, [DJBReadingQualityCode]);

  const filteredReadingQualityCodeList = useMemo(() => {
    if (!ReadingQualityCodeList || ReadingQualityCodeList.length === 0) return [];
    if (isWorkingMeter) {
      return ReadingQualityCodeList.filter((item) => (item?.code || "").toLowerCase() === "ok");
    }
    if (selectMeterStatus?.code) {
      return ReadingQualityCodeList.filter((item) => (item?.code || "").toLowerCase() !== "ok");
    }
    return ReadingQualityCodeList;
  }, [ReadingQualityCodeList, isWorkingMeter, selectMeterStatus?.code]);

  useEffect(() => {
    if (!openModal) return;

    if (isWorkingMeter) {
      const okOption = ReadingQualityCodeList?.find((item) => (item?.code || "").toLowerCase() === "ok");
      if (okOption && (selectReadingQualityCode?.code || "").toLowerCase() !== "ok") {
        setSelectReadingQualityCode(okOption);
      }
    } else if (selectMeterStatus?.code) {
      if ((selectReadingQualityCode?.code || "").toLowerCase() === "ok") {
        setSelectReadingQualityCode("");
      }
    }
  }, [openModal, isWorkingMeter, selectMeterStatus?.code, ReadingQualityCodeList]);

  const onFormValueChange = (setValue, formData, formState) => {
    if (isWorkingMeter) {
      setCurrentReading(formData?.currentReading);
      setBillingPeriod(`${getDate(meterDetails?.currentReadingDate)} - ${getDate(formData?.currentReadingDate)}`);
      if (parseInt(currentMeterReading) < parseInt(details?.[0]?.lastReading)) {
        formData.consumption = "0";
        setConsumption("0");
      } else {
        formData.consumption = `${parseInt(currentMeterReading) - parseInt(details?.[0]?.currentReading)}`;
        setConsumption(formData.consumption);
      }
    } else {
      setConsumption(formData.consumption);
    }
  };
  let tempObj = {};
  let tempObj1 = {};
  const getDate = (epochdate) => {
    return epochdate
      ? new Date(epochdate).getDate() + "/" + (new Date(epochdate).getMonth() + 1) + "/" + new Date(epochdate).getFullYear().toString()
      : "NA";
  };

  const details = response?.meterReadings;

  const config = {
    label: {
      heading: `WS_CONSUMPTION_BUTTON_METER_READING_LABEL`,
      submit: `CORE_COMMON_SAVE`,
      cancel: "CORE_CHANGE_TENANT_CANCEL",
    },
    form: [
      {
        body: [
          {
            populators: (
              <StatusTable>
                <Row
                  key={t("WS_VIEW_BILL_BILLING_PERIOD_LABEL")}
                  label={`${t("WS_VIEW_BILL_BILLING_PERIOD_LABEL")}`}
                  text={currentBillingPeriod}
                  className="border-none"
                />
              </StatusTable>
            ),
          },
          {
            label: `${t("WS_SERV_DETAIL_METER_STAT")}`,
            isMandatory: true,
            type: "dropdown",
            populators: (
              <Dropdown
                option={optionsList}
                autoComplete="off"
                optionKey="i18nKey"
                id="meterStatus"
                select={(e) => {
                  setSelectMeterStatus(e);
                  setConsumption("");
                  if ((e?.code || "").toLowerCase() === "working") {
                    const okOption = ReadingQualityCodeList?.find((item) => (item?.code || "").toLowerCase() === "ok");
                    setSelectReadingQualityCode(
                      okOption || {
                        code: "OK",
                        i18nKey: `WS_SERVICES_CALCULATION_DJBREADINGQUALITYCODE_${Digit.Utils.locale.getTransformedLocale("OK")}`,
                      },
                    );
                  } else {
                    setSelectReadingQualityCode("");
                  }
                }}
                selected={selectMeterStatus}
                t={t}
              />
            ),
          },
          {
            populators: (
              <StatusTable>
                <Row
                  key={t("WS_CONSUMPTION_DETAILS_LAST_READING_LABEL")}
                  label={`${t("WS_CONSUMPTION_DETAILS_LAST_READING_LABEL")}`}
                  text={details?.[0]?.currentReading}
                  className="border-none"
                />
              </StatusTable>
            ),
          },
          {
            populators: (
              <StatusTable>
                <Row
                  key={t("WS_CONSUMPTION_DETAILS_LAST_READING_DATE_LABEL")}
                  label={`${t("WS_CONSUMPTION_DETAILS_LAST_READING_DATE_LABEL")}`}
                  text={getDate(details?.[0]?.currentReadingDate)}
                  className="border-none"
                />
              </StatusTable>
            ),
          },
          {
            label: t("WS_CONSUMPTION_DETAILS_CURRENT_READING_LABEL"),
            isMandatory: isWorkingMeter ? true : false,
            disable: isWorkingMeter ? false : true,
            type: "number",
            populators: {
              name: "currentReading",
              ...(tempObj = isWorkingMeter ? {} : { value: "" }),
            },
          },
          {
            label: t("WS_CONSUMPTION_DETAILS_CURRENT_READING_DATE_LABEL"),
            isMandatory: isWorkingMeter ? true : false,
            disable: isWorkingMeter ? false : true,
            type: "custom",
            populators: {
              name: "currentReadingDate",
              validation: {
                required: isWorkingMeter ? true : false,
              },
              customProps: {},
              defaultValue: "",
              component: (props, customProps) => (
                <DatePicker
                  onChange={props?.field?.onChange || props?.onChange}
                  date={props?.field?.value ?? props?.value}
                  {...customProps}
                  disabled={isWorkingMeter ? false : true}
                />
              ),
            },
          },
          {
            label: `${t("WS_READING_QUALITY_CODE")}`,
            isMandatory: true,
            type: "dropdown",
            populators: (
              <Dropdown
                option={filteredReadingQualityCodeList}
                autoComplete="off"
                optionKey="i18nKey"
                id="readingQualityCode"
                select={(e) => {
                  setSelectReadingQualityCode(e);
                }}
                selected={selectReadingQualityCode}
                t={t}
              />
            ),
          },
          {
            label: t("WS_SERV_DETAIL_CONSUMP"),
            isMandatory: false,
            type: "number",
            disable: isWorkingMeter ? true : false,
            populators: {
              ...(tempObj1 = isWorkingMeter
                ? {
                    name: "consumption",
                    value: selectedConsumtion,
                  }
                : {
                    name: "consumption",
                  }),
            },
          },
          {
            label: "Bill Round",
            isMandatory: true,
            populators: (
              <TextInput
                value={billRound}
                placeholder="2026-03"
                onChange={(e) => setBillRound(e.target.value)}
              />
            ),
          },
          {
            label: "Consumer Status",
            isMandatory: true,
            populators: (
              <TextInput
                value={consumerStatus}
                placeholder="60"
                onChange={(e) => setConsumerStatus(e.target.value.replace(/\D/g, ""))}
              />
            ),
          },
          {
            label: "Req No",
            isMandatory: true,
            populators: (
              <TextInput
                value={reqNo}
                placeholder="1"
                onChange={(e) => setReqNo(e.target.value.replace(/\D/g, ""))}
              />
            ),
          },
          {
            label: "Edit Reason",
            isMandatory: false,
            populators: (
              <TextInput
                value={editReason}
                placeholder="Enter Edit Reason (Optional)"
                onChange={(e) => setEditReason(e.target.value)}
              />
            ),
          },
          {
            label: "Upload Document",
            isMandatory: true,
            populators: (
              <UploadFile
                id="consumption-meter-doc-upload"
                extraStyleName="propertyCreate"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onUpload={handleMeterDocUpload}
                onDelete={() => setFileDetails(null)}
                message={
                  isUploadingDoc
                    ? "Uploading..."
                    : fileDetails?.fileStoreId
                    ? `1 ${t("CS_ACTION_FILEUPLOADED")} (${fileDetails.name})`
                    : t("CS_ACTION_NO_FILEUPLOADED")
                }
              />
            ),
          },
        ],
      },
    ],
  };
  const Heading = (props) => {
    return <h1 className="heading-m">{props.label}</h1>;
  };

  const Close = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF">
      <path d="M0 0h24v24H0V0z" fill="none" />
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
    </svg>
  );

  const CloseBtn = (props) => {
    return (
      <div className="icon-bg-secondary" onClick={props.onClick}>
        <Close />
      </div>
    );
  };

  const consumption = (currentReading, lastReading) => {
    if (
      currentReading !== null &&
      currentReading !== undefined &&
      lastReading !== null &&
      lastReading !== undefined &&
      currentReading !== "" &&
      lastReading !== ""
    ) {
      return Number(currentReading - lastReading);
    } else return t("NA");
  };

  const columns = useMemo(
    () => [
      {
        Header: t("WS_MYCONNECTIONS_CONSUMER_NO"),
        accessor: "connectionNo",
        disableSortBy: true,
        Cell: ({ row }) => <span>{row.original?.connectionNo || t("NA")}</span>,
      },
      {
        Header: t("BILLING ROUND"),
        accessor: "billRound",
        disableSortBy: true,
        Cell: ({ row }) => <span>{row.original?.billRound || t("NA")}</span>,
      },
      // {
      //   Header: t("WS_CONSUMPTION_DETAILS_METER_STATUS_LABEL"),
      //   accessor: "meterStatus",
      //   disableSortBy: true,
      //   Cell: ({ row }) => <span>{row.original?.meterStatus || t("NA")}</span>,
      // },
      {
        Header: t("WS_READING_QUALITY_CODE"),
        accessor: "readingQualityCode",
        disableSortBy: true,
        Cell: ({ row }) => <span>{row.original?.readingQualityCode || t("NA")}</span>,
      },
      {
        Header: t("WS_CONSUMPTION_DETAILS_LAST_READING_LABEL"),
        accessor: "lastReading",
        disableSortBy: true,
        Cell: ({ row }) => (
          <span>{row.original?.lastReading !== undefined && row.original?.lastReading !== null ? row.original?.lastReading : t("NA")}</span>
        ),
      },
      {
        Header: t("WS_CONSUMPTION_DETAILS_LAST_READING_DATE_LABEL"),
        accessor: "lastReadingDate",
        disableSortBy: true,
        Cell: ({ row }) => <span>{row.original?.lastReadingDate ? Digit.DateUtils.ConvertEpochToDate(row.original?.lastReadingDate) : t("NA")}</span>,
      },
      {
        Header: t("WS_SERV_DETAIL_CUR_METER_READ"),
        accessor: "currentReading",
        disableSortBy: true,
        Cell: ({ row }) => (
          <span>{row.original?.currentReading !== undefined && row.original?.currentReading !== null ? row.original?.currentReading : t("NA")}</span>
        ),
      },
      {
        Header: t("WS_CONSUMPTION_DETAILS_CURRENT_READING_DATE_LABEL"),
        accessor: "currentReadingDate",
        disableSortBy: true,
        Cell: ({ row }) => (
          <span>{row.original?.currentReadingDate ? Digit.DateUtils.ConvertEpochToDate(row.original?.currentReadingDate) : t("NA")}</span>
        ),
      },
      {
        Header: t("WS_CONSUMPTION_DETAILS_CONSUMPTION_LABEL"),
        id: "consumption",
        disableSortBy: true,
        Cell: ({ row }) => <span>{consumption(row.original?.currentReading, row.original?.lastReading)}</span>,
      },
      {
        Header: t("WS_COMMON_TABLE_COL_ACTION_LABEL"),
        id: "action",
        disableSortBy: true,
        Cell: ({ row }) => (
          <SubmitBar
            style={{
              backgroundColor: "#0A4275",
              color: "#FFFFFF",
              minWidth: "auto",
              padding: "6px 14px",
              fontSize: "12px",
              height: "auto",
              margin: "0px",
              whiteSpace: "nowrap",
            }}
            label={t("VIEW_METER_READING_DETAILS")}
            onSubmit={() => handleViewMeterReadingDetails(row.original)}
          />
        ),
      },
    ],
    [t],
  );

  if (isLoading || isConnectionDetailsLoading) {
    return <Loader />;
  }
  let { meterReadings } = response || {};
  const connObj =
    (businessService === "WS" ? connectionDetailsData?.WaterConnection?.[0] : connectionDetailsData?.SewerageConnections?.[0]) ||
    connectionDetailsData?.WaterConnection?.[0] ||
    connectionDetailsData?.SewerageConnections?.[0] ||
    {};
  const holder = connObj?.connectionHolders?.[0] || {};
  const connAddDetails = connObj?.additionalDetails || {};
  const meterAccount =
    meterAccountData?.rows?.find((r) => r?.connectionNo === applicationNo) || meterAccountData?.rows?.[0] || location?.state?.accountData || {};
  const summaryItems = [
    { label: t("WS_CONSUMER_NAME_LABEL"), value: meterAccount?.consumerName || connAddDetails?.ownerName || holder?.name || t("NA") },
    { label: t("WS_CONNECTION_NO_LABEL"), value: meterAccount?.connectionNo || connObj?.connectionNo || applicationNo || t("NA") },
    { label: "Old Connection Number", value: meterAccount?.oldConnectionNo || connObj?.oldConnectionNo || t("NA") },
    {
      label: t("WS_MOBILE_NUMBER_LABEL"),
      value: meterAccount?.mobileNumber || connAddDetails?.ownerContactNumber || holder?.mobileNumber || t("NA"),
    },
    { label: t("WS_SERV_DETAIL_METER_ID"), value: meterAccount?.meterNumber || connObj?.meterId || t("NA") },
    { label: t("WS_CONNECTION_TYPE_LABEL"), value: connObj?.connectionType || (meterAccount?.meterNumber ? "Metered" : t("NA")) },
    {
      label: t("WS_CATEGORY_LABEL"),
      value:
        meterAccount?.categoryCode ||
        connAddDetails?.categoryType ||
        connAddDetails?.propertyCategory?.name ||
        connAddDetails?.propertyCategory?.code ||
        t("NA"),
    },
    { label: t("WS_ZONE_LABEL"), value: meterAccount?.zoneLocation || connAddDetails?.zone || connAddDetails?.zro || t("NA") },
    { label: "MRD Key", value: meterAccount?.meterReaderKey || connAddDetails?.meterReaderKey || t("NA") },
    { label: t("WS_STATUS_LABEL"), value: meterAccount?.accountStatus || connObj?.status || t("NA") },
    {
      label: t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL") || "Amount Due",
      value: isBillLoading ? "..." : `₹ ${billData?.totalAmount ?? 0}`,
    },
    {
      label: t("CS_COMMON_ACTIONS") || "Actions",
      value: isBillLoading ? (
        "..."
      ) : dueAmount > 0 && applicationNo ? (
        <Link
          to={{
            pathname: `/digit-ui/employee/payment/collect/${businessService || "WS"}/${encodeURIComponent(applicationNo)}/${billTenantId}`,
            search: `?tenantId=${encodeURIComponent(billTenantId)}&workflow=${businessService || "WS"}&ISWSCON`,
          }}
          style={{
            display: "inline-block",
            padding: "6px 14px",
            backgroundColor: "#0b4b6f",
            color: "#ffffff",
            borderRadius: "4px",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "13px",
            whiteSpace: "nowrap",
          }}
        >
          {t("WS_COMMON_COLLECT_LABEL")}
        </Link>
      ) : (
        <span style={{ color: "#6b7280" }}>{t("WS_NO_DUES")}</span>
      ),
    },
  ];

  return (
    <React.Fragment>
      {/* <div className="employee-form-section-wrapper">
        <VerticalTimeline config={[{ timeLine: [{ actions: "WS_VIEW_CONSUMPTION", currentStep: 1 }] }]} showFinalStep={false} /> */}

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "16px", minWidth: 0, overflowX: "auto" }}>
        <Card style={{ marginBottom: 0 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px 24px",
              padding: "4px 0",
            }}
          >
            {summaryItems.map((item, idx) => (
              <div key={idx} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "13px", color: "#505A5F", fontWeight: 500 }}>{item.label}</span>
                <span style={{ fontSize: "15px", color: "#0B0C0C", fontWeight: 600, wordBreak: "break-word" }}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
        {isConsumptionFetching ? (
          <Card>
            <Loader />
          </Card>
        ) : meterReadings?.length > 0 ? (
          <Table
            t={t}
            data={meterReadings}
            columns={columns}
            totalRecords={meterReadings?.length}
            manualPagination={false}
            isPaginationRequired={true}
            pageSizeLimit={10}
            disableSort={true}
            autoSort={false}
            getCellProps={() => ({
              style: {
                whiteSpace: "nowrap",
                padding: "16px 14px",
                fontSize: "14px",
              },
            })}
          />
        ) : (
          <Card>
            <p style={{ marginLeft: "16px", marginTop: "16px" }}>{t("WS_NO_CONSUMPTION_FOUND")}</p>
          </Card>
        )}
      </div>
      {isLoading ||
      meterStatusLoading ||
      billingPeriodLoading ||
      !isUserAllowedToAddMeterReading ||
      filters?.from === "WS_COMMON_CONNECTION_DETAIL" ||
      filters?.from === "ABG_BILL_DETAILS_HEADER" ? null : (
        <div>
          {isAddMeterReadingButtonEnable && (
            <ActionBar>
              <SubmitBar label={t("WS_CONSUMPTION_BUTTON_METER_READING_LABEL")} onSubmit={popUp} />
            </ActionBar>
          )}
        </div>
      )}
      {/* </div> */}
      {openModal && (
        <Modal
          headerBarMain={<Heading label={t(config.label.heading)} />}
          headerBarEnd={<CloseBtn onClick={closeModal} />}
          actionCancelLabel={t(config.label.cancel)}
          actionCancelOnSubmit={closeModal}
          actionSaveLabel={t(config.label.submit)}
          actionSaveOnSubmit={() => {}}
          formId="modal-action"
          popupStyles={mobileView ? { width: "95%", maxWidth: "720px" } : {}}
          popupModuleMianStyles={mobileView ? { paddingLeft: "5px" } : {}}
        >
          {isEnableLoader ? (
            <Loader />
          ) : (
            <FormComposer
              config={config.form}
              onFormValueChange={onFormValueChange}
              cardStyle={{ marginLeft: "0px", marginRight: "0px", marginTop: "0px" }}
              className="BPAemployeeCard"
              noBoxShadow
              inline
              childrenAtTheBottom
              onSubmit={onSubmit}
              defaultValues={defaultValues}
              formId="modal-action"
            />
          )}
        </Modal>
      )}

      {meterReadingDetailsModal && (
        <Modal
          headerBarMain={<Heading label={t("WS_METER_READING_DETAILS")} />}
          headerBarEnd={<CloseBtn onClick={() => setMeterReadingDetailsModal(false)} />}
          actionCancelLabel={t("CORE_CHANGE_TENANT_CANCEL")}
          actionCancelOnSubmit={() => setMeterReadingDetailsModal(false)}
          hideSubmit={true}
          formId="meter-reading-details-modal"
          popupStyles={{ width: mobileView ? "100%" : "800px" }}
        >
          {isLoadingDetails ? (
            <Loader />
          ) : meterReadingDetailsData ? (
            <div>
              <div style={{ marginBottom: "16px" }}>
                <Header>{t("WS_CONSUMER_DETAILS")}</Header>
                <StatusTable>
                  <Row label={t("WS_CONNECTION_NO")} text={meterReadingDetailsData.consumer?.connectionNo || t("NA")} className="border-none" />
                  <Row label={t("WS_TARIFF_CATEGORY")} text={meterReadingDetailsData.consumer?.tariffCategory || t("NA")} className="border-none" />
                  <Row label={t("WS_PROPERTY_USAGE")} text={meterReadingDetailsData.consumer?.propertyUsage || t("NA")} className="border-none" />
                  <Row
                    label={t("WS_PROPERTY_AREA_SQM")}
                    text={meterReadingDetailsData.consumer?.propertyAreaSqm ?? t("NA")}
                    className="border-none"
                  />
                </StatusTable>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <Header>{t("WS_BILLING_CYCLE")}</Header>
                <StatusTable>
                  <Row
                    label={t("WS_PERIOD_FROM")}
                    text={
                      meterReadingDetailsData.billingCycle?.periodFrom
                        ? Digit.DateUtils.ConvertEpochToDate(meterReadingDetailsData.billingCycle?.periodFrom)
                        : t("NA")
                    }
                    className="border-none"
                  />
                  <Row
                    label={t("WS_PERIOD_TO")}
                    text={
                      meterReadingDetailsData.billingCycle?.periodTo
                        ? Digit.DateUtils.ConvertEpochToDate(meterReadingDetailsData.billingCycle?.periodTo)
                        : t("NA")
                    }
                    className="border-none"
                  />
                  <Row
                    label={t("WS_READING_QUALITY_CODE")}
                    text={meterReadingDetailsData.billingCycle?.readingQualityCode || t("NA")}
                    className="border-none"
                  />
                  <Row label={t("WS_BILLING_BASIS")} text={meterReadingDetailsData.billingCycle?.billingBasis || t("NA")} className="border-none" />
                  <Row
                    label={t("WS_CORRECTION_STATUS")}
                    text={meterReadingDetailsData.billingCycle?.correctionStatus || t("NA")}
                    className="border-none"
                  />
                  <Row label={t("WS_STATUS")} text={meterReadingDetailsData.billingCycle?.status || t("NA")} className="border-none" />
                  <Row
                    label={t("WS_AVERAGE_CYCLE_COUNT")}
                    text={meterReadingDetailsData.billingCycle?.averageCycleCount ?? t("NA")}
                    className="border-none"
                  />
                  <Row
                    label={t("WS_PROVISIONAL_CYCLE_COUNT")}
                    text={meterReadingDetailsData.billingCycle?.provisionalCycleCount ?? t("NA")}
                    className="border-none"
                  />
                  <Row label={t("WS_ZRO_STATUS")} text={meterReadingDetailsData.billingCycle?.zroStatus || t("NA")} className="border-none" />
                  <Row label={t("WS_ZRO_REMARKS")} text={meterReadingDetailsData.billingCycle?.zroRemarks || t("NA")} className="border-none" />
                </StatusTable>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <Header>{t("WS_READING_DETAILS")}</Header>
                <StatusTable>
                  <Row label={t("WS_PREVIOUS_READING")} text={meterReadingDetailsData.reading?.previousReading ?? t("NA")} className="border-none" />
                  <Row
                    label={t("WS_PREVIOUS_READING_DATE")}
                    text={
                      meterReadingDetailsData.reading?.previousReadingDate
                        ? Digit.DateUtils.ConvertEpochToDate(meterReadingDetailsData.reading?.previousReadingDate)
                        : t("NA")
                    }
                    className="border-none"
                  />
                  <Row label={t("WS_CURRENT_READING")} text={meterReadingDetailsData.reading?.currentReading ?? t("NA")} className="border-none" />
                  <Row
                    label={t("WS_CURRENT_READING_DATE")}
                    text={
                      meterReadingDetailsData.reading?.currentReadingDate
                        ? Digit.DateUtils.ConvertEpochToDate(meterReadingDetailsData.reading?.currentReadingDate)
                        : t("NA")
                    }
                    className="border-none"
                  />
                  <Row
                    label={t("WS_PREVIOUS_CONSUMPTION")}
                    text={meterReadingDetailsData.reading?.previousConsumption ?? t("NA")}
                    className="border-none"
                  />
                  <Row
                    label={t("WS_ACTUAL_CONSUMPTION")}
                    text={meterReadingDetailsData.reading?.actualConsumption ?? t("NA")}
                    className="border-none"
                  />
                  <Row
                    label={t("WS_MONTHLY_CONSUMPTION")}
                    text={meterReadingDetailsData.reading?.monthlyConsumption ?? t("NA")}
                    className="border-none"
                  />
                  <Row
                    label={t("WS_BILLING_CONSUMPTION")}
                    text={meterReadingDetailsData.reading?.billingConsumption ?? t("NA")}
                    className="border-none"
                  />
                  <Row label={t("WS_BILLING_DAYS")} text={meterReadingDetailsData.reading?.billingDays ?? t("NA")} className="border-none" />
                  <Row
                    label={t("WS_AVERAGE_CONSUMPTION")}
                    text={meterReadingDetailsData.reading?.averageConsumption ?? t("NA")}
                    className="border-none"
                  />
                  {/* <Row label={t("WS_DEVIATION_FACTOR")} text={meterReadingDetailsData.reading?.deviationFactor ?? t("NA")} className="border-none" />
                  <Row label={t("WS_UNIT")} text={meterReadingDetailsData.reading?.unit || t("NA")} className="border-none" /> */}
                </StatusTable>
              </div>

              {/* {meterReadingDetailsData.billingDecision && (
                <div style={{ marginBottom: "16px" }}>
                  <Header>{t("WS_BILLING_DECISION")}</Header>
                  <StatusTable>
                    <Row label={t("WS_BASIS")} text={meterReadingDetailsData.billingDecision?.basis || t("NA")} className="border-none" />
                    <Row label={t("WS_REASON_CODE")} text={meterReadingDetailsData.billingDecision?.reasonCode || t("NA")} className="border-none" />
                    <Row label={t("WS_REASON")} text={meterReadingDetailsData.billingDecision?.reason || t("NA")} className="border-none" />
                    <Row
                      label={t("WS_ACTUAL_READING_AVAILABLE")}
                      text={meterReadingDetailsData.billingDecision?.actualReadingAvailable ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_HISTORICAL_AVERAGE")}
                      text={meterReadingDetailsData.billingDecision?.historicalAverage ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_MINIMUM_BILLING_CONSUMPTION")}
                      text={meterReadingDetailsData.billingDecision?.minimumBillingConsumption ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_AVERAGE_CYCLE_COUNT")}
                      text={meterReadingDetailsData.billingDecision?.averageCycleCount ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_PROVISIONAL_CYCLE_COUNT")}
                      text={meterReadingDetailsData.billingDecision?.provisionalCycleCount ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_BILLING_RULE_CODE")}
                      text={meterReadingDetailsData.billingDecision?.billingRuleCode || t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_CONFIGURED_AVERAGE_MAXIMUM_CYCLES")}
                      text={meterReadingDetailsData.billingDecision?.configuredAverageMaximumCycles ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_CONFIGURED_PROVISIONAL_MAXIMUM_CYCLES")}
                      text={meterReadingDetailsData.billingDecision?.configuredProvisionalMaximumCycles ?? t("NA")}
                      className="border-none"
                    />
                  </StatusTable>
                </div>
              )} */}

              {meterReadingDetailsData.onePointFiveX &&
                (meterReadingDetailsData.onePointFiveX?.evaluated === true ||
                  meterReadingDetailsData.onePointFiveX?.required === true ||
                  meterReadingDetailsData.onePointFiveX?.zroRequired === true) && (
                  <div style={{ marginBottom: "16px" }}>
                    <Header>{t("WS_ONE_POINT_FIVE_X")}</Header>
                    <StatusTable>
                      <Row
                        label={t("WS_EVALUATED")}
                        text={meterReadingDetailsData.onePointFiveX?.evaluated ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                        className="border-none"
                      />
                      <Row label={t("WS_MULTIPLIER")} text={meterReadingDetailsData.onePointFiveX?.multiplier ?? t("NA")} className="border-none" />
                      <Row
                        label={t("WS_PREVIOUS_CONSUMPTION")}
                        text={meterReadingDetailsData.onePointFiveX?.previousConsumption ?? t("NA")}
                        className="border-none"
                      />
                      <Row
                        label={t("WS_THRESHOLD_CONSUMPTION")}
                        text={meterReadingDetailsData.onePointFiveX?.thresholdConsumption ?? t("NA")}
                        className="border-none"
                      />
                      <Row
                        label={t("WS_ACTUAL_CONSUMPTION")}
                        text={meterReadingDetailsData.onePointFiveX?.actualConsumption ?? t("NA")}
                        className="border-none"
                      />
                      <Row
                        label={t("WS_MONTHLY_CONSUMPTION")}
                        text={meterReadingDetailsData.onePointFiveX?.monthlyConsumption ?? t("NA")}
                        className="border-none"
                      />
                      <Row
                        label={t("WS_BILLING_DAYS")}
                        text={meterReadingDetailsData.onePointFiveX?.billingDays ?? t("NA")}
                        className="border-none"
                      />
                      <Row
                        label={t("WS_EXCEEDED")}
                        text={meterReadingDetailsData.onePointFiveX?.exceeded ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                        className="border-none"
                      />
                      <Row
                        label={t("WS_MINIMUM_ZRO_CONSUMPTION")}
                        text={meterReadingDetailsData.onePointFiveX?.minimumZroConsumption ?? t("NA")}
                        className="border-none"
                      />
                      <Row
                        label={t("WS_ZRO_REQUIRED")}
                        text={meterReadingDetailsData.onePointFiveX?.zroRequired ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                        className="border-none"
                      />
                      <Row label={t("WS_REASON")} text={meterReadingDetailsData.onePointFiveX?.reason || t("NA")} className="border-none" />
                    </StatusTable>
                  </div>
                )}

              {meterReadingDetailsData.charges && (
                <React.Fragment>
                  {/* Water Charges */}
                  <div style={{ marginBottom: "16px" }}>
                    <Header>{t("WS_WATER_CHARGES")}</Header>
                    <StatusTable>
                      {meterReadingDetailsData.charges.water ? (
                        <React.Fragment>
                          <Row
                            label={t("WS_WATER_CONSUMPTION")}
                            text={
                              meterReadingDetailsData.charges.water?.consumption != null
                                ? `${meterReadingDetailsData.charges.water.consumption} ${meterReadingDetailsData.charges.water?.unit || ""}`
                                : t("NA")
                            }
                            className="border-none"
                          />
                          <Row
                            label={t("WS_WATER_CATEGORY")}
                            text={meterReadingDetailsData.charges.water?.category || meterReadingDetailsData.charges.water?.tariffId || t("NA")}
                            className="border-none"
                          />
                          <Row
                            label={t("WS_VOLUMETRIC_CHARGE")}
                            text={meterReadingDetailsData.charges.water?.volumetricCharge ?? t("NA")}
                            className="border-none"
                          />
                          <Row
                            label={t("WS_SERVICE_CHARGE")}
                            text={meterReadingDetailsData.charges.water?.serviceCharge ?? t("NA")}
                            className="border-none"
                          />
                          <Row
                            label={t("WS_TOTAL_WATER_CHARGE")}
                            text={meterReadingDetailsData.charges.water?.totalWaterCharge ?? t("NA")}
                            className="border-none"
                          />
                          {meterReadingDetailsData.charges.water?.slabs?.map((slab, idx) => (
                            <Row
                              key={idx}
                              label={`${t("WS_WATER_SLAB")} ${idx + 1}`}
                              text={slab?.explanation || `${slab.units} KL @ Rs. ${slab.ratePerKl} = Rs. ${slab.charge}`}
                              className="border-none"
                            />
                          ))}
                        </React.Fragment>
                      ) : (
                        <Row label={t("WS_TOTAL_WATER_CHARGE")} text={t("NA")} className="border-none" />
                      )}
                    </StatusTable>
                  </div>

                  {/* Sewerage Charges */}
                  <div style={{ marginBottom: "16px" }}>
                    <Header>{t("WS_SEWERAGE_CHARGES")}</Header>
                    <StatusTable>
                      {meterReadingDetailsData.charges.sewerage ? (
                        <React.Fragment>
                          <Row
                            label={t("WS_REGULAR_SEWERAGE_CHARGE")}
                            text={meterReadingDetailsData.charges.sewerage?.regularCharge ?? t("NA")}
                            className="border-none"
                          />
                          <Row
                            label={t("WS_ADDITIONAL_SEWERAGE_CHARGE")}
                            text={meterReadingDetailsData.charges.sewerage?.additionalCharge ?? t("NA")}
                            className="border-none"
                          />
                          <Row
                            label={t("WS_TOTAL_SEWERAGE_CHARGE")}
                            text={meterReadingDetailsData.charges.sewerage?.totalCharge ?? t("NA")}
                            className="border-none"
                          />
                          {/* <Row
                            label={t("WS_REGULAR_RULE_CODE")}
                            text={meterReadingDetailsData.charges.sewerage?.regularRuleCode || t("NA")}
                            className="border-none"
                          /> */}
                          {meterReadingDetailsData.charges.sewerage?.additionalRuleCode && (
                            <Row
                              label={t("WS_ADDITIONAL_RULE_CODE")}
                              text={meterReadingDetailsData.charges.sewerage.additionalRuleCode}
                              className="border-none"
                            />
                          )}
                          <Row
                            label={t("WS_SEWERAGE_EXPLANATION")}
                            text={meterReadingDetailsData.charges.sewerage?.explanation || t("NA")}
                            className="border-none"
                          />
                        </React.Fragment>
                      ) : (
                        <Row label={t("WS_TOTAL_SEWERAGE_CHARGE")} text={t("NA")} className="border-none" />
                      )}
                    </StatusTable>
                  </div>

                  {/* Rebates */}
                  {meterReadingDetailsData.charges.rebates && (
                    <div style={{ marginBottom: "16px" }}>
                      <Header>{t("WS_REBATES")}</Header>
                      <StatusTable>
                        <Row
                          label={t("WS_TOTAL_REBATE")}
                          text={meterReadingDetailsData.charges.rebates?.totalRebate ?? t("NA")}
                          className="border-none"
                        />
                        <Row
                          label={t("WS_REBATE_EXPLANATION")}
                          text={meterReadingDetailsData.charges.rebates?.explanation || t("NA")}
                          className="border-none"
                        />
                      </StatusTable>
                    </div>
                  )}

                  {/* Summary */}
                  <div style={{ marginBottom: "16px" }}>
                    <Header>{t("WS_CHARGES_SUMMARY")}</Header>
                    <StatusTable>
                      <Row label={t("WS_GROSS_AMOUNT")} text={meterReadingDetailsData.charges?.grossAmount ?? t("NA")} className="border-none" />
                      {meterReadingDetailsData.charges.water?.totalWaterCharge != null && (
                        <Row
                          label={t("WS_TOTAL_WATER_CHARGE")}
                          text={meterReadingDetailsData.charges.water.totalWaterCharge}
                          className="border-none"
                        />
                      )}
                      {meterReadingDetailsData.charges.sewerage?.totalCharge != null && (
                        <Row
                          label={t("WS_TOTAL_SEWERAGE_CHARGE")}
                          text={meterReadingDetailsData.charges.sewerage.totalCharge}
                          className="border-none"
                        />
                      )}
                      {meterReadingDetailsData.charges.rebates?.totalRebate != null && (
                        <Row label={t("WS_TOTAL_REBATE")} text={meterReadingDetailsData.charges.rebates.totalRebate} className="border-none" />
                      )}
                      <Row label={t("WS_NET_AMOUNT")} text={meterReadingDetailsData.charges?.netAmount ?? t("NA")} className="border-none" />
                    </StatusTable>
                  </div>
                </React.Fragment>
              )}

              {meterReadingDetailsData.adjustments && (
                <div style={{ marginBottom: "16px" }}>
                  <Header>{t("WS_ADJUSTMENTS")}</Header>
                  <StatusTable>
                    <Row
                      label={t("WS_PAID_CORRECTION_APPLIED")}
                      text={meterReadingDetailsData.adjustments?.paidCorrectionApplied ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_RESIDUAL_PAID_CREDIT_CREATED")}
                      text={meterReadingDetailsData.adjustments?.residualPaidCreditCreated ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_CARRIED_FORWARD_CREDIT_APPLIED")}
                      text={meterReadingDetailsData.adjustments?.carriedForwardCreditApplied ?? t("NA")}
                      className="border-none"
                    />
                  </StatusTable>
                </div>
              )}

              {meterReadingDetailsData.correction && meterReadingDetailsData.correction?.required === true && (
                <div style={{ marginBottom: "16px" }}>
                  <Header>{t("WS_CORRECTION")}</Header>
                  <StatusTable>
                    <Row
                      label={t("WS_REQUIRED")}
                      text={meterReadingDetailsData.correction?.required ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                      className="border-none"
                    />
                    <Row label={t("WS_STATUS")} text={meterReadingDetailsData.correction?.status || t("NA")} className="border-none" />
                    <Row label={t("WS_REASON_CODE")} text={meterReadingDetailsData.correction?.reasonCode || t("NA")} className="border-none" />
                    <Row label={t("WS_REASON")} text={meterReadingDetailsData.correction?.reason || t("NA")} className="border-none" />
                    <Row
                      label={t("WS_PREVIOUS_OK_READING")}
                      text={meterReadingDetailsData.correction?.previousOkReading ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_CURRENT_READING")}
                      text={meterReadingDetailsData.correction?.currentReading ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_CORRECTED_CONSUMPTION")}
                      text={meterReadingDetailsData.correction?.correctedConsumption ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_PREVIOUSLY_CALCULATED_AMOUNT")}
                      text={meterReadingDetailsData.correction?.previouslyCalculatedAmount ?? t("NA")}
                      className="border-none"
                    />
                  </StatusTable>
                </div>
              )}

              {/* {meterReadingDetailsData.reconciliation && (
                <div style={{ marginBottom: "16px" }}>
                  <Header>{t("WS_RECONCILIATION")}</Header>
                  <StatusTable>
                    <Row
                      label={t("WS_CALCULATED_AMOUNT")}
                      text={meterReadingDetailsData.reconciliation?.calculatedAmount ?? t("NA")}
                      className="border-none"
                    />
                    <Row
                      label={t("WS_BILLED_AMOUNT")}
                      text={meterReadingDetailsData.reconciliation?.billedAmount ?? t("NA")}
                      className="border-none"
                    />
                    <Row label={t("WS_DIFFERENCE")} text={meterReadingDetailsData.reconciliation?.difference ?? t("NA")} className="border-none" />
                    <Row label={t("WS_STATUS")} text={meterReadingDetailsData.reconciliation?.status || t("NA")} className="border-none" />
                  </StatusTable>
                </div>
              )} */}

              {/* {meterReadingDetailsData.demand && (
                <div style={{ marginBottom: "16px" }}>
                  <Header>{t("WS_DEMAND")}</Header>
                  <StatusTable>
                    <Row
                      label={t("WS_CREATED")}
                      text={meterReadingDetailsData.demand?.created ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                      className="border-none"
                    />
                    <Row label={t("WS_STATUS")} text={meterReadingDetailsData.demand?.status || t("NA")} className="border-none" />
                    <Row label={t("WS_AMOUNT")} text={meterReadingDetailsData.demand?.amount ?? t("NA")} className="border-none" />
                  </StatusTable>
                </div>
              )} */}

              {meterReadingDetailsData.bill && (
                <div style={{ marginBottom: "16px" }}>
                  <Header>{t("WS_BILL_DETAILS")}</Header>
                  <StatusTable>
                    <Row
                      label={t("WS_BILL_GENERATED")}
                      text={meterReadingDetailsData.bill?.generated ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                      className="border-none"
                    />
                    <Row label={t("WS_BILL_NUMBER")} text={meterReadingDetailsData.bill?.number || t("NA")} className="border-none" />
                    <Row label={t("WS_BILL_STATUS")} text={meterReadingDetailsData.bill?.status || t("NA")} className="border-none" />
                    <Row label={t("WS_BILL_AMOUNT")} text={meterReadingDetailsData.bill?.amount ?? t("NA")} className="border-none" />
                    <Row label={t("WS_CALCULATED_AMOUNT")} text={meterReadingDetailsData.bill?.calculatedAmount ?? t("NA")} className="border-none" />
                    {/* <Row label={t("WS_DIFFERENCE")} text={meterReadingDetailsData.bill?.difference ?? t("NA")} className="border-none" />
                    <Row
                      label={t("WS_RECONCILIATION_STATUS")}
                      text={meterReadingDetailsData.bill?.reconciliationStatus || t("NA")}
                      className="border-none"
                    /> */}
                  </StatusTable>
                </div>
              )}
              {selectedMeterReadingRow &&
                (selectedMeterReadingRow?.billRound ||
                  selectedMeterReadingRow?.consumerStatus ||
                  selectedMeterReadingRow?.reqNo ||
                  selectedMeterReadingRow?.editReason ||
                  selectedMeterReadingRow?.fileDetails?.fileStoreId) && (
                  <div style={{ marginBottom: "16px" }}>
                    <Header>{t("Meter Reading")}</Header>
                    <StatusTable>
                      <Row label={t("Bill Round")} text={selectedMeterReadingRow?.billRound || t("NA")} className="border-none" />
                      <Row label={t("Consumer Status")} text={selectedMeterReadingRow?.consumerStatus || t("NA")} className="border-none" />
                      <Row label={t("Req No")} text={selectedMeterReadingRow?.reqNo || t("NA")} className="border-none" />
                      <Row label={t("Edit Reason")} text={selectedMeterReadingRow?.editReason || t("NA")} className="border-none" />
                      {selectedMeterReadingRow?.fileDetails?.fileStoreId && (
                        <Row
                          label={t("Uploaded Document")}
                          text={
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const uploadTenant = tenantId?.split(".")[0] || Digit.ULBService.getStateId() || "dl";
                                  const res = await Digit.UploadServices.Filefetch(
                                    [selectedMeterReadingRow.fileDetails.fileStoreId],
                                    uploadTenant,
                                  );
                                  const rawUrl =
                                    res?.data?.fileStoreIds?.[0]?.url ||
                                    res?.data?.[selectedMeterReadingRow.fileDetails.fileStoreId] ||
                                    Object.values(res?.data || {})[0];
                                  const fileUrl = typeof rawUrl === "string" ? rawUrl.split(",")[0] : "";
                                  if (fileUrl) window.open(fileUrl, "_blank");
                                } catch (e) {
                                  console.error("Failed to fetch document", e);
                                }
                              }}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                background: "none",
                                border: "none",
                                padding: 0,
                                color: "#0b4b6f",
                                textDecoration: "underline",
                                cursor: "pointer",
                                fontWeight: 600,
                              }}
                              title={t("CS_COMMON_VIEW") || "View"}
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="#0b4b6f"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                style={{ flexShrink: 0 }}
                              >
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                              <span>{selectedMeterReadingRow.fileDetails.name || t("View Document")}</span>
                            </button>
                          }
                          className="border-none"
                        />
                      )}
                    </StatusTable>
                  </div>
                )}

              {/* Highlighted Net Amount at the very last */}
              <div
                style={{
                  marginTop: "24px",
                  marginBottom: "8px",
                  padding: "16px 20px",
                  backgroundColor: "#FEF7F2",
                  border: "2px solid #F47738",
                  borderRadius: "6px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  boxShadow: "0 2px 6px rgba(244, 119, 56, 0.15)",
                }}
              >
                <div>
                  <div style={{ fontSize: "18px", fontWeight: "700", color: "#0B0C0C" }}>{t("WS_NET_AMOUNT")}</div>
                  {meterReadingDetailsData.charges?.grossAmount != null && (
                    <div style={{ fontSize: "13px", color: "#505A5F", marginTop: "4px" }}>
                      {t("WS_GROSS_AMOUNT")}: ₹ {meterReadingDetailsData.charges.grossAmount}
                    </div>
                  )}
                </div>
                <div style={{ fontSize: "24px", fontWeight: "700", color: "#F47738" }}>
                  ₹{" "}
                  {meterReadingDetailsData.charges?.netAmount ??
                    meterReadingDetailsData.bill?.amount ??
                    meterReadingDetailsData.reconciliation?.billedAmount ??
                    t("NA")}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ padding: "16px" }}>{t("CS_NO_DATA")}</div>
          )}
        </Modal>
      )}

      {showToast && (
        <Toast style={{ zIndex: "10000" }} error={showToast?.key === "error" ? true : false} label={t(showToast?.message)} onClose={closeToast} />
      )}
    </React.Fragment>
  );
};
export default ConsumptionDetails;
