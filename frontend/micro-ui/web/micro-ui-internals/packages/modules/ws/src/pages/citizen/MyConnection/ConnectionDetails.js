import {
  Card,
  CardSubHeader,
  Header,
  LinkButton,
  Loader,
  Row,
  StatusTable,
  CardSectionHeader,
  MultiLink,
  CardText,
  SubmitBar,
  ActionBar,
  Menu,
  Modal,
  Toast,
} from "@djb25/digit-ui-react-components";
import { useNavigate } from "react-router-dom";
import _ from "lodash";
import React, { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
//import PropertyDocument from "../../pageComponents/PropertyDocument";
import WSWFApplicationTimeline from "../../../pageComponents/WSWFApplicationTimeline";
import WSDocument from "../../../pageComponents/WSDocument";
import getPDFData from "../../../utils/getWSAcknowledgementData";
import { getAddress, stringReplaceAll, checkForNA } from "../../../utils";
import getConnectionDetailsPDF from "../../../utils/getConnectionDetails";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";

const getName = (option) => option?.i18nKey || option?.name || option?.code || (typeof option === "object" ? "" : option);

const ConnectionDetails = () => {
  const { t } = useTranslation();
  const menuRef = useRef();
  const user = Digit.UserService.getUser();
  const navigate = useNavigate();
  const tenantId = Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code || user?.info?.permanentCity || Digit.ULBService.getCurrentTenantId();
  const [showOptions, setShowOptions] = useState(false);
  const applicationNobyData = window.location.href.includes("SW_")
    ? window.location.href.substring(window.location.href.indexOf("SW_"))
    : window.location.href.substring(window.location.href.indexOf("WS_"));
  // window.location.href.substring(window.location.href.indexOf("WS_"));
  let { state = {} } = useLocation();
  const [showModal, setshowModal] = useState(false);
  const [showActionToast, setshowActionToast] = useState(null);
  const [activeAmendment, setActiveAmendment] = useState(null);
  const mobileView = Digit.Utils.browser.isMobile();
  let filter1 = { tenantId: tenantId, applicationNumber: applicationNobyData };
  var isSewerageConnections = false;
  var { isLoading, isError, error, data } = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: filter1, BusinessService: applicationNobyData?.includes("SW") ? "SW" : "WS" },
    { filters: filter1, privacy: Digit.Utils.getPrivacyObject() },
    true,
  );
  let filter2 = {
    tenantId: tenantId,
    connectionNumber: applicationNobyData?.includes("SW") ? data?.SewerageConnections?.[0]?.connectionNo : data?.WaterConnection?.[0]?.connectionNo,
  };
  var { isLoading: isconnectionLoading, data: connectionData } = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: filter2, BusinessService: applicationNobyData?.includes("SW") ? "SW" : "WS" },
    { filters: filter2, privacy: Digit.Utils.getPrivacyObject(), enabled: filter2?.connectionNumber ? true : false },
    true,
  );
  state =
    state && Object.keys(state).length > 0
      ? state
      : applicationNobyData?.includes("WS")
        ? connectionData?.WaterConnection?.find((c) => c.applicationStatus === "CONNECTION_ACTIVATED") || connectionData?.WaterConnection?.[0]
        : connectionData?.SewerageConnections?.find((c) => c.applicationStatus === "CONNECTION_ACTIVATED") ||
          connectionData?.SewerageConnections?.[0];
  //this code hampering all Sewerage functionality thatswhy removed
  // if(data && data["SewerageConnections"]){
  //   isSewerageConnections = true;
  //   var str = JSON.stringify(data);
  //   str = str.replace(/SewerageConnections/g, 'WaterConnection');
  //   data = JSON.parse(str);
  // }

  const closeModal = () => {
    setShowOptions(false);
  };
  Digit.Hooks.useClickOutside(menuRef, closeModal, showOptions);

  const propertyId = data?.WaterConnection?.[0]?.propertyId || data?.SewerageConnections?.[0]?.propertyId;
  const propertyTenantId = data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId || tenantId;
  const {
    isLoading: isPTLoading,
    isError: isPTError,
    error: PTerror,
    data: PTData,
  } = Digit.Hooks.pt.usePropertySearch(
    { filters: { propertyIds: propertyId }, tenantId: propertyTenantId },
    { filters: { propertyIds: propertyId }, tenantId: propertyTenantId, enabled: !!propertyId, privacy: Digit.Utils.getPrivacyObject() },
  );

  /* What the connection does not keep itself comes from its property */
  const property = PTData?.Properties?.[0];
  const details = { ...property?.additionalDetails, ...state?.additionalDetails };

  const checkifPrivacyenabled =
    Digit.Hooks.ws.useToCheckPrivacyEnablement({
      privacy: {
        uuid: applicationNobyData?.includes("WS")
          ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
          : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
        fieldName: "connectionHoldersMobileNumber",
        model: "WnSConnectionOwner",
      },
    }) || false;
  const closeBillToast = () => {
    setshowActionToast(null);
  };

  let noOfConnections = applicationNobyData?.includes("WS") ? connectionData?.WaterConnection : connectionData?.SewerageConnections;
  let isDisconnectionDone = false;
  if (noOfConnections?.length > 0) {
    const datalength = noOfConnections?.filter(
      (data) => data?.applicationStatus == "DISCONNECTION_EXECUTED" && data?.applicationType.includes("DISCONNECT"),
    );
    if (datalength?.length) isDisconnectionDone = true;
  }
  const { data: generatePdfKey } = Digit.Hooks.useCommonMDMS(tenantId, "common-masters", "ReceiptKey", {
    select: (data) => data["common-masters"]?.uiCommonPay?.filter(({ code }) => "WS"?.includes(code))[0]?.receiptKey || "consolidatedreceipt",
  });

  async function getConnectionDetail({ tenantId }, order, mode = "download") {
    let requestData = { ...state };
    let response = await Digit.PaymentService.generatePdf(tenantId, { WaterConnection: [requestData] }, "ws-consolidatedacknowlegment");
    const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: response.filestoreIds[0] });
    window.open(fileStore[response?.filestoreIds[0]], "_blank");
  }

  const handleDownloadPdf = async () => {
    const tenantInfo = data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId;
    let res = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
    const PDFdata = getConnectionDetailsPDF({ ...res }, { ...PTData?.Properties?.[0] }, tenantInfo, t);
    PDFdata.then((ress) => Digit.Utils.pdf.generatev1(ress));
    setShowOptions(false);
  };

  const printApplicationReceipts = async () => {
    const tenantId = Digit.ULBService.getCurrentTenantId();
    const state = Digit.ULBService.getStateId();

    const payments = await Digit.PaymentService.getReciept(tenantId, "WS", { consumerCodes: data?.WaterConnection?.[0]?.connectionNo });
    let response = { filestoreIds: [payments.Payments[0]?.fileStoreId] };

    if (!payments.Payments[0]?.fileStoreId) {
      response = await Digit.PaymentService.generatePdf(state, { Payments: payments.Payments }, generatePdfKey);
    }
    const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: response.filestoreIds[0] });
    window.open(fileStore[response.filestoreIds[0]], "_blank");
  };

  let downloadOptions = [];
  downloadOptions.push({
    order: 1,
    label: t("WS_CONNECTION_DETAILS"),
    onClick: () => handleDownloadPdf(),
  });

  const applicationDownloadObject = {
    order: 2,
    label: t("WS_APPLICATION"),
    onClick: () => handleDownloadPdf(),
  };

  const receiptApplicationFeeDownloadObject = {
    order: 3,
    label: t("WS_RECEIPT_APPLICATION_FEE"),
    onClick: printApplicationReceipts,
  };

  const appStatus = isSewerageConnections ? data?.WaterConnection?.[0]?.applicationStatus : "";

  // switch (appStatus) {
  //   case "PENDING_FOR_DOCUMENT_VERIFICATION":
  //   case "PENDING_FOR_CITIZEN_ACTION":
  //   case "PENDING_FOR_FIELD_INSPECTION":
  //     downloadOptions = downloadOptions.concat(applicationDownloadObject);
  //     // downloadOptions = [applicationDownloadObject];
  //     break;
  //   case "PENDING_APPROVAL_FOR_CONNECTION":
  //   case "PENDING_FOR_PAYMENT":
  //     downloadOptions = downloadOptions.concat(applicationDownloadObject);
  //     break;
  //   case "PENDING_FOR_CONNECTION_ACTIVATION":
  //   case "CONNECTION_ACTIVATED":
  //     downloadOptions = downloadOptions.concat(applicationDownloadObject, receiptApplicationFeeDownloadObject);
  //     break;
  //   case "REJECTED":
  //     downloadOptions = downloadOptions.concat(applicationDownloadObject);
  //     break;
  //   default:
  //     isSewerageConnections ? downloadOptions = downloadOptions.concat(applicationDownloadObject) : null;
  //     break;
  // }

  downloadOptions.sort(function (a, b) {
    return a.order - b.order;
  });

  const isSW =
    (state?.applicationNo?.includes("SW") || applicationNobyData?.includes("SW") || state?.connectionNo?.includes("SW")) &&
    !state?.applicationNo?.includes("WS") &&
    !state?.connectionNo?.includes("WS");
  const isWS =
    state?.applicationType?.includes("WATER") ||
    state?.applicationNo?.includes("WS") ||
    applicationNobyData?.includes("WS") ||
    state?.connectionNo?.includes("WS") ||
    state?.water === true;
  const serviceType = isWS || !isSW ? "WATER" : "SEWERAGE";
  const fetchBillParams = { consumerCode: state?.connectionNo };
  const paymentDetails = Digit.Hooks.useFetchBillsForBuissnessService(
    { businessService: isSW ? "SW" : "WS", ...fetchBillParams, tenantId: tenantId },
    {
      enabled: Boolean(state?.connectionNo),
      retry: false,
    },
  );

  const getDisconnectionButton = () => {
    if (!data?.checkWorkFlow) {
      setshowActionToast({
        key: "error",
        label: "CONNECTION_INPROGRESS_LABEL",
      });
      setTimeout(() => {
        closeBillToast();
      }, 5000);
    } else {
      if (paymentDetails?.data?.Bill?.length === 0) {
        let pathname = `/digit-ui/citizen/ws/disconnect-application`;
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...state, serviceType: isSW ? "SEWERAGE" : "WATER" });
        navigate(`${pathname}`);
      } else if (paymentDetails?.data?.Bill?.[0]?.totalAmount < 0) {
        let pathname = `/digit-ui/citizen/ws/disconnect-application`;
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...state, serviceType: isSW ? "SEWERAGE" : "WATER" });
        navigate(`${pathname}`);
      } else if (paymentDetails?.data?.Bill?.[0]?.totalAmount !== 0) {
        setshowModal(true);
      } else if (paymentDetails?.data?.Bill?.[0]?.totalAmount === 0) {
        /* The last bill is paid: nothing stands against closing the connection */
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...state, serviceType: isSW ? "SEWERAGE" : "WATER" });
        navigate(`/digit-ui/citizen/ws/disconnect-application`);
      }
    }
  };
  const getRestorationButton = () => {
    if (!data?.checkWorkFlow) {
      setshowActionToast({
        key: "error",
        label: "CONNECTION_INPROGRESS_LABEL",
      });
      setTimeout(() => {
        closeBillToast();
      }, 5000);
    } else {
      if (paymentDetails?.data?.Bill?.length === 0) {
        let pathname = `/digit-ui/citizen/ws/restore-application/k-number`;
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...state, serviceType: isSW ? "SEWERAGE" : "WATER" });
        navigate(`${pathname}`);
      } else if (paymentDetails?.data?.Bill?.[0]?.totalAmount < 0) {
        let pathname = `/digit-ui/citizen/ws/restore-application/k-number`;
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...state, serviceType: isSW ? "SEWERAGE" : "WATER" });
        navigate(`${pathname}`);
      } else if (paymentDetails?.data?.Bill?.[0]?.totalAmount !== 0) {
        setshowModal(true);
      } else if (paymentDetails?.data?.Bill?.[0]?.totalAmount == 0) {
        let pathname = `/digit-ui/citizen/ws/restore-application/k-number`;
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...state, serviceType: isSW ? "SEWERAGE" : "WATER" });
        navigate(`${pathname}`);
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    const checkActiveAmendment = async () => {
      const connNo = state?.connectionNo;
      if (!connNo) return;
      const finalTenantId = tenantId || state?.tenantId || "dl.djb";
      const finalServiceType = serviceType || (connNo?.includes("SW") ? "SEWERAGE" : "WATER");
      const businessService = finalServiceType === "WATER" ? "WS" : "SW";
      try {
        const res = await Digit.PaymentService.searchAmendment(finalTenantId, { consumerCode: connNo, businessService });
        const inWorkflow = res?.Amendments?.find((item) => item?.status === "INWORKFLOW");
        if (isMounted && inWorkflow) {
          setActiveAmendment(inWorkflow);
        }
      } catch (e) {
        console.warn("Could not check active amendment in connection details", e);
      }
    };
    checkActiveAmendment();
    return () => {
      isMounted = false;
    };
  }, [state?.connectionNo, applicationNobyData, serviceType, tenantId]);

  const getBillAmendmentButton = async () => {
    const connNo = state?.connectionNo || applicationNobyData;
    const finalTenantId = tenantId || state?.tenantId || "dl.djb";
    const finalServiceType = serviceType || (connNo?.includes("SW") ? "SEWERAGE" : "WATER");
    const businessService = finalServiceType === "WATER" ? "WS" : "SW";

    try {
      const res = await Digit.PaymentService.searchAmendment(finalTenantId, { consumerCode: connNo, businessService });
      const inWorkflow = res?.Amendments?.find((item) => item?.status === "INWORKFLOW");
      if (inWorkflow) {
        navigate(`/digit-ui/citizen/ws/bill-amendment/application-details?applicationNumber=${inWorkflow.amendmentId}`);
        return;
      }
    } catch (e) {
      console.error("Error searching amendment", e);
    }

    navigate(`/digit-ui/citizen/ws/bill-amendment?connectionNumber=${connNo}&tenantId=${finalTenantId}&service=${finalServiceType}`, {
      state: JSON.stringify({ data: { ...state, applicationData: state } }),
    });
  };

  function onActionSelect() {
    getDisconnectionButton();
  }
  function onActionSelectRestoration() {
    getRestorationButton();
  }
  const Close = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF">
      <path d="M0 0h24v24H0V0z" fill="none" />
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
    </svg>
  );

  const Heading = (props) => {
    return (
      <h1 style={{ marginLeft: "22px" }} className="heading-m BPAheading-m">
        {props.label}
      </h1>
    );
  };

  const CloseBtn = (props) => {
    return (
      <div className="icon-bg-secondary" onClick={props.onClick}>
        <Close />
      </div>
    );
  };

  if (isLoading || isPTLoading) {
    return <Loader type="details" />;
  }
  sessionStorage.setItem("ApplicationNoState", state?.applicationNo);

  return (
    <React.Fragment>
      {checkifPrivacyenabled && <WSInfoLabel t={t} />}
      <div className="hide-seperator">
        <Card>
          {downloadOptions && downloadOptions.length > 0 && (
            <div style={{ position: "absolute", right: "24px", zIndex: 11 }}>
              <div ref={menuRef}>
                <MultiLink
                  label={t("CS_COMMON_DOWNLOAD")}
                  className="multilinkWrapper employee-mulitlink-main-divNew"
                  onHeadClick={() => setShowOptions(!showOptions)}
                  displayOptions={showOptions}
                  options={downloadOptions}
                  downloadBtnClassName={"employee-download-btn-className"}
                  optionsClassName={"employee-options-btn-className"}
                />
              </div>
            </div>
          )}
          {activeAmendment && (
            <div style={{ padding: "14px 16px", backgroundColor: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: "8px", marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <div>
                  <div style={{ fontWeight: "700", color: "#0b2e5b", fontSize: "16px" }}>{t("WS_ACTIVE_BILL_AMENDMENT_LABEL")}</div>
                  <div style={{ color: "#0b2e5b", fontSize: "14px", marginTop: "4px" }}>
                    {t("WS_APPLICATION_NO_LABEL")} <strong>{activeAmendment.amendmentId}</strong> | {t("WS_STATUS_LABEL")}{" "}
                    <span style={{ fontWeight: "600", color: "#B45309" }}>{t(`CS_${activeAmendment.status}`, activeAmendment.status)}</span>
                  </div>
                </div>
                <Link to={`/digit-ui/citizen/ws/bill-amendment/application-details?applicationNumber=${activeAmendment.amendmentId}`}>
                  <button className="selector-button-border" style={{ height: "36px", padding: "0 16px", margin: 0, cursor: "pointer" }}>
                    {t("WS_TRACK_OR_RESUBMIT_LABEL")}
                  </button>
                </Link>
              </div>
            </div>
          )}
          <StatusTable>
            <Row className="border-none" label={t("WS_MYCONNECTIONS_CONSUMER_NO")} text={state?.connectionNo} />
            <Row
              className="border-none"
              label={t("WS_SERVICE_NAME_LABEL")}
              text={t(`WS_APPLICATION_TYPE_${state?.applicationType}`)}
              textStyle={{ wordBreak: "break-word" }}
            />
            <Row className="border-none" label={t("WS_STATUS")} text={state?.status || t("CS_NA")} textStyle={{ whiteSpace: "pre" }} />
          </StatusTable>
          <CardSubHeader>{t("WS_COMMON_CONNECTION_DETAIL")}</CardSubHeader>
          <StatusTable>
            {state?.applicationType?.includes("WATER") && (
              <div>
                <Row
                  className="border-none"
                  label={t("WS_COMMON_TABLE_COL_CONNECTIONTYPE_LABEL")}
                  text={state?.connectionType || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row className="border-none" label={t("WS_SERV_DETAIL_NO_OF_TAPS")} text={state?.noOfTaps} textStyle={{ whiteSpace: "pre" }} />
                <Row
                  className="border-none"
                  label={t("WS_PIPE_SIZE_IN_INCHES_LABEL")}
                  text={state?.pipeSize || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
              </div>
            )}
            {state?.applicationType?.includes("SEWERAGE") && (
              <div>
                <Row
                  className="border-none"
                  label={t("WS_CONN_DETAIL_WATER_CLOSETS")}
                  text={state?.proposedWaterClosets}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_SERV_DETAIL_NO_OF_TOILETS")}
                  text={state?.proposedToilets || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_SERV_DETAIL_CONN_EXECUTION_DATE")}
                  text={state?.connectionExecutionDate ? Digit.DateUtils.ConvertEpochToDate(state?.connectionExecutionDate) : t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
              </div>
            )}
            {state?.applicationType?.includes("WATER") && (
              <div>
                <Row
                  className="border-none"
                  label={t("WS_SERV_DETAIL_WATER_SOURCE")}
                  text={
                    t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(state?.waterSource?.split(".")?.[0], ".", "_")}`) ||
                    t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(state?.waterSource, ".", "_")}`) ||
                    t("CS_NA")
                  }
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_SERV_DETAIL_WATER_SUB_SOURCE")}
                  text={t(state?.waterSource?.split(".")?.[1]) || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_SERV_DETAIL_CONN_EXECUTION_DATE")}
                  text={Digit.DateUtils.ConvertEpochToDate(state?.connectionExecutionDate) || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row className="border-none" label={t("WS_SERV_DETAIL_METER_ID")} text={state?.meterId} textStyle={{ whiteSpace: "pre" }} />
                <Row
                  className="border-none"
                  label={t("WS_ADDN_DETAIL_METER_INSTALL_DATE")}
                  text={Digit.DateUtils.ConvertEpochToDate(state?.meterInstallationDate) || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_ADDN_DETAILS_INITIAL_METER_READING")}
                  text={state?.additionalDetails?.initialMeterReading || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
              </div>
            )}
            {state?.applicationType?.includes("WATER") && (
              <div>
                <Row
                  className="border-none"
                  label={t("WS_WATER_DEMAND_TYPE")}
                  text={state?.additionalDetails?.waterDemandType?.i18nKey ? t(state?.additionalDetails?.waterDemandType?.i18nKey) : t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_CATEGORY_TYPE")}
                  text={t(state?.additionalDetails?.categoryType || "CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_ZRO_NAME")}
                  text={state?.additionalDetails?.zro || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_CONNECTION_USAGE_TYPE")}
                  text={state?.additionalDetails?.WaterConnectionUsageType?.name || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_TEMPORARY_CONNECTION")}
                  text={state?.additionalDetails?.temporaryConnection || t("CS_NA")}
                  textStyle={{ whiteSpace: "pre" }}
                />
              </div>
            )}

            {state?.connectionType === "Metered" && (
              <Link to={`/digit-ui/citizen/ws/consumption/details?applicationNo=${state?.connectionNo}`}>
                <LinkButton
                  style={{ textAlign: "left", marginBottom: "10px", marginTop: "5px" }}
                  label={t("WS_CONNECTION_DETAILS_VIEW_CONSUMPTION_LABEL")}
                />
              </Link>
            )}
          </StatusTable>
          <CardSubHeader>{t("WS_COMMON_PROPERTY_DETAILS")}</CardSubHeader>
          <StatusTable>
            {/* <Row className="border-none" label={t("WS_PROPERTY_ID_LABEL")} text={state?.propertyId} /> */}
            <Row
              className="border-none"
              label={t("WS_OWN_DETAIL_OWN_NAME_LABEL")}
              text={(PTData?.Properties?.[0]?.owners || state?.property?.owners)?.map((owner) => owner.name).join(", ") || t("CS_NA")}
              textStyle={{ whiteSpace: "pre" }}
            />
            <Row
              className="border-none"
              label={t("WS_OWN_DETAIL_PROPADD")}
              text={getAddress(PTData?.Properties?.[0]?.address, t) || t("CS_NA")}
              textStyle={{ wordBreak: "break-word" }}
              privacy={{
                uuid: PTData?.Properties?.[0]?.owners?.[0]?.uuid,
                fieldName: ["doorNo", "street", "landmark"],
                model: "Property",
                hide: !PTData?.Properties?.[0]?.address,
                showValue: true,
                loadData: {
                  serviceName: "/property-services/property/_search",
                  requestBody: {},
                  requestParam: {
                    tenantId: tenantId,
                    mobileNumber: user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber,
                  },
                  jsonPath: "Properties[0].address.street",
                  isArray: false,
                  d: (res) => {
                    let resultString =
                      (_.get(res, "Properties[0].address.doorNo") ? `${_.get(res, "Properties[0].address.doorNo")}, ` : "") +
                      (_.get(res, "Properties[0].address.street") ? `${_.get(res, "Properties[0].address.street")}, ` : "") +
                      (_.get(res, "Properties[0].address.landmark") ? `${_.get(res, "Properties[0].address.landmark")}` : "");
                    return resultString;
                  },
                },
              }}
            />
            <Row className="border-none" label={t("WS_PROPERTY_TYPE")} text={t(getName(details.propertyType) || property?.propertyType || "CS_NA")} />
            <Row className="border-none" label={t("WS_PROPERTY_CATEGORY")} text={t(getName(details.propertyCategory) || property?.usageCategory || "CS_NA")} />
            <Row className="border-none" label={t("WS_PLOT_AREA")} text={details.plotArea || property?.landArea || t("CS_NA")} />
            <Row className="border-none" label={t("WS_BUILT_UP_AREA")} text={details.builtUpArea || property?.superBuiltUpArea || t("CS_NA")} />
            <Row className="border-none" label={t("WS_NO_OF_FLOORS")} text={getName(details.noOfFloors) || property?.noOfFloors || t("CS_NA")} />
            {String(
              state?.additionalDetails?.propertyCategory?.code ||
                state?.additionalDetails?.propertyCategory?.name ||
                state?.additionalDetails?.propertyCategory ||
                "",
            )
              .toUpperCase()
              .includes("RESIDENTIAL") && (
              <Row className="border-none" label={t("WS_NO_OF_DWELLING_UNITS")} text={state?.additionalDetails?.NumberofDwellingUnits || t("CS_NA")} />
            )}
            <Row className="border-none" label={t("WS_LOCALITY")} text={t(Digit.Utils.locale.getRevenueLocalityCode(details.locality || property?.address?.locality || "", state?.tenantId || tenantId), t("CS_NA"))} />
            {(Array.isArray(state?.additionalDetails?.questions || state?.additionalDetails?.questionAnswers)
              ? state?.additionalDetails?.questions || state?.additionalDetails?.questionAnswers
              : []
            ).map((q, idx) => {
              const qText = typeof q === "object" ? q?.question || q?.questionText || q?.title || `Question ${idx + 1}` : `Question ${idx + 1}`;
              const aText =
                typeof q === "object" ? (typeof q?.answer === "object" ? q?.answer?.name || q?.answer?.value || q?.answer?.code : q?.answer) : q;
              const trimmedQ = String(qText || "").trim();
              const displayLabel = trimmedQ.toLowerCase().startsWith("question") ? trimmedQ : `${trimmedQ}`;
              return <Row key={`question_${idx}`} className="border-none" label={displayLabel} text={`${t(checkForNA(aText))}`} />;
            })}

            <Link to={`/digit-ui/citizen/commonpt/view-property?propertyId=${state?.propertyId}&tenantId=${state?.tenantId}`}>
              <LinkButton style={{ textAlign: "left", marginBottom: "10px", marginTop: "5px" }} label={t("WS_VIEW_PROPERTY")} />
            </Link>
          </StatusTable>
          <CardSubHeader>{t("WS_COMMON_CONNECTION_HOLDER_DETAILS_HEADER")}</CardSubHeader>
          {state?.connectionHolders ? (
            <div>
              <StatusTable>
                <Row
                  className="border-none"
                  label={t("WS_OWN_DETAIL_OWN_NAME_LABEL")}
                  text={state?.connectionHolders?.[0]?.name}
                  textStyle={{ whiteSpace: "pre" }}
                />
                <Row
                  className="border-none"
                  label={t("WS_OWN_DETAIL_GENDER_LABEL")}
                  text={
                    applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.gender
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.gender
                  }
                  textStyle={{ whiteSpace: "pre" }}
                  privacy={{
                    uuid: applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                    fieldName: "gender",
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: applicationNobyData },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].gender"
                          : "SewerageConnections[0].connectionHolders[0].gender",
                      isArray: false,
                    },
                  }}
                />
                <Row
                  className="border-none"
                  label={t("WS_OWN_DETAIL_MOBILE_NO_LABEL")}
                  text={
                    applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.mobileNumber
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.mobileNumber
                  }
                  textStyle={{ whiteSpace: "pre" }}
                  privacy={{
                    uuid: applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                    fieldName: "connectionHoldersMobileNumber",
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: applicationNobyData },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].mobileNumber"
                          : "SewerageConnections[0].connectionHolders[0].mobileNumber",
                      isArray: false,
                    },
                  }}
                />
                <Row
                  className="border-none"
                  label={t("WS_OWN_DETAIL_FATHER_OR_HUSBAND_NAME")}
                  text={
                    applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.fatherOrHusbandName
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.fatherOrHusbandName
                  }
                  textStyle={{ whiteSpace: "pre" }}
                  privacy={{
                    uuid: applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                    fieldName: "fatherOrHusbandName",
                    model: "WnSConnectionOwner", //applicationNobyData?.includes("WS") ? "WaterConnectionOwner" : "User"
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: applicationNobyData },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].fatherOrHusbandName"
                          : "SewerageConnections[0].connectionHolders[0].fatherOrHusbandName",
                      isArray: false,
                    },
                  }}
                />
                <Row
                  className="border-none"
                  label={t("WS_OWN_DETAIL_RELATION_LABEL")}
                  text={
                    applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.relationship
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.relationship
                  }
                  textStyle={{ whiteSpace: "pre" }}
                  privacy={{
                    uuid: applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                    fieldName: "relationship",
                    model: "WnSConnection", //applicationNobyData?.includes("WS") ? "WaterConnectionOwner" : "User"
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: applicationNobyData },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].relationship"
                          : "SewerageConnections[0].connectionHolders[0].relationship",
                      isArray: false,
                    },
                  }}
                />
                {/* <Row
                  className="border-none"
                  label={t("WS_OWN_DETAIL_CROSADD")}
                  text={applicationNobyData?.includes("WS") ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.correspondenceAddress : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.correspondenceAddress}
                  //textStyle={{ whiteSpace: "pre" }}
                  privacy={ {
                    uuid: applicationNobyData?.includes("WS") ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                    fieldName: "correspondenceAddress",
                    model: "WnSConnectionOwner",
                    hide: !(state?.connectionHolders),
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber:applicationNobyData },
                      jsonPath: serviceType === "WATER" ? "WaterConnection[0].connectionHolders[0].correspondenceAddress" : "SewerageConnections[0].connectionHolders[0].correspondenceAddress",
                      isArray: false,
                    },
                  }}
                />
                <Row 
                  className="border-none" 
                  label={t("WS_OWN_DETAIL_SPECIAL_APPLICANT_LABEL")} 
                  text={ (applicationNobyData?.includes("WS") ? !(data?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.includes("*")) : !(data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.includes("*"))) ? t(`COMMON_MASTERS_OWNERTYPE_${applicationNobyData?.includes("WS") ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType}`) : applicationNobyData?.includes("WS") ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType} 
                  textStyle={{ whiteSpace: "pre" }} 
                  privacy={ {
                    uuid: applicationNobyData?.includes("WS") ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                    fieldName: "ownerType",
                    model: "WnSConnection",
                    hide: !(state?.connectionHolders?.[0]?.ownerType),
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber:applicationNobyData },
                      jsonPath: serviceType === "WATER" ? "WaterConnection[0].connectionHolders[0].ownerType" : "SewerageConnections[0].connectionHolders[0].ownerType",
                      isArray: false,
                      d: (res) => {
                        let resultString = (res?.WaterConnection?.[0] ? t(`PROPERTYTAX_OWNERTYPE_${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`) : t(`PROPERTYTAX_OWNERTYPE_${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`));
                        return resultString;
                      }
                  },
                  }}
                  /> */}
                <Row
                  className="border-none"
                  label={t("WS_OWN_EMAIL_IDNO_LABEL")}
                  text={
                    applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.emailId
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.emailId
                  }
                  textStyle={{ whiteSpace: "pre" }}
                  privacy={{
                    uuid: applicationNobyData?.includes("WS")
                      ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                      : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                    fieldName: "connectionHoldersEmailId",
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: applicationNobyData },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].emailId"
                          : "SewerageConnections[0].connectionHolders[0].emailId",
                      isArray: false,
                    },
                  }}
                />
              </StatusTable>
            </div>
          ) : (
            <CardText>{t("WS_PROPERTY_OWNER_SAME_AS_CONN_HOLDERS")}</CardText>
          )}

          {/* <CardHeader>{t("WS_COMMON_BANK_DETAILS")}</CardSubHeader>
          <StatusTable>
            <Row className="border-none" label={t("WS_BANK_NAME")} text={state?.additionalDetails?.bankName || t("CS_NA")} />
            <Row className="border-none" label={t("WS_BANK_BRANCH_NAME")} text={state?.additionalDetails?.bankBranchName || t("CS_NA")} />
            <Row
              className="border-none"
              label={t("WS_BANK_ACCOUNT_NUMBER")}
              text={state?.additionalDetails?.accountNumber || state?.additionalDetails?.bankAccountNumber || t("CS_NA")}
            />
            <Row className="border-none" label={t("WS_BANK_IFSC_CODE")} text={state?.additionalDetails?.ifscCode || t("CS_NA")} />
          </StatusTable>

          <CardSubHeader>{t("WS_COMMON_BANK_DETAILS")}</CardSubHeader> */}

          {state?.documents &&
            state?.documents.map((doc, index) => (
              <div key={`doc-${index}`}>
                {
                  <div>
                    <CardSectionHeader>
                      {doc?.documentType?.toUpperCase().includes("SEWER") || doc?.documentType?.toUpperCase().includes("STP")
                        ? t("WS_SEWER_TREATMENT_PLANT_CERTIFICATE") &&
                          t("WS_SEWER_TREATMENT_PLANT_CERTIFICATE") !== "WS_SEWER_TREATMENT_PLANT_CERTIFICATE"
                          ? t("WS_SEWER_TREATMENT_PLANT_CERTIFICATE")
                          : "Sewer Treatment Plant (STP) Certificate"
                        : doc?.documentType?.toUpperCase().includes("RAIN") || doc?.documentType?.toUpperCase().includes("HARVEST")
                          ? t("WS_RAIN_WATER_HARVESTING_CERTIFICATE") &&
                            t("WS_RAIN_WATER_HARVESTING_CERTIFICATE") !== "WS_RAIN_WATER_HARVESTING_CERTIFICATE"
                            ? t("WS_RAIN_WATER_HARVESTING_CERTIFICATE")
                            : "Rain Water Harvesting Certificate"
                          : t(doc?.documentType?.split(".").slice(0, 2).join("_"))}
                    </CardSectionHeader>
                    <StatusTable>
                      {<WSDocument value={state?.documents} Code={doc?.documentType} index={index} />}
                      {state?.documents.length != index + 1 ? (
                        <hr style={{ color: "#cccccc", backgroundColor: "#cccccc", height: "2px", marginTop: "20px", marginBottom: "20px" }} />
                      ) : null}
                    </StatusTable>
                  </div>
                }
              </div>
            ))}
          {state?.status?.toLowerCase() === "inactive" ||
          state?.applicationStatus?.toLowerCase() === "inactive" ||
          state?.applicationStatus === "DISCONNECTION_EXECUTED" ||
          isDisconnectionDone ? (
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "15px", width: "100%" }}>
              <SubmitBar label={t("WS_RECONNECTION_BUTTON")} onSubmit={onActionSelectRestoration} />
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "15px", width: "100%", gap: "12px" }}>
              {/* <SubmitBar label={t("WS_BILL_AMENDMENT_BUTTON")} onSubmit={getBillAmendmentButton} /> */}
              <SubmitBar label={t("WS_DISCONNECTION_BUTTON")} onSubmit={onActionSelect} />
            </div>
          )}

          {showModal ? (
            <Modal
              open={showModal}
              headerBarMain={<Heading label={t("WS_PENDING_DUES_LABEL")} />}
              headerBarEnd={<CloseBtn onClick={() => setshowModal(false)} />}
              center
              formId="modal-action"
              actionSingleLabel={t("COMMON_MAKE_PAYMENT")}
              hideSubmit={true}
              actionSingleSubmit={() => {
                navigate(
                  `/digit-ui/citizen/payment/collect/${isSW ? "SW" : "WS"}/${encodeURIComponent(state?.connectionNo)}/${tenantId}?consumerCode=${
                    state?.connectionNo
                  }&&tenantId=${tenantId}&&workflow=WNS`,
                );
                setshowModal(false);
              }}
              popupStyles={mobileView ? { width: "95%", maxWidth: "720px" } : {}}
              style={
                !mobileView
                  ? { minHeight: "45px", height: "auto", width: "107px", paddingLeft: "0px", paddingRight: "0px" }
                  : { minHeight: "45px", height: "auto", width: "44%" }
              }
              popupModuleMianStyles={mobileView ? { paddingLeft: "5px" } : {}}
            >
              <div className="modal-header-ws">{t("WS_CLEAR_DUES_DISCONNECTION_SUB_HEADER_LABEL")} </div>
              <div className="modal-body-ws">
                <span>
                  {t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL")}: ₹{Number(paymentDetails?.data?.Bill[0]?.totalAmount).toFixed(2)}
                </span>{" "}
              </div>
            </Modal>
          ) : null}
        </Card>
        {showActionToast && (
          <Toast style={{ bottom: "150px" }} error={showActionToast.key} label={t(`${showActionToast.label}`)} onClose={closeBillToast} />
        )}
      </div>
    </React.Fragment>
  );
};

export default ConnectionDetails;
