import React, { useRef, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Routes, Route, useLocation } from "react-router-dom";
import { PrivateRoute, ModuleHeader, PrintBtnCommon, Toast, MultiLink, LinkButton, LayoutWrapper } from "@djb25/digit-ui-react-components";

import WSResponse from "./WSResponse";
import Response from "./Response";
import ResponseBillAmend from "./ResponseBillAmend";
import WSDisconnectionResponse from "./DisconnectionApplication/WSDisconnectionResponse";
import WSRestorationResponse from "./RestorationApplication/WSRestorationResponse";
import { ArrowLeft } from "@djb25/digit-ui-react-components";
import { HomeIcon } from "@djb25/digit-ui-react-components";
import { getFiles, getPDFData, getQueryStringParams } from "../../utils";

import getModifyPDFData from "../../utils/getWsAckDataForModifyPdfs";
import WSCalculation from "../../pageComponents/WSCalculation";
import WSAddMeterReadingDeatils from "../../pageComponents/WSAddMeterReadingDeatils";
import WSZROVerification from "./WSZROVerification";
import WSZROVerificationDetails from "./WSZROVerificationDetails";
import WSFieldInspection from "./WSFieldInspection";
import WSMutationPostVerification from "./WSMutationPostVerification";

const BILLSBreadCrumbs = ({ location, showPrint }) => {
  const { t } = useTranslation();

  const search = useLocation().search;

  const [showWaringToast, setShowWaringToast] = useState(null);

  const [showOptions, setShowOptions] = useState(false);
  const menuRef = useRef();
  const fromScreen = new URLSearchParams(search).get("from") || null;
  const IsEdit = new URLSearchParams(search).get("isEdit") || null;
  const applicationNumbercheck = new URLSearchParams(search).get("applicationNumber") || null;
  let isMobile = window.Digit.Utils.browser.isMobile();
  let requestParam = window.location.href.split("?")[1];
  const receiptKey = "consolidatedreceipt";
  const oldApplication = {};

  function findLastIndex(array, searchKey, searchValue) {
    var index = array
      .slice()
      .reverse()
      .findIndex((x) => x[searchKey] === searchValue);
    var count = array.length - 1;
    var finalIndex = index >= 0 ? count - index : index;
    return finalIndex;
  }

  const printDiv = () => {
    let content = document.getElementById("documents-div").innerHTML;
    //APK button to print required docs
    if (window.mSewaApp && window.mSewaApp.isMsewaApp()) {
      window.mSewaApp.downloadBase64File(window.btoa(content), t("WS_REQ_DOCS"));
    } else {
      let printWindow = window.open("", "");
      printWindow.document.write(`<html><body>${content}</body></html>`);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  };
  const tenantId = Digit.ULBService.getCurrentTenantId();
  let filters = getQueryStringParams(location.search);
  const applicationNumber = filters?.applicationNumber;
  const serviceType = filters?.service;

  const userInfo = Digit.UserService.getUser();
  let { data: applicationDetails } = Digit.Hooks.ws.useWSDetailsPage(t, tenantId, applicationNumber, serviceType, userInfo, {
    privacy: Digit.Utils.getPrivacyObject(),
  });
  let dowloadOptions = [],
    appStatus = applicationDetails?.applicationData?.applicationStatus || "";
  const handleDownloadPdf = async () => {
    const tenantInfo = applicationDetails?.applicationData?.tenantId;
    let result = applicationDetails?.applicationData;

    if (applicationDetails?.applicationData?.applicationType?.includes("MODIFY_")) {
      const PDFdata = getModifyPDFData({ ...result }, { ...applicationDetails?.propertyDetails }, tenantInfo, t, oldApplication);
      PDFdata.then((ress) => Digit.Utils.pdf.generateModifyPdf(ress));
      return;
    }
    const PDFdata = getPDFData({ ...result }, { ...applicationDetails?.propertyDetails }, tenantInfo, t);
    PDFdata.then((ress) => Digit.Utils.pdf.generatev1(ress));
  };
  const applicationDownloadObject = {
    order: 3,
    label: t("WS_APPLICATION"),
    onClick: handleDownloadPdf,
  };

  const handleEstimateDownload = async () => {
    if (applicationDetails?.applicationData?.additionalDetails?.estimationFileStoreId) {
      getFiles([applicationDetails?.applicationData?.additionalDetails?.estimationFileStoreId], applicationDetails?.tenantId);
    } else {
      const warningCount = sessionStorage.getItem("WARINIG_COUNT") || "0";
      const warningCountDetails = JSON.parse(warningCount);
      if (warningCountDetails == 0) {
        const filters = { applicationNumber };
        const response = await Digit.WSService.search({
          tenantId: applicationDetails?.tenantId,
          filters: { ...filters },
          businessService: serviceType == "WATER" ? "WS" : "SW",
        });
        let details = serviceType == "WATER" ? response?.WaterConnection?.[0] : response?.SewerageConnections?.[0];
        if (details?.additionalDetails?.estimationFileStoreId) {
          getFiles([details?.additionalDetails?.estimationFileStoreId], tenantId);
        } else {
          sessionStorage.setItem("WARINIG_COUNT", warningCountDetails ? warningCountDetails + 1 : 1);
          setTimeout(() => {
            sessionStorage.setItem("WARINIG_COUNT", "0");
          }, 60000);
          setShowWaringToast({
            isError: false,
            isWarning: true,
            key: "warning",
            message: t("WS_WARNING_FILESTOREID_PLEASE_TRY_AGAIN_SOMETIME_LABEL"),
          });
        }
      } else if (!showWaringToast) {
        setShowWaringToast({ isError: false, isWarning: true, key: "warning", message: t("WS_WARNING_FILESTOREID_PLEASE_TRY_AGAIN_SOMETIME_LABEL") });
      }
    }
  };

  const wsEstimateDownloadObject = {
    order: 1,
    label: t("WS_ESTIMATION_NOTICE"),
    onClick: handleEstimateDownload,
  };

  const { data: reciept_data, isLoading: recieptDataLoading } = Digit.Hooks.useRecieptSearch(
    {
      tenantId: tenantId,
      businessService: serviceType == "WATER" ? "WS.ONE_TIME_FEE" : "SW.ONE_TIME_FEE",
      consumerCodes: applicationDetails?.applicationData?.applicationNo,
    },
    {
      enabled: applicationDetails?.applicationData?.applicationType?.includes("NEW_") ? true : false,
      privacy: Digit.Utils.getPrivacyObject(),
    },
  );

  const sanctionDownloadObject = {
    order: 2,
    label: t("WS_SANCTION_LETTER"),
    onClick: () => getFiles([applicationDetails?.applicationData?.additionalDetails?.sanctionFileStoreId], applicationDetails?.tenantId),
  };

  async function getRecieptSearch(tenantId, payments, consumerCodes, receiptKey) {
    let response = null;
    if (payments?.fileStoreId) {
      response = { filestoreIds: [payments?.fileStoreId] };
      const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: response.filestoreIds[0] });
      window.open(fileStore[response.filestoreIds[0]], "_blank");
    } else {
      response = await Digit.PaymentService.generatePdf(tenantId, { Payments: [{ ...payments }] }, receiptKey);
      const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: response.filestoreIds[0] });
      window.open(fileStore[response?.filestoreIds[0]], "_blank");
    }
  }

  const appFeeDownloadReceipt = {
    order: 4,
    label: t("DOWNLOAD_RECEIPT_HEADER"),
    onClick: () =>
      getRecieptSearch(Digit.ULBService.getStateId(), reciept_data?.Payments?.[0], applicationDetails?.applicationData?.applicationNo, receiptKey),
  };

  const handleViewTimeline = () => {
    const timelineSection = document.getElementById("timeline");
    if (timelineSection) {
      timelineSection.scrollIntoView({ behavior: "smooth" });
    }
  };

  switch (appStatus) {
    case "PENDING_FOR_DOCUMENT_VERIFICATION":
    case "PENDING_FOR_CITIZEN_ACTION":
    case "PENDING_FOR_FIELD_INSPECTION":
      dowloadOptions = [applicationDownloadObject];
      break;
    case "PENDING_APPROVAL_FOR_CONNECTION":
    case "PENDING_FOR_PAYMENT":
      dowloadOptions = [applicationDownloadObject, wsEstimateDownloadObject];
      break;
    case "PENDING_FOR_CONNECTION_ACTIVATION":
    case "CONNECTION_ACTIVATED":
      if (applicationDetails?.applicationData?.applicationType?.includes("NEW_") && reciept_data?.Payments?.length > 0)
        dowloadOptions = [sanctionDownloadObject, wsEstimateDownloadObject, applicationDownloadObject, appFeeDownloadReceipt];
      else dowloadOptions = [sanctionDownloadObject, wsEstimateDownloadObject, applicationDownloadObject];
      break;
    case "REJECTED":
      dowloadOptions = [applicationDownloadObject];
      break;

    default:
      dowloadOptions = [applicationDownloadObject];
      break;
  }

  let crumbs = [
    {
      path: "/digit-ui/employee",
      show: true,
      style: isMobile ? { width: "20%" } : {},
      icon: HomeIcon,
    },
    {
      path: "/digit-ui/employee/module/details",
      label: t("ES_TITLE_WATER_AND_SEWERAGE"),
      show: true,
    },
    {
      path: "/digit-ui/employee/ws/info",
      label: t("WS_COMMON_APPL_NEW_CONNECTION"),
      show:
        location.pathname.includes("/create-application") ||
        location.pathname.includes("/new-application") ||
        location.pathname.includes("/old-application") ||
        location.pathname.includes("/info"),
    },
    {
      path: "/digit-ui/employee/ws/create-application",
      label: t("ES_COMMON_WS_DOCUMENTS_REQUIRED"),
      show:
        location.pathname.includes("/create-application") ||
        location.pathname.includes("/new-application") ||
        location.pathname.includes("/old-application"),
      rightContent: location.pathname.includes("/create-application") && (
        <div className="flex-center flex-gap-1 .cursorPointer" onClick={printDiv}>
          <PrintBtnCommon width={24} heigth={24} fill="#fff" />
          <div className="bread-crumb-item">{"Print"}</div>
        </div>
      ),
    },
    {
      path: "/digit-ui/employee/water/inbox",
      label: t("ES_COMMON_BILLS_WATER_INBOX_LABEL"),
      show: location.pathname.includes("/water/inbox") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/water/bill-amendment/inbox",
      label: t("ES_COMMON_BILL_AMEND_WATER_INBOX_LABEL"),
      show: location.pathname.includes("/water/bill-amendment/inbox") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/water/bill-amendment/search-application",
      label: t("WS_BILL_AMENDMENT_SEARCH_APPLICATION"),
      show: location.pathname.includes("/bill-amendment/search-application") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/sewerage/bill-amendment/inbox",
      label: t("ES_COMMON_BILL_AMEND_SEWERAGE_INBOX_LABEL"),
      show: location.pathname.includes("/sewerage/bill-amendment/inbox") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/water/search-application",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_SEARCH_APPLICATIONS")}` : t("WS_SEARCH_APPLICATIONS"),
      show: location.pathname.includes("/water/search-application") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/water/search-connection",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_SEARCH_CONNECTION")}` : t("WS_SEARCH_CONNECTION"),
      show: location.pathname.includes("/water/search-connection") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/water/wns-search",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_SEARCH_INTEGRATED_BILL")}` : t("WS_SEARCH_INTEGRATED_BILL"),
      show: location.pathname.includes("/water/wns-search") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/sewerage/search-application",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_SEARCH_APPLICATIONS")}` : t("WS_SEARCH_APPLICATIONS"),
      show: location.pathname.includes("/sewerage/search-application") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/sewerage/search-connection",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_SEARCH_CONNECTION")}` : t("WS_SEARCH_CONNECTION"),
      show: location.pathname.includes("/sewerage/search-connection") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/sewerage/inbox",
      label: t("ES_COMMON_BILLS_SEWERAGE_INBOX_LABEL"),
      show: location.pathname.includes("/sewerage/inbox") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/new-application",
      label: fromScreen ? `${t(fromScreen)} / ${t("ES_COMMON_WS_NEW_CONNECTION")}` : t("ES_COMMON_WS_NEW_CONNECTION"),
      show: location.pathname.includes("/new-application") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/old-application",
      label: fromScreen ? `${t(fromScreen)} / ${t("ES_COMMON_WS_OLD_CONNECTION")}` : t("ES_COMMON_WS_OLD_CONNECTION"),
      show: location.pathname.includes("/old-application") ? true : false,
    },
    {
      path: `${location?.pathname}${location.search}`,
      label: t("ACTION_TEST_RESPONSE"),
      show: location.pathname.includes("/ws-response") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/consumption-details",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_VIEW_CONSUMPTION_DETAIL")}` : t("WS_VIEW_CONSUMPTION_DETAIL"),
      show: location.pathname.includes("/consumption-details") ? true : false,
      isBack: fromScreen && true,
    },
    // {
    //   path: sessionStorage.getItem("redirectedfromEDIT") === "true"? (applicationNumbercheck?.includes("SW_AP")?  "/digit-ui/employee/ws/sewerage/search-application" : "/digit-ui/employee/ws/water/search-application") : "/digit-ui/employee/ws/application-details",
    //   content: fromScreen ? `${t(fromScreen)} / ${t("WS_APPLICATION_DETAILS_HEADER")}` : t("WS_APPLICATION_DETAILS_HEADER"),
    //   show: location.pathname.includes("/generate-note") ? true : false,
    //   isBack: sessionStorage.getItem("redirectedfromEDIT") !== "true" && fromScreen && true,
    // },
    {
      path:
        sessionStorage.getItem("redirectedfromEDIT") === "true"
          ? applicationNumbercheck?.includes("SW_AP")
            ? "/digit-ui/employee/ws/sewerage/search-application"
            : "/digit-ui/employee/ws/water/search-application"
          : "/digit-ui/employee/ws/application-details",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_APPLICATION_DETAILS_HEADER")}` : t("WS_APPLICATION_DETAILS_HEADER"),
      show: location.pathname.includes("/application-details") ? true : false,
      isBack: sessionStorage.getItem("redirectedfromEDIT") !== "true" && fromScreen && true,
      rightContent: (
        <div style={{ zIndex: "10", display: "flex", flexDirection: "row-reverse", alignItems: "center", gap: "10px" }}>
          <div style={{ zIndex: "10", position: "relative", maxWidth: "100% !important" }}>
            {dowloadOptions && dowloadOptions.length > 0 && (
              <React.Fragment>
                <MultiLink
                  className=""
                  onHeadClick={() => setShowOptions(!showOptions)}
                  displayOptions={showOptions}
                  options={dowloadOptions}
                  downloadBtnClassName={"employee-download-btn-className"}
                  optionsClassName={"employee-options-btn-className"}
                  ref={menuRef}
                  style={{ margin: "0px", color: "#fff" }}
                />
              </React.Fragment>
            )}
          </div>
          <LinkButton label={t("VIEW_TIMELINE")} style={{ color: "#A52A2A" }} onClick={handleViewTimeline}></LinkButton>
        </div>
      ),
    },
    {
      path:
        sessionStorage.getItem("redirectedfromEDIT") === "true"
          ? applicationNumbercheck?.includes("SW_AP")
            ? "/digit-ui/employee/ws/sewerage/search-application"
            : "/digit-ui/employee/ws/water/search-application"
          : "/digit-ui/employee/ws/modify-details",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_APPLICATION_DETAILS_HEADER")}` : t("WS_APPLICATION_DETAILS_HEADER"),
      show: location.pathname.includes("/modify-details") ? true : false,
      isBack: sessionStorage.getItem("redirectedfromEDIT") !== "true" && fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/disconnection-details",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_APPLICATION_DETAILS_HEADER")}` : t("WS_APPLICATION_DETAILS_HEADER"),
      show: location.pathname.includes("/disconnection-details") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/connection-details",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_COMMON_CONNECTION_DETAIL")}` : t("WS_COMMON_CONNECTION_DETAIL"),
      show: location.pathname.includes("/connection-details") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/edit-application",
      label: `${t("WS_APPLICATION_DETAILS_HEADER")} / ${t("WS_APP_FOR_WATER_AND_SEWERAGE_EDIT_LABEL")}`,
      show: location.pathname.includes("/edit-application") ? true : false,
      isBack: true,
    },
    {
      path: `${location?.pathname}${location.search}`,
      label: `${t("WS_APPLICATION_DETAILS_HEADER")} / ${t("WF_EMPLOYEE_NEWSW1_ACTIVATE_CONNECTION")}`,
      show: location.pathname.includes("/activate-connection") ? true : false,
      isBack: true,
    },
    {
      path: `${location?.pathname}${location.search}`,
      label: `${t("WS_APPLICATION_DETAILS_HEADER")} / ${t("WS_WATER_SEWERAGE_DISCONNECTION_EDIT_LABEL")}`,
      show: location.pathname.includes("edit-disconnection-application") ? true : false,
      isBack: true,
    },
    {
      path: `${location?.pathname}${location.search}`,
      label: `${t("WS_APPLICATION_DETAILS_HEADER")} / ${t("WS_WATER_SEWERAGE_DISCONNECTION_EDIT_LABEL")}`,
      show: location.pathname.includes("config-by-disconnection-application") ? true : false,
      isBack: true,
    },
    {
      path: `${location?.pathname}${location.search}`,
      label: `${t("WS_APPLICATION_DETAILS_HEADER")} / ${t("WS_WATER_SEWERAGE_DISCONNECTION_EDIT_LABEL")}`,
      show: location.pathname.includes("resubmit-disconnection-application") ? true : false,
      isBack: true,
    },
    {
      path: `/digit-ui/employee/ws/new-disconnection/docsrequired`,
      label: t("WS_NEW_DISCONNECTION_DOCS_REQUIRED"),
      show: location.pathname.includes("/new-disconnection/docsrequired") ? true : false,
    },
    {
      path: `/digit-ui/employee/ws/new-disconnection/k-number`,
      label: `${t("WS_NEW_DISCONNECTION_DOCS_REQUIRED")} / K Number Verification`,
      show: location.pathname.includes("/new-disconnection/k-number") ? true : false,
      isBack: true,
    },
    {
      path: `/digit-ui/employee/ws/new-disconnection/consumer-details`,
      label: `${t("WS_NEW_DISCONNECTION_DOCS_REQUIRED")} / Consumer Details`,
      show: location.pathname.includes("/new-disconnection/consumer-details") ? true : false,
      isBack: true,
    },
    {
      path: `/digit-ui/employee/ws/new-disconnection/application-form`,
      label: isMobile
        ? `${t("WS_NEW_DISCONNECTION_DOCS_REQUIRED")} / ${t("WS_NEW_DISCONNECTION_APPLICATION")}`
        : `${t("WS_NEW_DISCONNECTION_DOCS_REQUIRED")} / ${t("WS_NEW_DISCONNECTION_APPLICATION")}`,
      show: location.pathname.includes("/new-disconnection/application-form") ? true : false,
      isBack: true,
    },
    {
      path: `${location?.pathname}${location.search}`,
      label: `${t("WS_NEW_DISCONNECTION_RESPONSE")}`,
      show: location.pathname.includes("/ws-disconnection-response") ? true : false,
      isBack: true,
    },
    // {
    //   path: "/digit-ui/employee/sewerage/bill-amendment/inbox",
    //   content: t("ES_COMMON_BILLS_SEWERAGE_INBOX_LABEL"),
    //   show: location.pathname.includes("/sewerage/bill-amendment/inbox") ? true : false,
    // },
    {
      path: `${location?.pathname}${location.search}`,
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_MODIFY_CONNECTION_BUTTON")}` : t("WS_MODIFY_CONNECTION_BUTTON"),
      show: location.pathname.includes("ws/modify-application") ? true : false,
      isBack: true,
    },
    {
      path: "/digit-ui/employee/ws/required-documents",
      label: t("ES_COMMON_WS_DOCUMENTS_REQUIRED"),
      show: location.pathname.includes("/required-documents") ? true : false,
    },
    {
      path: `${location?.pathname}${location.search}`,
      label: t("WS_MUTATION_CONNECTION_LABEL"),
      show: location.pathname.includes("/mutation-application") ? true : false,
      isBack: true,
    },
    {
      path: requestParam ? `/digit-ui/employee/ws/bill-amendment?${requestParam}` : "/digit-ui/employee/ws/bill-amendment",
      label: t("WS_BILL_AMEND_APP"),
      show: location.pathname.includes("ws/bill-amendment") && !IsEdit ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/bill-amendment",
      label: t("WS_BILL_AMEND_EDIT_APP"),
      show: location.pathname.includes("ws/bill-amendment") && IsEdit ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/response",
      label: t("WS_ACK_SCREEN"),
      show: location.pathname.includes("/employee/ws/response") ? true : false,
      isclickable: false,
    },
    {
      path: "/digit-ui/employee/ws/generate-note-bill-amendment",
      label: fromScreen ? `${t(fromScreen)} / ${t("WS_APPLICATION_DETAILS_HEADER")}` : t("WS_APPLICATION_DETAILS_HEADER"),
      show: location.pathname.includes("/generate-note-bill-amendment") ? true : false,
      isBack: fromScreen && true,
    },
    {
      path: "/digit-ui/employee/ws/water/bulk-bil",
      label: t("CS_TITLE_BULK_BILL"),
      show: location.pathname.includes("/ws/water/bulk-bill") ? true : false,
      //isclickable : false,
    },
    {
      path: "/digit-ui/employee/ws/water/calculation",
      label: t("WS_CALCULATION"),
      show: location.pathname.includes("/ws/water/calculation") ? true : false,
      //isclickable : false,
    },
    {
      path: "/digit-ui/employee/ws/zro-application",
      label: t("WS_ZRO_VERIFICATION"),
      show: location.pathname.includes("/ws/zro-application") || location.pathname.includes("/ws/zro-verification-details") ? true : false,
      isclickable: location.pathname.includes("/ws/zro-verification-details") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/zro-verification-details",
      label: t("WS_APPLICATION_DETAILS_HEADER"),
      show: location.pathname.includes("/ws/zro-verification-details") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/field-inspection",
      label: t("WS_FIELD_INSPECTION"),
      show: location.pathname.includes("/ws/field-inspection") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/mutation-post-verification",
      label: t("WS_MUTATION_POST_VERIFICATION", "Mutation Post Verification"),
      show: location.pathname.includes("/ws/mutation-post-verification") ? true : false,
    },
    {
      path: "/digit-ui/employee/ws/add-meter-reading-details",
      label: t("WS_ADD_METER_READING_DETAILS"),
      show: location.pathname.includes("/ws/add-meter-reading-details") ? true : false,
    },
  ];

  let lastCrumbIndex = findLastIndex(crumbs, "show", true);
  crumbs[lastCrumbIndex] = { ...crumbs[lastCrumbIndex], isclickable: false };

  const getDynamicBreadcrumbs = () => {
    let activeCrumbs = crumbs.filter((crumb) => crumb.show);

    if (fromScreen && activeCrumbs.length > 0) {
      const lastCrumbIndex = activeCrumbs.length - 1;
      const lastCrumb = activeCrumbs[lastCrumbIndex];

      if (lastCrumb.label && lastCrumb.label.includes(" / ")) {
        const parts = lastCrumb.label.split(" / ");
        let fromScreenPath = "";

        const isSewerage = serviceType === "SEWERAGE" || applicationNumber?.includes("SW_AP") || applicationNumbercheck?.includes("SW_AP");
        const svc = isSewerage ? "sewerage" : "water";

        if (fromScreen === "WS_SEWERAGE_INBOX") fromScreenPath = "/digit-ui/employee/ws/sewerage/inbox";
        else if (fromScreen === "WS_WATER_INBOX") fromScreenPath = "/digit-ui/employee/ws/water/inbox";
        else if (fromScreen === "WS_SEARCH_APPLICATIONS") fromScreenPath = `/digit-ui/employee/ws/${svc}/search-application`;
        else if (fromScreen === "WS_SEARCH_CONNECTION") fromScreenPath = `/digit-ui/employee/ws/${svc}/search-connection`;
        else if (fromScreen === "WS_SEARCH_INTEGRATED_BILL") fromScreenPath = "/digit-ui/employee/ws/water/wns-search";
        else if (fromScreen === "ES_COMMON_BILL_AMEND_WATER_INBOX_LABEL") fromScreenPath = "/digit-ui/employee/ws/water/bill-amendment/inbox";
        else if (fromScreen === "ES_COMMON_BILL_AMEND_SEWERAGE_INBOX_LABEL") fromScreenPath = "/digit-ui/employee/ws/sewerage/bill-amendment/inbox";
        else if (fromScreen === "WS_BILL_AMENDMENT_SEARCH_APPLICATION")
          fromScreenPath = "/digit-ui/employee/ws/water/bill-amendment/search-application";
        else fromScreenPath = lastCrumb.path;

        activeCrumbs.pop();
        activeCrumbs.push({
          label: parts[0],
          show: true,
          isBack: true,
          onClick: () => window.history.back(),
        });
        activeCrumbs.push({
          path: "",
          label: parts[1],
          show: true,
          isclickable: false,
          rightContent: lastCrumb.rightContent,
        });
      }
    } else if (activeCrumbs.length > 0) {
      activeCrumbs[activeCrumbs.length - 1].path = "";
    }
    return activeCrumbs;
  };

  return (
    <React.Fragment>
      {showWaringToast && (
        <Toast
          style={{ zIndex: "10000" }}
          warning={showWaringToast?.isWarning}
          error={showWaringToast?.isWarning ? false : true}
          label={t(showWaringToast?.message)}
          onClose={() => setShowWaringToast(null)}
          isDleteBtn={true}
        />
      )}
      <ModuleHeader
        leftContent={
          <React.Fragment>
            <ArrowLeft className="icon" />
            {t("CS_COMMON_BACK")}
          </React.Fragment>
        }
        onLeftClick={() => window.history.back()}
        breadcrumbs={getDynamicBreadcrumbs()}
      />
    </React.Fragment>
  );
};

const App = ({ path }) => {
  const location = useLocation();

  useEffect(() => {
    const fetchToken = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get("code");

      if (code) {
        try {
          const TokenReq = {
            module: "WS",
            code: code,
            dlReqRef: sessionStorage.getItem("code_verfier_register"),
          };
          const tenantId = Digit.ULBService.getCurrentTenantId() || "dl.djb";
          const res = await Digit.DigiLockerService.token({ TokenReq }, tenantId);
          const accessToken = res?.TokenRes?.access_token || res?.access_token;
          if (accessToken) {
            sessionStorage.setItem("DigiLocker.token1", accessToken);
          }

          // Clean up the URL by removing code and state
          urlParams.delete("code");
          urlParams.delete("state");
          const search = urlParams.toString();
          const newUrl = window.location.pathname + (search ? "?" + search : "");
          window.history.replaceState({}, document.title, newUrl);
        } catch (error) {
          console.error("Error fetching DigiLocker token", error);
        }
      }
    };

    fetchToken();
  }, []);

  const WSDocsRequired = Digit?.ComponentRegistryService?.getComponent("WSDocsRequired");
  const WSInbox = Digit?.ComponentRegistryService?.getComponent("WSInbox");
  const WSDisconnectionDocsRequired = Digit?.ComponentRegistryService?.getComponent("WSDisconnectionDocsRequired");
  const WSApplicationBillAmendment = Digit?.ComponentRegistryService?.getComponent("WSApplicationBillAmendment");
  const WSRequiredDocuments = Digit?.ComponentRegistryService?.getComponent("WSRequiredDocuments");
  const WSNewApplication = Digit?.ComponentRegistryService?.getComponent("WSNewApplication");
  const WSOLDApplication = Digit?.ComponentRegistryService?.getComponent("WSOLDApplication");
  const WSApplicationDetails = Digit?.ComponentRegistryService?.getComponent("WSApplicationDetails");
  const WSGetConnectionDetails = Digit?.ComponentRegistryService?.getComponent("WSGetConnectionDetails");
  const WSActivateConnection = Digit?.ComponentRegistryService?.getComponent("WSActivateConnection");
  const WSApplicationDetailsBillAmendment = Digit?.ComponentRegistryService?.getComponent("WSApplicationDetailsBillAmendment");
  const WSSearch = Digit?.ComponentRegistryService?.getComponent("WSSearch");
  const WSSearchWater = Digit?.ComponentRegistryService?.getComponent("WSSearchWater");
  const WSEditApplication = Digit?.ComponentRegistryService?.getComponent("WSCitizenEditApplication");
  const WSConsumptionDetails = Digit?.ComponentRegistryService?.getComponent("WSConsumptionDetails");
  const WSModifyApplication = Digit?.ComponentRegistryService?.getComponent("WSModifyApplication");
  const WSEditModifyApplication = Digit?.ComponentRegistryService?.getComponent("WSEditModifyApplication");
  const WSMutationApplication = Digit?.ComponentRegistryService?.getComponent("WSMutationApplication");
  const WSDisconnectionApplication = Digit?.ComponentRegistryService?.getComponent("WSDisconnectionApplication");
  const WSRestorationApplication = Digit?.ComponentRegistryService?.getComponent("WSRestorationApplication");
  const WSEditApplicationByConfig = Digit?.ComponentRegistryService?.getComponent("WSCitizenEditApplication");
  const WSBillIAmendMentInbox = Digit?.ComponentRegistryService?.getComponent("WSBillIAmendMentInbox");
  const WSGetDisconnectionDetails = Digit?.ComponentRegistryService?.getComponent("WSGetDisconnectionDetails");
  const WSModifyApplicationDetails = Digit?.ComponentRegistryService?.getComponent("WSModifyApplicationDetails");
  const WSEditDisconnectionApplication = Digit?.ComponentRegistryService?.getComponent("WSEditDisconnectionApplication");
  const WSEditDisconnectionByConfig = Digit?.ComponentRegistryService?.getComponent("WSEditDisconnectionByConfig");
  const WSResubmitDisconnection = Digit?.ComponentRegistryService?.getComponent("WSResubmitDisconnection");
  const WSSearchIntegrated = Digit?.ComponentRegistryService?.getComponent("WSSearchIntegrated");
  const WSBulkBillGeneration = Digit?.ComponentRegistryService?.getComponent("WSBulkBillGeneration");
  const CPTCreateProperty = Digit?.ComponentRegistryService?.getComponent("CPTCreateProperty");
  const CPTAcknowledgement = Digit?.ComponentRegistryService?.getComponent("CPTAcknowledgement");
  const WSInfoPage = Digit?.ComponentRegistryService?.getComponent("WSInfoPage");
  const WSExecuteDisconnection = Digit?.ComponentRegistryService?.getComponent("WSExecuteDisconnection");
  const WSSearchBillAmendment = Digit?.ComponentRegistryService?.getComponent("WSSearchBillAmendment");
  const MeterReading = Digit?.ComponentRegistryService?.getComponent("WSAddMeterReadingDetails") || WSAddMeterReadingDeatils;

  return (
    <div className="app-container">
      <div className="ground-container employee-app-container form-container">
        <BILLSBreadCrumbs location={location} />
        <div className="employee-form">
          <div className="employee-form-content">
            <Routes>
              <Route
                path="create-application/create-property/save-property"
                element={
                  <PrivateRoute>
                    <CPTAcknowledgement redirectUrl={new URLSearchParams(location.search).get("redirectToUrl")} />
                  </PrivateRoute>
                }
              />
              <Route
                path="create-application/create-property/*"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <CPTCreateProperty redirectUrl={new URLSearchParams(location.search).get("redirectToUrl")} />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="create-application/*"
                element={
                  <PrivateRoute>
                    <WSDocsRequired />
                  </PrivateRoute>
                }
              />
              <Route
                path="new-application"
                element={
                  <PrivateRoute>
                    <WSNewApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="old-application"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSOLDApplication path={path} />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="edit-application/*"
                element={
                  <PrivateRoute>
                    <WSEditApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="edit-disconnection-application/*"
                element={
                  <PrivateRoute>
                    <WSEditDisconnectionApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="resubmit-disconnection-application/*"
                element={
                  <PrivateRoute>
                    <WSResubmitDisconnection />
                  </PrivateRoute>
                }
              />
              <Route
                path="config-by-disconnection-application/*"
                element={
                  <PrivateRoute>
                    <WSEditDisconnectionByConfig />
                  </PrivateRoute>
                }
              />
              <Route
                path="application-details"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSApplicationDetails />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="modify-details"
                element={
                  <PrivateRoute>
                    <WSModifyApplicationDetails />
                  </PrivateRoute>
                }
              />
              <Route
                path="connection-details"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSGetConnectionDetails />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="bill-amendment/*"
                element={
                  <PrivateRoute>
                    <WSApplicationBillAmendment path={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="generate-note-bill-amendment"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSApplicationDetailsBillAmendment path={path} />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="response"
                element={
                  <PrivateRoute>
                    <Response path={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="response-bill-amend"
                element={
                  <PrivateRoute>
                    <ResponseBillAmend path={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="required-documents"
                element={
                  <PrivateRoute>
                    <WSRequiredDocuments path={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="activate-connection"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSActivateConnection />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="water/bill-amendment/search-application"
                element={
                  <PrivateRoute>
                    <WSSearchBillAmendment parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="water/search-application"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSSearch parentRoute={path} />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="sewerage/search-application"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSSearch parentRoute={path} />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="ws-response"
                element={
                  <PrivateRoute>
                    <WSResponse />
                  </PrivateRoute>
                }
              />
              <Route
                path="ws-disconnection-response"
                element={
                  <PrivateRoute>
                    <WSDisconnectionResponse />
                  </PrivateRoute>
                }
              />
              <Route
                path="ws-restoration-response"
                element={
                  <PrivateRoute>
                    <WSRestorationResponse />
                  </PrivateRoute>
                }
              />
              <Route
                path="water/search-connection"
                element={
                  <PrivateRoute>
                    <WSSearchWater parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="sewerage/search-connection"
                element={
                  <PrivateRoute>
                    <WSSearchWater parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="water/search-demand"
                element={
                  <PrivateRoute>
                    <WSSearchWater parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="sewerage/search-demand"
                element={
                  <PrivateRoute>
                    <WSSearchWater parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="consumption-details"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSConsumptionDetails />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="modify-application/*"
                element={
                  <PrivateRoute>
                    <WSModifyApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="modify-application-edit/*"
                element={
                  <PrivateRoute>
                    <WSEditModifyApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="mutation-application/*"
                element={
                  <PrivateRoute>
                    <WSMutationApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="disconnection-application/*"
                element={
                  <PrivateRoute>
                    <WSDisconnectionDocsRequired />
                  </PrivateRoute>
                }
              />
              <Route
                path="new-disconnection/*"
                element={
                  <PrivateRoute>
                    <WSDisconnectionApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="new-restoration/*"
                element={
                  <PrivateRoute>
                    <WSRestorationApplication />
                  </PrivateRoute>
                }
              />
              <Route
                path="bill-amend/inbox"
                element={
                  <PrivateRoute>
                    <WSBillIAmendMentInbox parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="water/inbox"
                element={
                  <PrivateRoute>
                    <WSInbox parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="sewerage/inbox"
                element={
                  <PrivateRoute>
                    <WSInbox parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="edit-application-by-config/*"
                element={
                  <PrivateRoute>
                    <WSEditApplicationByConfig />
                  </PrivateRoute>
                }
              />
              <Route
                path="disconnection-details"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSGetDisconnectionDetails />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="water/bill-amendment/inbox"
                element={
                  <PrivateRoute>
                    <WSBillIAmendMentInbox parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="info"
                element={
                  <PrivateRoute>
                    <WSInfoPage />
                  </PrivateRoute>
                }
              />
              <Route
                path="sewerage/bill-amendment/inbox"
                element={
                  <PrivateRoute>
                    <WSBillIAmendMentInbox parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="water/wns-search"
                element={
                  <PrivateRoute>
                    <WSSearchIntegrated parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="water/bulk-bill"
                element={
                  <PrivateRoute>
                    <WSBulkBillGeneration parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="water/calculation"
                element={
                  <PrivateRoute>
                    <WSCalculation parentRoute={path} />
                  </PrivateRoute>
                }
              />
              <Route
                path="zro-application"
                element={
                  <PrivateRoute>
                    <WSZROVerification />
                  </PrivateRoute>
                }
              />
              <Route
                path="zro-verification-details"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSZROVerificationDetails />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="field-inspection"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <WSFieldInspection />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
              <Route
                path="mutation-post-verification"
                element={
                  <PrivateRoute>
                    <WSMutationPostVerification />
                  </PrivateRoute>
                }
              />
              <Route
                path="execute-disconnection"
                element={
                  <PrivateRoute>
                    <WSExecuteDisconnection />
                  </PrivateRoute>
                }
              />
              <Route
                path="add-meter-reading-details"
                element={
                  <PrivateRoute>
                    <MeterReading />
                  </PrivateRoute>
                }
              />
            </Routes>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
