import {
  BreakLine,
  Card,
  CardSectionHeader,
  CardSubHeader,
  CheckPoint,
  ConnectingCheckPoints,
  Loader,
  Row,
  StatusTable,
  LinkButton,
  PDFSvg,
  EditIcon,
  ViewsIcon,
  Dropdown,
  // DeleteIcon,
} from "@djb25/digit-ui-react-components";
import React, { Fragment, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { MUTATION_REJECTION_REASON_OPTIONS } from "../config/WSApproverApplication";
import BPADocuments from "./BPADocuments";
import InspectionReport from "./InspectionReport";
import NOCDocuments from "./NOCDocuments";
import PermissionCheck from "./PermissionCheck";
import PropertyDocuments from "./PropertyDocuments";
import PropertyEstimates from "./PropertyEstimates";
import PropertyFloors from "./PropertyFloors";
import PropertyOwners from "./PropertyOwners";
import ScruntinyDetails from "./ScruntinyDetails";
import SubOccupancyTable from "./SubOccupancyTable";
import TLCaption from "./TLCaption";
import TLTradeAccessories from "./TLTradeAccessories";
import TLTradeUnits from "./TLTradeUnits";
import WSAdditonalDetails from "./WSAdditonalDetails";
import WSFeeEstimation from "./WSFeeEstimation";
// import WSInfoLabel from "../../../ws/src/pageComponents/WSInfoLabel";
import DocumentsPreview from "./DocumentsPreview";
import InfoDetails from "./InfoDetails";
import ViewBreakup from "./ViewBreakup";
import ArrearSummary from "../../../common/src/payments/citizen/bills/routes/bill-details/arrear-summary";
import RenewPopup from "../../../asset/src/components/RenewPopup";
import DueVerification from "./DueVerification";
import InspectionInformation from "./InspectionInformation";
import WSApprovalChecklist, { hasDAVerifiedInWorkflow, checkCameFromCitizenAction } from "./WSApprovalChecklist";

function ApplicationDetailsContent({
  applicationDetails,
  workflowDetails,
  isDataLoading,
  applicationData,
  businessService,
  timelineStatusPrefix,
  id,
  showTimeLine = true,
  statusAttribute = "status",
  paymentsList,
  oldValue,
  isInfoLabel = false,
  approvalChecklist,
  onApprovalChecklistChange,
  showApprovalChecklist = false,
  isApprovalChecklistReadOnly = false,
}) {
  const { t } = useTranslation();
  var base_url = window.location.origin;
  // const history = useHistory();
  // const location = useLocation();
  const [showPopup, setShowPopup] = useState(false);
  const [unmaskedDocRows, setUnmaskedDocRows] = useState({});
  // const [selectedData, setSelectedData] = useState(null);
  // const searchParams = new URLSearchParams(location.search);
  let { id: applicationNo } = useParams(); // Extracts PG-1013-2025-I-001019
  // const ownersSequences = applicationDetails?.applicationData?.owners;
  function OpenImage(imageSource, index, thumbnailsToShow) {
    window.open(thumbnailsToShow?.fullImage?.[0], "_blank");
  }

  const [fetchBillData, updatefetchBillData] = useState({});

  const setBillData = async (tenantId, propertyIds, updatefetchBillData, updateCanFetchBillData) => {
    const assessmentData = await Digit.PTService.assessmentSearch({ tenantId, filters: { propertyIds } });
    let billData = {};
    if (assessmentData?.Assessments?.length > 0) {
      billData = await Digit.PaymentService.fetchBill(tenantId, {
        businessService: "PT",
        consumerCode: propertyIds,
      });
    }
    updatefetchBillData(billData);
    updateCanFetchBillData({
      loading: false,
      loaded: true,
      canLoad: true,
    });
  };
  const [billData, updateCanFetchBillData] = useState({
    loading: false,
    loaded: false,
    canLoad: false,
  });

  if (applicationData?.status === "ACTIVE" && !billData.loading && !billData.loaded && !billData.canLoad) {
    updateCanFetchBillData({
      loading: false,
      loaded: false,
      canLoad: true,
    });
  }
  if (billData?.canLoad && !billData.loading && !billData.loaded) {
    updateCanFetchBillData({
      loading: true,
      loaded: false,
      canLoad: true,
    });
    setBillData(applicationData?.tenantId || tenantId, applicationData?.propertyId, updatefetchBillData, updateCanFetchBillData);
  }
  const convertEpochToDateDMY = (dateEpoch) => {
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
  const getTimelineCaptions = (checkpoint, index = 0, timeline) => {
    let actualIndex = 0;
    let actualTimeline = [];
    if (Array.isArray(index)) {
      actualTimeline = index;
      actualIndex = 0;
    } else {
      actualIndex = typeof index === "number" ? index : 0;
      actualTimeline = Array.isArray(timeline) ? timeline : [];
    }

    if (checkpoint?.state === "OPEN" || (checkpoint?.status === "INITIATED" && !window.location.href.includes("/obps/"))) {
      const caption = {
        date: convertEpochToDateDMY(applicationData?.auditDetails?.createdTime),
        source: applicationData?.channel || "",
      };
      return <TLCaption data={caption} />;
    } else if (window.location.href.includes("/obps/") || window.location.href.includes("/noc/") || window.location.href.includes("/ws/")) {
      const privacy = {
        uuid: checkpoint?.assignes?.[0]?.uuid,
        fieldName: "mobileNumber",
        model: "User",
        showValue: false,
        loadData: {
          serviceName: "/egov-workflow-v2/egov-wf/process/_search",
          requestBody: {},
          requestParam: { tenantId: applicationDetails?.tenantId, businessIds: applicationDetails?.applicationNo, history: true },
          jsonPath: "ProcessInstances[0].assignes[0].mobileNumber",
          isArray: false,
          d: (res) => {
            let resultstring = "";
            resultstring = `+91 ${_.get(res, `ProcessInstances[${actualIndex}].assignes[0].mobileNumber`)}`;
            return resultstring;
          },
        },
      };
      const previousCheckpoint = actualTimeline?.[actualIndex - 1];
      const caption = {
        date: checkpoint?.auditDetails?.lastModified,
        name: checkpoint?.assignes?.[0]?.name,
        mobileNumber:
          applicationData?.processInstance?.assignes?.[0]?.uuid === checkpoint?.assignes?.[0]?.uuid &&
          applicationData?.processInstance?.assignes?.[0]?.mobileNumber
            ? applicationData?.processInstance?.assignes?.[0]?.mobileNumber
            : checkpoint?.assignes?.[0]?.mobileNumber,
        comment: t(checkpoint?.comment),
        wfComment: previousCheckpoint ? previousCheckpoint.wfComment : [],
        thumbnailsToShow: checkpoint?.thumbnailsToShow,
      };

      return <TLCaption data={caption} OpenImage={OpenImage} privacy={privacy} />;
    } else {
      const caption = {
        date: convertEpochToDateDMY(applicationData?.auditDetails?.lastModifiedTime),
        name: checkpoint?.assignes?.[0]?.name,
        wfComment: checkpoint?.wfComment,
        mobileNumber: checkpoint?.assignes?.[0]?.mobileNumber,
        thumbnailsToShow: checkpoint?.thumbnailsToShow,
      };

      return <TLCaption data={caption} OpenImage={OpenImage} />;
    }
  };

  const getTranslatedValues = (dataValue, isNotTranslated) => {
    if (dataValue) {
      return !isNotTranslated ? t(dataValue) : dataValue;
    } else {
      return t("NA");
    }
  };

  const checkLocation =
    window.location.href.includes("employee/tl") || window.location.href.includes("employee/obps") || window.location.href.includes("employee/noc");
  const isNocLocation = window.location.href.includes("employee/noc");
  const isBPALocation = window.location.href.includes("employee/obps");
  // const isWS = window.location.href.includes("employee/ws");

  const getRowStyles = () => {
    if (window.location.href.includes("employee/obps") || window.location.href.includes("employee/noc")) {
      return { justifyContent: "space-between", gap: "24px", fontSize: "16px", lineHeight: "19px", color: "#0B0C0C" };
    } else if (checkLocation) {
      return { justifyContent: "space-between", gap: "24px", fontSize: "16px", lineHeight: "19px", color: "#0B0C0C" };
    } else {
      return {};
    }
  };

  const getTableStyles = () => {
    if (window.location.href.includes("employee/obps") || window.location.href.includes("employee/noc")) {
      return { position: "relative", marginTop: "19px" };
    } else if (checkLocation) {
      return { position: "relative", marginTop: "19px" };
    } else {
      return {};
    }
  };

  const getMainDivStyles = () => {
    if (
      window.location.href.includes("employee/obps") ||
      window.location.href.includes("employee/noc") ||
      window.location.href.includes("employee/ws")
    ) {
      return { lineHeight: "19px", maxWidth: "100%", minWidth: "280px" };
    } else if (checkLocation) {
      return { lineHeight: "19px", maxWidth: "100%", minWidth: "280px" };
    } else {
      return {};
    }
  };

  const maskDocNumber = (val) => {
    if (!val || val === "NA" || val === t("NA") || val === t("N/A")) return val || "";
    const str = String(val).trim();
    if (!str || str === "NA" || str === t("NA") || str === t("N/A")) return str;
    if (str.length <= 4) return str;
    return "*".repeat(str.length - 4) + str.slice(-4);
  };

  const getTextValue = (value) => {
    let result = "";
    if (value?.skip) result = value.value;
    else if (value?.isUnit) result = value?.value ? `${getTranslatedValues(value?.value, value?.isNotTranslated)} ${t(value?.isUnit)}` : t("N/A");
    else result = value?.value ? getTranslatedValues(value?.value, value?.isNotTranslated) : t("N/A");

    const titleLower = String(value?.title || "").toLowerCase();
    if (titleLower.includes("document number") || titleLower.includes("document no")) {
      return maskDocNumber(result);
    }
    return result;
  };

  const getClickInfoDetails = () => {
    if (window.location.href.includes("disconnection") || window.location.href.includes("application")) {
      return "WS_DISCONNECTION_CLICK_ON_INFO_LABEL";
    } else {
      return "WS_CLICK_ON_INFO_LABEL";
    }
  };

  const [showAllTimeline, setShowAllTimeline] = useState(false);
  const getClickInfoDetails1 = () => {
    if (window.location.href.includes("disconnection") || window.location.href.includes("application")) {
      return "WS_DISCONNECTION_CLICK_ON_INFO1_LABEL";
    } else {
      return "";
    }
  };
  const toggleTimeline = () => {
    setShowAllTimeline((prev) => !prev);
  };
  // this is file open service
  const openFilePDF = (fileId) => {
    Digit.UploadServices.Filefetch([fileId], Digit.ULBService.getStateId())
      .then((res) => {
        // Extract the concatenated URL string
        const concatenatedUrls = res?.data?.fileStoreIds?.[0]?.url;

        if (concatenatedUrls) {
          // Split the string by commas to get individual URLs
          const urlArray = concatenatedUrls.split(",");

          // Pick the first URL (or any other logic to decide which URL to open)
          const fileUrl = urlArray[0];

          if (fileUrl) {
            window.open(fileUrl, "_blank"); // Open the file in a new tab
          } else {
            console.error("No valid URL found to open!");
          }
        } else {
          console.error("URL is missing in the response!");
        }
      })
      .catch((error) => {
        console.error("Error fetching file:", error);
      });
  };

  const downloadFilePDF = (fileId, fileName = "Document.pdf") => {
    Digit.UploadServices.Filefetch([fileId], Digit.ULBService.getStateId())
      .then((res) => {
        const concatenatedUrls = res?.data?.fileStoreIds?.[0]?.url;
        if (concatenatedUrls) {
          const urlArray = concatenatedUrls.split(",");
          const fileUrl = urlArray[0];
          if (fileUrl) {
            const anchor = document.createElement("a");
            anchor.href = fileUrl;
            anchor.download = fileName;
            anchor.target = "_blank";
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
          }
        }
      })
      .catch((error) => {
        console.error("Error downloading file:", error);
      });
  };

  const handleViewClick = (data) => {
    // setSelectedData(data);
    setShowPopup(true);
  };

  const documentsDetailIndex = applicationDetails?.applicationDetails?.findIndex((detail) => detail?.additionalDetails?.documents);
  const isDisconnectionExecuted = applicationData?.applicationStatus === "DISCONNECTION_EXECUTED" && applicationData?.applicationType?.includes("DISCONNECT");

  const isEmployeeSide = typeof window !== "undefined" && !window.location.href.includes("/citizen");

  const currentWorkflowStatus =
    workflowDetails?.data?.actionState?.state ||
    workflowDetails?.data?.processInstances?.[0]?.state?.state ||
    workflowDetails?.data?.ProcessInstances?.[0]?.state?.state ||
    applicationData?.applicationStatus ||
    applicationData?.status;

  const isMutation = Boolean(
    applicationData?.applicationType?.includes("MUTATION") ||
    applicationData?.applicationStatus?.includes("MUTATION") ||
    applicationData?.additionalDetails?.reasonForNameChange ||
    businessService?.toUpperCase()?.includes("MUTATION") ||
    applicationData?.businessService?.toUpperCase()?.includes("MUTATION") ||
    workflowDetails?.data?.processInstances?.[0]?.state?.state?.includes("MUTATION") ||
    workflowDetails?.data?.processInstances?.[0]?.state?.applicationStatus?.includes("MUTATION") ||
    workflowDetails?.data?.timeline?.[0]?.state?.includes("MUTATION")
  );

  const isPendingDAStatus =
    isEmployeeSide &&
    (currentWorkflowStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      currentWorkflowStatus === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION");

  const isMutationPendingDA = isMutation && isPendingDAStatus;

  const [docCheckedMap, setDocCheckedMap] = useState({});
  const [docVerificationMap, setDocVerificationMap] = useState(() => {
    if (isMutationPendingDA) return {};
    const saved = applicationData?.additionalDetails?.daDocumentVerification;
    if (Array.isArray(saved)) {
      const map = {};
      saved.forEach((item) => {
        if (item?.fileStoreId) {
          map[item.fileStoreId] = {
            isVerified: item.isVerified,
            remark: item.remark || "",
            documentType: item.documentType || "",
            title: item.title || "",
          };
        }
      });
      return map;
    }
    return {};
  });
  const [mutationRecommendationApproved, setMutationRecommendationApproved] = useState(() =>
    isPendingDAStatus
      ? null
      : applicationData?.additionalDetails?.mutationRecommendationApproved !== undefined
        ? applicationData.additionalDetails.mutationRecommendationApproved
        : null
  );
  const [mutationRecommendationRemark, setMutationRecommendationRemark] = useState(() =>
    isPendingDAStatus ? "" : applicationData?.additionalDetails?.mutationRecommendationRemark || ""
  );
  const daResetDoneRef = React.useRef(isPendingDAStatus);

  // If workflowDetails resolves asynchronously into DA state, reset once to keep form fresh
  useEffect(() => {
    if (isPendingDAStatus && !daResetDoneRef.current) {
      daResetDoneRef.current = true;
      setDocVerificationMap({});
      setMutationRecommendationApproved(null);
      setMutationRecommendationRemark("");
    } else if (!isPendingDAStatus) {
      daResetDoneRef.current = false;
    }
  }, [isPendingDAStatus]);

  const [zroRecommendationApproved, setZroRecommendationApproved] = useState(null);
  const [zroRecommendationRemark, setZroRecommendationRemark] = useState("");
  const [zroSelectedReason, setZroSelectedReason] = useState(null);
  const [showDaRemarksPanel, setShowDaRemarksPanel] = useState(false);
  const [showApprovalChecklistPanel, setShowApprovalChecklistPanel] = useState(false);

  const isNewConn =
    !isMutation && (
      applicationData?.applicationType?.includes("NEW_") ||
      applicationData?.applicationType === "NEW_WATER_CONNECTION" ||
      businessService?.toUpperCase() === "NEWWS1" ||
      applicationData?.businessService?.toUpperCase() === "NEWWS1" ||
      applicationData?.applicationNo?.includes("WS_AP") ||
      applicationData?.applicationNo?.includes("SW_AP") ||
      (typeof window !== "undefined" && window.location.href.includes("WS_AP"))
    );

  const isMutationWaterConnection = applicationData?.applicationType === "MUTATION_WATER_CONNECTION";

  const isMutationZROState =
    isEmployeeSide &&
    isMutation &&
    (currentWorkflowStatus === "PENDING_APPROVAL_FOR_MUTATION" ||
      workflowDetails?.data?.actionState?.state === "PENDING_APPROVAL_FOR_MUTATION" ||
      workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_APPROVAL_FOR_MUTATION");

  const recommendationLabel = isNewConn
    ? t("I hereby agree with and approve the recommendation for new connection.")
    : t("I hereby agree with and approve the recommendation for mutation.");

  const isDAState =
    currentWorkflowStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    currentWorkflowStatus === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    currentWorkflowStatus === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    currentWorkflowStatus === "WF_PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    currentWorkflowStatus === "PENDING_FOR_DA_VERIFICATION" ||
    currentWorkflowStatus === "WF_PENDING_FOR_DA_VERIFICATION" ||
    String(currentWorkflowStatus).toUpperCase().includes("DEALING_ASSIST") ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_DA_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DA_VERIFICATION" ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("DEALING_ASSIST");

  const isZROState =
    currentWorkflowStatus === "PENDING_FOR_ZRO_APPROVAL" ||
    currentWorkflowStatus === "WF_PENDING_FOR_ZRO_APPROVAL" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_ZRO_APPROVAL" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_ZRO_APPROVAL" ||
    String(currentWorkflowStatus).toUpperCase().includes("ZRO_APPROVAL") ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("ZRO_APPROVAL");

  const isZROPreviewState = isMutationZROState || (isEmployeeSide && isNewConn && isZROState);

  const hasDAVerified = hasDAVerifiedInWorkflow(applicationData, workflowDetails);
  const cameFromCitizenAction = checkCameFromCitizenAction(applicationData, workflowDetails);

  const isJEState =
    currentWorkflowStatus === "PENDING_FOR_JE_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_JE_VERIFICATION" ||
    String(currentWorkflowStatus).toUpperCase().includes("JE_VERIF") ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("JE_VERIF");

  const isEEState =
    currentWorkflowStatus === "PENDING_FOR_EE_APPROVAL" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_EE_APPROVAL" ||
    String(currentWorkflowStatus).toUpperCase().includes("EE_APPROVAL") ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("EE_APPROVAL");

  const isZROFirstTime =
    isNewConn &&
    isZROState &&
    !hasDAVerified &&
    !cameFromCitizenAction;

  const canVerifyDocuments = isEmployeeSide && !isJEState && !isEEState && !isZROFirstTime;

  const isConnectionActivationState =
    currentWorkflowStatus === "PENDING_FOR_CONNECTION_ACTIVATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_CONNECTION_ACTIVATION" ||
    String(currentWorkflowStatus || "").toUpperCase().includes("CONNECTION_ACTIVATION") ||
    String(workflowDetails?.data?.actionState?.state || "").toUpperCase().includes("CONNECTION_ACTIVATION");

  const isMeterVerificationStage =
    isNewConn &&
    (String(currentWorkflowStatus || "").toUpperCase().includes("METER_VERIFICATION") ||
      String(workflowDetails?.data?.actionState?.state || "").toUpperCase().includes("METER_VERIFICATION"));

  const isMeterDocumentItem = (doc) => {
    const titleStr = String(doc?.title || "").toUpperCase();
    const docTypeStr = String(doc?.documentType || "").toUpperCase();
    return (
      titleStr.includes("METER_PHOTO") ||
      titleStr.includes("METER_WARRANTY") ||
      docTypeStr.includes("METER_PHOTO") ||
      docTypeStr.includes("METER_WARRANTY") ||
      docTypeStr.includes("METER")
    );
  };

  const isMeterInstallationStage =
    isNewConn &&
    (String(currentWorkflowStatus || "").toUpperCase().includes("METER_INSTALLATION") ||
      String(workflowDetails?.data?.actionState?.state || "").toUpperCase().includes("METER_INSTALLATION"));

  const isCheckboxDisabled = !isEmployeeSide || isZROState || isConnectionActivationState || isMeterInstallationStage;

  const defaultChecked =
    currentWorkflowStatus === "PENDING_FOR_CONNECTION_ACTIVATION" ||
    (!cameFromCitizenAction && isZROState && hasDAVerified);

  const handleDocCheck = (fileStoreId, checked) => {
    if (!fileStoreId) return;
    setDocCheckedMap((prev) => ({
      ...prev,
      [fileStoreId]: checked,
    }));
  };

  const handleDocVerifyChange = (fileStoreId, payload) => {
    if (!fileStoreId) return;
    setDocVerificationMap((prev) => ({
      ...prev,
      [fileStoreId]: payload,
    }));
  };

  const allRequiredDocsMap = new Map();
  applicationDetails?.applicationDetails?.forEach((detail) => {
    // 1. Section document rows (DJB Employee ID, RWH, STP)
    detail?.values?.forEach((val) => {
      if (val?.isDocumentRow && val?.fileStoreId) {
        allRequiredDocsMap.set(val.fileStoreId, val);
      }
    });
    // 2. Upload Documents from PropertyDocuments
    detail?.additionalDetails?.documents?.forEach((element) => {
      element?.values?.forEach((val) => {
        const isMeter =
          val.title === "WS_METER_PHOTO_UPLOAD_LABEL" ||
          val?.documentType?.includes("METER_PHOTO") ||
          val.title === "WS_METER_WARRANTY_REPORT_INVOICE_LABEL" ||
          val?.documentType?.includes("METER_WARRANTY") ||
          val?.documentType?.includes("METER");
        const isSectionDoc =
          val.title === "WS_DJB_EMPLOYEE_ID" ||
          val?.documentType?.includes("DJB_EMPLOYEE") ||
          val?.documentType?.includes("EMPLOYEE_ID") ||
          val?.documentType?.includes("SEWER") ||
          val?.documentType?.includes("STP") ||
          val?.documentType?.includes("RAIN") ||
          val?.documentType?.includes("HARVEST");
        if (!val.isPhoto && !isMeter && !isSectionDoc && val?.fileStoreId) {
          allRequiredDocsMap.set(val.fileStoreId, val);
        }
      });
    });
  });

  const allRequiredDocs = Array.from(allRequiredDocsMap.values());

  const isDocChecked = (doc) => {
    if (docCheckedMap[doc.fileStoreId] !== undefined) return docCheckedMap[doc.fileStoreId];
    if (docVerificationMap[doc.fileStoreId]?.isVerified !== undefined) {
      return docVerificationMap[doc.fileStoreId].isVerified === true;
    }
    return doc?.isVerified ?? doc?.originalDoc?.isVerified ?? defaultChecked;
  };

  const allDocumentsVerified =
    allRequiredDocs.length === 0 ||
    allRequiredDocs.every((doc) => {
      if (isMeterVerificationStage && !isMeterDocumentItem(doc)) {
        return true;
      }
      const entry = docVerificationMap[doc.fileStoreId];
      if (entry && entry.isVerified !== undefined) {
        if (entry.isVerified === true) return true;
        if (entry.isVerified === false) return String(entry.remark || "").trim().length > 0;
      }
      if (isMutationPendingDA) {
        return false;
      }
      if (isPendingDAStatus && !doc?.isDocumentRow) {
        return false;
      }
      return isDocChecked(doc) === true;
    });

  const hasRecommendationDeclaration = isMutationWaterConnection || isNewConn;
  const isTerminalNewConnStatus = ["CONNECTION_ACTIVATED", "REJECTED", "APPLICATION_REJECTED", "APPROVED"].includes(
    String(currentWorkflowStatus || "").toUpperCase(),
  );
  const isRecommendationStage =
    (isPendingDAStatus && hasRecommendationDeclaration) ||
    (isEmployeeSide && isNewConn && !isZROPreviewState && !isTerminalNewConnStatus);
  const isRecommendationDisabled = (isNewConn && isEEState) || isMeterInstallationStage || isConnectionActivationState;
  const isMutationDeclarationValid =
    !isRecommendationStage ||
    isRecommendationDisabled ||
    mutationRecommendationApproved === true ||
    (mutationRecommendationApproved === false && String(mutationRecommendationRemark || "").trim().length > 0);

  const isDocVerifState =
    isNewConn
      ? isDAState || isMeterVerificationStage || (isZROState && hasDAVerified) || (isZROState && cameFromCitizenAction)
      : [
          "PENDING_FOR_DOCUMENT_VERIFICATION",
          "PENDING_APPROVAL_FOR_MUTATION",
          "PENDING_FOR_ZRO_APPROVAL",
          "PENDING_FOR_CITIZEN_ACTION",
          "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION",
          "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION",
        ].includes(currentWorkflowStatus);

  const finalVerified = (isDocVerifState ? allDocumentsVerified : true) && isMutationDeclarationValid;
  const shouldGateActionBar = isDocVerifState || isRecommendationStage;

  if (typeof window !== "undefined" && isEmployeeSide && shouldGateActionBar) {
    window.isDocumentsVerified = finalVerified;
  }

  const visibleDocIdsKey = allRequiredDocs.map((d) => d.fileStoreId).filter(Boolean).join(",");

  useEffect(() => {
    if (isEmployeeSide && isRecommendationStage) {
      const visibleDocIds = new Set(visibleDocIdsKey ? visibleDocIdsKey.split(",") : []);
      window.daVerificationPayload = {
        ...(isPendingDAStatus
          ? {
              daDocumentVerification: Object.entries(docVerificationMap)
                .filter(([fileStoreId]) => visibleDocIds.has(fileStoreId))
                .map(([fileStoreId, info]) => ({
                  fileStoreId,
                  documentType: info?.documentType || "",
                  title: info?.title || "",
                  isVerified: info?.isVerified,
                  ...(info?.isVerified === false ? { remark: String(info?.remark || "").trim() } : {}),
                })),
            }
          : {}),
        ...(hasRecommendationDeclaration
          ? {
              mutationRecommendationApproved,
              ...(mutationRecommendationApproved === false
                ? { mutationRecommendationRemark: String(mutationRecommendationRemark || "").trim() }
                : {}),
            }
          : {}),
      };
    } else if (typeof window !== "undefined") {
      delete window.daVerificationPayload;
    }
    return () => {
      if (typeof window !== "undefined") {
        delete window.daVerificationPayload;
      }
    };
  }, [isEmployeeSide, isRecommendationStage, isPendingDAStatus, docVerificationMap, visibleDocIdsKey, hasRecommendationDeclaration, mutationRecommendationApproved, mutationRecommendationRemark]);

  useEffect(() => {
    if (isEmployeeSide && shouldGateActionBar) {
      window.isDocumentsVerified = finalVerified;
      window.dispatchEvent(new CustomEvent("DOCUMENTS_VERIFIED", { detail: finalVerified }));
    }
  }, [docCheckedMap, docVerificationMap, mutationRecommendationApproved, mutationRecommendationRemark, finalVerified, isEmployeeSide, shouldGateActionBar]);

  useEffect(() => {
    if (isZROPreviewState) {
      const visibleIds = new Set(visibleDocIdsKey ? visibleDocIdsKey.split(",") : []);
      const zroDaDocs = Object.entries(docVerificationMap)
        .filter(([fileStoreId]) => visibleIds.has(fileStoreId))
        .map(([fileStoreId, info]) => ({ fileStoreId, ...info }));

      const isZroNoValid =
        zroRecommendationApproved === false &&
        Boolean(zroSelectedReason) &&
        Boolean(String(zroRecommendationRemark || "").trim());
      const isZroValid = zroRecommendationApproved === true || isZroNoValid;

      window.zroMutationApproval = zroRecommendationApproved;
      window.zroMutationValid = isZroValid;
      window.zroVerificationPayload = {
        zroRecommendationApproved,
        ...(zroRecommendationApproved === false
          ? {
              zroRecommendationReason: zroSelectedReason || null,
              zroRecommendationRemark: String(zroRecommendationRemark || "").trim(),
            }
          : {}),
      };
      window.zroDaSummary = {
        daDocumentVerification: zroDaDocs,
        mutationRecommendationApproved,
        mutationRecommendationRemark: String(mutationRecommendationRemark || "").trim(),
      };
      window.dispatchEvent(
        new CustomEvent("ZRO_MUTATION_APPROVAL_CHANGED", {
          detail: { approved: zroRecommendationApproved, isValid: isZroValid },
        })
      );
    } else if (typeof window !== "undefined") {
      delete window.zroMutationApproval;
      delete window.zroMutationValid;
      delete window.zroVerificationPayload;
      delete window.zroDaSummary;
    }
    return () => {
      if (typeof window !== "undefined") {
        delete window.zroMutationApproval;
        delete window.zroMutationValid;
        delete window.zroVerificationPayload;
        delete window.zroDaSummary;
      }
    };
  }, [
    isZROPreviewState,
    zroRecommendationApproved,
    zroSelectedReason,
    zroRecommendationRemark,
    docVerificationMap,
    visibleDocIdsKey,
    mutationRecommendationApproved,
    mutationRecommendationRemark,
  ]);

  return (
    <Card className={"employeeCard-override"}>
      {/* For UM-4418 changes */}
      {isInfoLabel ? (
        <InfoDetails
          t={t}
          userType={false}
          infoBannerLabel={"CS_FILE_APPLICATION_INFO_LABEL"}
          infoClickLable={"WS_CLICK_ON_LABEL"}
          infoClickInfoLabel={getClickInfoDetails()}
          infoClickInfoLabel1={getClickInfoDetails1()}
        />
      ) : null}

      {applicationDetails?.applicationDetails?.map((detail, index) => (
        <React.Fragment key={index}>
          <div style={getMainDivStyles()}>
            {detail?.title?.trim() &&
              (index === 0 && !detail.asSectionHeader ? (
                <CardSubHeader style={{ marginBottom: "16px", fontSize: "24px" }}>{t(detail.title)}</CardSubHeader>
              ) : (
                <CardSectionHeader
                  style={
                    index === 0 && checkLocation
                      ? { marginBottom: "16px", fontSize: "24px" }
                      : { marginBottom: "16px", marginTop: "16px", fontSize: "24px" }
                  }
                >
                  {t(detail.title)}
                  {detail?.Component ? <detail.Component /> : null}
                </CardSectionHeader>
              ))}
            {/* TODO, Later will move to classes */}
            {/* Here Render the table for adjustment amount details detail.isTable is true for that table*/}

            {detail?.isTable && (
              <table style={{ tableLayout: "fixed", width: "100%", borderCollapse: "collapse", border: "1px solid black" }}>
                <tr style={{ textAlign: "left" }}>
                  {detail?.headers.map((header, index) => (
                    <th style={{ padding: "10px", paddingLeft: "5px", border: "1px solid black" }} key={index}>
                      {t(header)}
                    </th>
                  ))}
                </tr>

                {detail?.tableRows.map((row, index) => {
                  // if (index === detail?.tableRows.length - 1) {
                  //   return <>
                  //     <hr style={{ width: "1200px", marginTop: "15px" }} className="underline" />
                  //     <tr>
                  //       {row.map(element => <td style={{ textAlign: "left" }}>{t(element)}</td>)}
                  //     </tr>
                  //   </>
                  // }
                  return (
                    <tr key={index}>
                      {row.map((element, idx) =>
                        Array.isArray(element) && element.length > 1 && detail.isMaintenance === true ? (
                          <td style={{ paddingTop: "20px", textAlign: "left", border: "1px solid black", verticalAlign: "middle" }} key={idx}>
                            <div style={{ display: "flex", flexWrap: "nowrap", gap: "5px" }}>
                              {element.map((file, fileIndex) => (
                                // eslint-disable-next-line jsx-a11y/anchor-is-valid
                                <a
                                  key={fileIndex} // Ensure each <a> tag has a unique key
                                  onClick={() => openFilePDF(file.fileStoreId)}
                                  rel="noopener noreferrer"
                                  style={{ marginRight: "5px", display: "inline-block", cursor: "pointer" }}
                                >
                                  <PDFSvg style={{ width: "25px", height: "25px" }} />
                                </a>
                              ))}
                            </div>
                          </td>
                        ) : (
                          <td key={idx} style={{ paddingTop: "20px", textAlign: "left", border: "1px solid black", verticalAlign: "middle" }}>
                            {element && element.editButton === true ? (
                              <span style={{ display: "inline-flex", gap: "10px", alignItems: "center" }}>
                                <Link
                                  to={{
                                    pathname: `/digit-ui/employee/asset/assetservice/maintenance-edit/${applicationNo}`,
                                    state: { data: element.data },
                                  }}
                                >
                                  <button>
                                    {" "}
                                    <EditIcon />{" "}
                                  </button>
                                </Link>
                                {/* <div onClick={() => handleEdit("view", element.data)} style={{ cursor: "pointer" }}>
                                  <ViewsIcon />
                                </div> */}

                                <div key={index} onClick={() => handleViewClick(element.data)} style={{ cursor: "pointer" }}>
                                  <ViewsIcon />
                                </div>

                                {/* <Link to={`/maintenance/view/${row.id}`} style={{ marginRight: "10px" }}>
                                  <DeleteIcon />
                                </Link> */}
                              </span>
                            ) : (
                              t(element)
                            )}
                          </td>
                        )
                      )}
                    </tr>
                  );
                })}
              </table>
            )}
            <StatusTable style={getTableStyles()}>
              {detail?.title &&
                !detail?.title.includes("NOC") &&
                detail?.values?.map((value, index) => {
                  if (value?.isDocumentRow && value?.fileStoreId) {
                    const isChecked = isDocChecked(value);
                    return (
                      <div key={index}>
                        <Row
                          key={t(value.title)}
                          label={t(value.title)}
                          text={
                            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
                              <div
                                onClick={() => openFilePDF(value.fileStoreId)}
                                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
                                title={t("CS_COMMON_VIEW") || "View"}
                              >
                                <ViewsIcon />
                              </div>
                              <div
                                onClick={() => downloadFilePDF(value.fileStoreId, `${value.title || "Document"}.pdf`)}
                                title="Download Document"
                                style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                              </div>
                              {canVerifyDocuments &&
                                (() => {
                                  const isRowDisabled = isCheckboxDisabled || (isMeterVerificationStage && !isMeterDocumentItem(value));
                                  const docEntry = docVerificationMap[value.fileStoreId] || {};
                                  const isVerifiedVal = docEntry.isVerified !== undefined ? docEntry.isVerified : isChecked ? true : undefined;
                                  const remarkVal = docEntry.remark || "";

                                  const updateDocVerify = (nextVerified, nextRemark) => {
                                    value.isVerified = nextVerified === true;
                                    handleDocVerifyChange(value.fileStoreId, {
                                      isVerified: nextVerified,
                                      remark: nextRemark,
                                      documentType: value?.documentType || "",
                                      title: value?.title || "",
                                    });
                                    handleDocCheck(value.fileStoreId, nextVerified === true);
                                  };

                                  return (
                                    <React.Fragment>
                                      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 16px" }}>
                                        <span style={{ fontSize: "14px", color: "#0B0C0C", fontWeight: "500" }}>
                                          {t("The documents submitted by the consumer have been duly verified and matched.")}
                                          <span style={{ color: "#d32f2f", marginLeft: "4px" }}>*</span>
                                        </span>
                                        <div style={{ display: "inline-flex", alignItems: "center", gap: "16px", flexShrink: 0 }}>
                                          <label
                                            style={{
                                              display: "inline-flex",
                                              alignItems: "center",
                                              gap: "6px",
                                              fontSize: "14px",
                                              color: "#0B0C0C",
                                              cursor: isRowDisabled ? "not-allowed" : "pointer",
                                              margin: 0,
                                            }}
                                          >
                                            <input
                                              type="radio"
                                              name={`doc-verify-sec-${value.fileStoreId}`}
                                              disabled={isRowDisabled}
                                              checked={isVerifiedVal === true}
                                              onChange={() => updateDocVerify(true, "")}
                                              style={{
                                                width: "16px",
                                                height: "16px",
                                                accentColor: "#1a67a3",
                                                cursor: isRowDisabled ? "not-allowed" : "pointer",
                                                margin: 0,
                                              }}
                                            />
                                            {t("CORE_COMMON_YES")}
                                          </label>
                                          <label
                                            style={{
                                              display: "inline-flex",
                                              alignItems: "center",
                                              gap: "6px",
                                              fontSize: "14px",
                                              color: "#0B0C0C",
                                              cursor: isRowDisabled ? "not-allowed" : "pointer",
                                              margin: 0,
                                            }}
                                          >
                                            <input
                                              type="radio"
                                              name={`doc-verify-sec-${value.fileStoreId}`}
                                              disabled={isRowDisabled}
                                              checked={isVerifiedVal === false}
                                              onChange={() => updateDocVerify(false, remarkVal)}
                                              style={{
                                                width: "16px",
                                                height: "16px",
                                                accentColor: "#1a67a3",
                                                cursor: isRowDisabled ? "not-allowed" : "pointer",
                                                margin: 0,
                                              }}
                                            />
                                            {t("CORE_COMMON_NO")}
                                          </label>
                                        </div>
                                      </div>
                                      {isVerifiedVal === false && (
                                        <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%", maxWidth: "420px", flexBasis: "100%" }}>
                                          <label style={{ fontSize: "13px", fontWeight: "600", color: "#0B0C0C" }}>
                                            {t("Remark")} <span style={{ color: "#d32f2f" }}>*</span>
                                          </label>
                                          <input
                                            type="text"
                                            disabled={isRowDisabled}
                                            value={remarkVal}
                                            placeholder={t("Enter remark for mismatch / unverified document")}
                                            onChange={(e) => updateDocVerify(false, e.target.value)}
                                            style={{
                                              padding: "8px 10px",
                                              border: "1px solid #d6d6d6",
                                              borderRadius: "4px",
                                              fontSize: "14px",
                                              width: "100%",
                                            }}
                                          />
                                        </div>
                                      )}
                                    </React.Fragment>
                                  );
                                })()}
                            </div>
                          }
                          className="border-none"
                          rowContainerStyle={getRowStyles()}
                        />
                      </div>
                    );
                  }
                  if (value.map === true && value.value !== "N/A") {
                    return (
                      <Row
                        labelStyle={{ wordBreak: "break-all" }}
                        textStyle={{ wordBreak: "break-all" }}
                        key={t(value.title)}
                        label={t(value.title)}
                        text={<img src={t(value.value)} alt="" privacy={value?.privacy} />}
                      />
                    );
                  }
                  if (value?.isLink === true) {
                    return (
                      <Row
                        key={t(value.title)}
                        label={
                          window.location.href.includes("tl") || window.location.href.includes("ws") ? (
                            <div style={{ width: "200%" }}>
                              <Link to={value?.to}>
                                <span className="link" style={{ color: "#a82227" }}>
                                  {t(value?.title)}
                                </span>
                              </Link>
                            </div>
                          ) : isNocLocation || isBPALocation ? (
                            `${t(value.title)}`
                          ) : (
                            t(value.title)
                          )
                        }
                        text={
                          <div>
                            <Link to={value?.to}>
                              <span className="link" style={{ color: "#a82227" }}>
                                {value?.value}
                              </span>
                            </Link>
                          </div>
                        }
                        last={index === detail?.values?.length - 1}
                        caption={value.caption}
                        className="border-none"
                        rowContainerStyle={getRowStyles()}
                        labelStyle={{ wordBreak: "break-all" }}
                        textStyle={{ wordBreak: "break-all" }}
                      />
                    );
                  }
                  return (
                    <div key={index}>
                      {window.location.href.includes("modify") ? (
                        <Row
                          className="border-none"
                          key={`${value.title}`}
                          label={`${t(`${value.title}`)}`}
                          privacy={value?.privacy}
                          text={value?.oldValue ? value?.oldValue : value?.value ? value?.value : ""}
                          labelStyle={{ wordBreak: "break-all" }}
                          textStyle={{ wordBreak: "break-all" }}
                        />
                      ) : (
                        <Row
                          key={t(value.title)}
                          label={t(value.title)}
                          text={
                            value?.isMaskedToggle && value?.unmaskedValue ? (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" }}>
                                <span style={{ whiteSpace: "nowrap" }}>{unmaskedDocRows[`${detail?.title}_${index}`] ? value.unmaskedValue : value.value}</span>
                                <span
                                  onClick={() =>
                                    setUnmaskedDocRows((prev) => ({
                                      ...prev,
                                      [`${detail?.title}_${index}`]: !prev[`${detail?.title}_${index}`],
                                    }))
                                  }
                                  title={unmaskedDocRows[`${detail?.title}_${index}`] ? "Hide" : "Show"}
                                  style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", color: "#505A5F", flexShrink: 0 }}
                                >
                                  {unmaskedDocRows[`${detail?.title}_${index}`] ? (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                      <circle cx="12" cy="12" r="3"></circle>
                                    </svg>
                                  ) : (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                      <line x1="1" y1="1" x2="23" y2="23"></line>
                                    </svg>
                                  )}
                                </span>
                              </span>
                            ) : (
                              getTextValue(value)
                            )
                          }
                          last={index === detail?.values?.length - 1}
                          caption={value.caption}
                          className="border-none" // privacy object set to the Row Component
                          privacy={value?.privacy}
                          // TODO, Later will move to classes
                          rowContainerStyle={getRowStyles()}
                          // labelStyle={{wordBreak: "break-all"}}
                          // textStyle={{wordBreak: "break-all"}}
                          labelStyle={{
                            wordBreak: "break-all",
                            fontWeight: value.isBold ? "bold" : "normal",
                            fontStyle: value.isBold ? "italic" : "normal",
                          }}
                          textStyle={{
                            wordBreak: "break-all",
                            fontWeight: value.isBold ? "bold" : "normal",
                            fontStyle: value.isBold ? "italic" : "normal",
                          }}
                        />
                      )}
                      {value.title === "PT_TOTAL_DUES" ? <ArrearSummary bill={fetchBillData.Bill?.[0]} /> : ""}
                    </div>
                  );
                })}
            </StatusTable>
          </div>
          {detail?.belowComponent && <detail.belowComponent />}
          {detail?.additionalDetails?.inspectionReport && (
            <ScruntinyDetails scrutinyDetails={detail?.additionalDetails} paymentsList={paymentsList} />
          )}
          {applicationDetails?.applicationData?.additionalDetails?.fieldinspection_pending?.length > 0 && detail?.additionalDetails?.fiReport && (
            <InspectionReport fiReport={applicationDetails?.applicationData?.additionalDetails?.fieldinspection_pending} />
          )}
          {/* {detail?.additionalDetails?.FIdocuments && detail?.additionalDetails?.values?.map((doc,index) => (
            <div key={index}>
            {doc.isNotDuplicate && <div> 
             <StatusTable>
             <Row label={t(doc?.documentType)}></Row>
             <OBPSDocument value={detail?.additionalDetails?.values} Code={doc?.documentType} index={index}/> 
             <hr style={{color:"#cccccc",backgroundColor:"#cccccc",height:"2px",marginTop:"20px",marginBottom:"20px"}}/>
             </StatusTable>
             </div>}
             </div>
          )) } */}
          {detail?.additionalDetails?.floors && <PropertyFloors floors={detail?.additionalDetails?.floors} />}
          {detail?.additionalDetails?.units && <TLTradeUnits units={detail?.additionalDetails?.units} />}
          {detail?.additionalDetails?.accessories && <TLTradeAccessories units={detail?.additionalDetails?.accessories} />}
          {detail?.additionalDetails?.permissions && workflowDetails?.data?.nextActions?.length > 0 && (
            <PermissionCheck applicationData={applicationDetails?.applicationData} t={t} permissions={detail?.additionalDetails?.permissions} />
          )}
          {detail?.additionalDetails?.obpsDocuments && (
            <BPADocuments
              t={t}
              applicationData={applicationDetails?.applicationData}
              docs={detail.additionalDetails.obpsDocuments}
              bpaActionsDetails={workflowDetails}
            />
          )}
          {detail?.additionalDetails?.noc && (
            <NOCDocuments
              t={t}
              isNoc={true}
              NOCdata={detail.values}
              applicationData={applicationDetails?.applicationData}
              docs={detail.additionalDetails.noc}
              noc={detail.additionalDetails?.data}
              bpaActionsDetails={workflowDetails}
            />
          )}
          {detail?.additionalDetails?.scruntinyDetails && <ScruntinyDetails scrutinyDetails={detail?.additionalDetails} />}
          {detail?.additionalDetails?.buildingExtractionDetails && <ScruntinyDetails scrutinyDetails={detail?.additionalDetails} />}
          {detail?.additionalDetails?.subOccupancyTableDetails && (
            <SubOccupancyTable edcrDetails={detail?.additionalDetails} applicationData={applicationDetails?.applicationData} />
          )}
          {!isDisconnectionExecuted && detail?.additionalDetails?.documentsWithUrl && <DocumentsPreview documents={detail?.additionalDetails?.documentsWithUrl} />}
          {!isDisconnectionExecuted && detail?.additionalDetails?.documents && index === documentsDetailIndex && (
            <React.Fragment>
              <PropertyDocuments
                documents={detail?.additionalDetails?.documents}
                applicationStatus={currentWorkflowStatus}
                applicationData={applicationData}
                businessService={businessService}
                workflowDetails={workflowDetails}
                docCheckedMap={docCheckedMap}
                onDocCheck={handleDocCheck}
                parentHandlesVerification={true}
                docVerificationMap={docVerificationMap}
                onDocVerifyChange={handleDocVerifyChange}
                isPendingDAStatus={isPendingDAStatus}
              />
              {isRecommendationStage && (
                <div
                  style={{
                    marginTop: "16px",
                    padding: "16px",
                    backgroundColor: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <div style={{ fontSize: "14px", fontWeight: "600", color: "#0B0C0C" }}>
                    {recommendationLabel}
                    <span style={{ color: "#d32f2f", marginLeft: "4px" }}>*</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px", color: "#0B0C0C", cursor: isRecommendationDisabled ? "not-allowed" : "pointer", margin: 0 }}>
                      <input
                        type="radio"
                        name="mutation-recommendation-approval"
                        disabled={isRecommendationDisabled}
                        checked={mutationRecommendationApproved === true}
                        onChange={() => {
                          setMutationRecommendationApproved(true);
                          setMutationRecommendationRemark("");
                        }}
                        style={{ width: "16px", height: "16px", accentColor: "#1a67a3", cursor: isRecommendationDisabled ? "not-allowed" : "pointer" }}
                      />
                      {t("CORE_COMMON_YES")}
                    </label>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px", color: "#0B0C0C", cursor: isRecommendationDisabled ? "not-allowed" : "pointer", margin: 0 }}>
                      <input
                        type="radio"
                        name="mutation-recommendation-approval"
                        disabled={isRecommendationDisabled}
                        checked={mutationRecommendationApproved === false}
                        onChange={() => setMutationRecommendationApproved(false)}
                        style={{ width: "16px", height: "16px", accentColor: "#1a67a3", cursor: isRecommendationDisabled ? "not-allowed" : "pointer" }}
                      />
                      {t("CORE_COMMON_NO")}
                    </label>
                  </div>
                  {mutationRecommendationApproved === false && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%", maxWidth: "420px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600", color: "#0B0C0C" }}>
                        {t("Rejection Remark")} <span style={{ color: "#d32f2f" }}>*</span>
                      </label>
                      <input
                        type="text"
                        disabled={isRecommendationDisabled}
                        value={mutationRecommendationRemark}
                        placeholder={t("Enter rejection remark")}
                        onChange={(e) => setMutationRecommendationRemark(e.target.value)}
                        style={{
                          padding: "8px 10px",
                          fontSize: "13px",
                          border: String(mutationRecommendationRemark || "").trim() ? "1px solid #cbd5e1" : "1px solid #d32f2f",
                          borderRadius: "4px",
                          outline: "none",
                          width: "100%",
                          ...(isRecommendationDisabled ? { backgroundColor: "#f1f5f9", cursor: "not-allowed" } : {}),
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
              {(isZROPreviewState || (isEmployeeSide && isNewConn && !isPendingDAStatus && !isJEState && !(isEEState && !hasDAVerified))) &&
                (() => {
                  const visibleIds = new Set(allRequiredDocs.map((d) => d.fileStoreId).filter(Boolean));
                  const zroDaDocs = Object.entries(docVerificationMap)
                    .filter(([fileStoreId]) => visibleIds.has(fileStoreId))
                    .map(([fileStoreId, info]) => ({ fileStoreId, ...info }));
                  const hasDaDecl = mutationRecommendationApproved === true || mutationRecommendationApproved === false;
                  if (zroDaDocs.length === 0 && !hasDaDecl) return null;

                  const verifiedCount = zroDaDocs.filter((d) => d.isVerified === true).length;
                  const unverifiedCount = zroDaDocs.filter((d) => d.isVerified === false).length;
                  const formatDocLabel = (doc) => {
                    if (doc?.documentType) {
                      return String(doc.documentType)
                        .split(".")
                        .pop()
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (c) => c.toUpperCase());
                    }
                    return doc?.title ? t(doc.title) : t("Document");
                  };

                  return (
                    <div
                      style={{
                        marginTop: "16px",
                        border: "1px solid #cbd5e1",
                        borderLeft: "4px solid #00497e",
                        borderRadius: "6px",
                        backgroundColor: "#f8fafc",
                        overflow: "hidden",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setShowDaRemarksPanel((prev) => !prev)}
                        style={{
                          width: "100%",
                          padding: "12px 16px",
                          backgroundColor: "#f1f5f9",
                          border: "none",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "12px",
                          flexWrap: "wrap",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "14px", fontWeight: "700", color: "#00497e" }}>
                            {t("Dealing Assistant Verification & Remarks")}
                          </span>
                          {zroDaDocs.length > 0 && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: "700",
                                backgroundColor: unverifiedCount > 0 ? "#fee2e2" : "#dcfce7",
                                color: unverifiedCount > 0 ? "#991b1b" : "#166534",
                                border: unverifiedCount > 0 ? "1px solid #fca5a5" : "1px solid #86efac",
                              }}
                            >
                              {`${verifiedCount}/${zroDaDocs.length} Verified`}
                            </span>
                          )}
                          {hasDaDecl && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: "700",
                                backgroundColor: mutationRecommendationApproved ? "#dcfce7" : "#fee2e2",
                                color: mutationRecommendationApproved ? "#166534" : "#991b1b",
                                border: mutationRecommendationApproved ? "1px solid #86efac" : "1px solid #fca5a5",
                              }}
                            >
                              {mutationRecommendationApproved ? t("Recommended") : t("Not Recommended")}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: "13px", fontWeight: "600", color: "#00497e", whiteSpace: "nowrap" }}>
                          {showDaRemarksPanel ? `${t("Hide")} ▲` : `${t("View Remarks")} ▼`}
                        </span>
                      </button>

                      {showDaRemarksPanel && (
                        <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: "10px", borderTop: "1px solid #cbd5e1" }}>
                          {zroDaDocs.map((doc, idx) => {
                            const isYes = doc?.isVerified === true;
                            return (
                              <div
                                key={doc?.fileStoreId || idx}
                                style={{
                                  padding: "10px 12px",
                                  backgroundColor: "#ffffff",
                                  border: "1px solid #e2e8f0",
                                  borderRadius: "4px",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "4px",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                                  <span style={{ fontSize: "13px", fontWeight: "600", color: "#0B0C0C", flex: "1", minWidth: "200px" }}>
                                    {t(`The ${formatDocLabel(doc)} submitted by the consumer have been duly verified and matched`)}
                                  </span>
                                  <span
                                    style={{
                                      padding: "2px 10px",
                                      borderRadius: "999px",
                                      fontSize: "12px",
                                      fontWeight: "700",
                                      backgroundColor: isYes ? "#dcfce7" : "#fee2e2",
                                      color: isYes ? "#166534" : "#991b1b",
                                      border: isYes ? "1px solid #86efac" : "1px solid #fca5a5",
                                      flexShrink: 0,
                                    }}
                                  >
                                    {isYes ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                                  </span>
                                </div>
                                {!isYes && doc?.remark && (
                                  <div style={{ fontSize: "12px", color: "#505a5f" }}>
                                    <strong style={{ color: "#0B0C0C" }}>{t("Remark")}:</strong> {doc.remark}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {hasDaDecl && (
                            <div
                              style={{
                                padding: "10px 12px",
                                backgroundColor: "#ffffff",
                                border: "1px solid #e2e8f0",
                                borderRadius: "4px",
                                display: "flex",
                                flexDirection: "column",
                                gap: "4px",
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                                <span style={{ fontSize: "13px", fontWeight: "600", color: "#0B0C0C", flex: "1", minWidth: "200px" }}>
                                  {recommendationLabel}
                                </span>
                                <span
                                  style={{
                                    padding: "2px 10px",
                                    borderRadius: "999px",
                                    fontSize: "12px",
                                    fontWeight: "700",
                                    backgroundColor: mutationRecommendationApproved ? "#dcfce7" : "#fee2e2",
                                    color: mutationRecommendationApproved ? "#166534" : "#991b1b",
                                    border: mutationRecommendationApproved ? "1px solid #86efac" : "1px solid #fca5a5",
                                    flexShrink: 0,
                                  }}
                                >
                                  {mutationRecommendationApproved ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                                </span>
                              </div>
                              {mutationRecommendationApproved === false && mutationRecommendationRemark && (
                                <div style={{ fontSize: "12px", color: "#505a5f" }}>
                                  <strong style={{ color: "#0B0C0C" }}>{t("Rejection Remark")}:</strong> {mutationRecommendationRemark}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              {isZROPreviewState && (
                <div
                  style={{
                    marginTop: "16px",
                    padding: "16px",
                    backgroundColor: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <div style={{ fontSize: "14px", fontWeight: "600", color: "#0B0C0C" }}>
                    {recommendationLabel}
                    <span style={{ color: "#d32f2f", marginLeft: "4px" }}>*</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px", color: "#0B0C0C", cursor: "pointer", margin: 0 }}>
                      <input
                        type="radio"
                        name="zro-mutation-recommendation-approval"
                        checked={zroRecommendationApproved === true}
                        onChange={() => {
                          setZroRecommendationApproved(true);
                          setZroSelectedReason(null);
                          setZroRecommendationRemark("");
                        }}
                        style={{ width: "16px", height: "16px", accentColor: "#1a67a3", cursor: "pointer" }}
                      />
                      {t("CORE_COMMON_YES")}
                    </label>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px", color: "#0B0C0C", cursor: "pointer", margin: 0 }}>
                      <input
                        type="radio"
                        name="zro-mutation-recommendation-approval"
                        checked={zroRecommendationApproved === false}
                        onChange={() => setZroRecommendationApproved(false)}
                        style={{ width: "16px", height: "16px", accentColor: "#1a67a3", cursor: "pointer" }}
                      />
                      {t("CORE_COMMON_NO")}
                    </label>
                  </div>
                  {zroRecommendationApproved === false && (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: typeof window !== "undefined" && window.innerWidth < 768 ? "1fr" : "1fr 1fr",
                        gap: "16px",
                        alignItems: "start",
                        width: "100%",
                        marginTop: "4px",
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
                        <label style={{ fontSize: "13px", fontWeight: "600", color: "#0B0C0C" }}>
                          {t("WF_REASON_LABEL") !== "WF_REASON_LABEL" ? t("WF_REASON_LABEL") : t("Reason")}{" "}
                          <span style={{ color: "#d32f2f" }}>*</span>
                        </label>
                        <Dropdown
                          option={MUTATION_REJECTION_REASON_OPTIONS}
                          autoComplete="off"
                          optionKey="name"
                          id="zroMutationActionReason"
                          select={(val) => setZroSelectedReason(val)}
                          selected={zroSelectedReason}
                          t={t}
                          placeholder={t("WF_SELECT_REASON_PLACEHOLDER") || "Select Reason"}
                          style={{ width: "100%", marginBottom: 0 }}
                        />
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
                        <label style={{ fontSize: "13px", fontWeight: "600", color: "#0B0C0C" }}>
                          {t("Rejection Remark")} <span style={{ color: "#d32f2f" }}>*</span>
                        </label>
                        <input
                          type="text"
                          value={zroRecommendationRemark}
                          placeholder={t("Enter rejection remark")}
                          onChange={(e) => setZroRecommendationRemark(e.target.value)}
                          style={{
                            height: "40px",
                            padding: "8px 12px",
                            fontSize: "14px",
                            boxSizing: "border-box",
                            border: String(zroRecommendationRemark || "").trim() ? "1px solid #cbd5e1" : "1px solid #d32f2f",
                            borderRadius: "4px",
                            outline: "none",
                            width: "100%",
                            backgroundColor: "#ffffff",
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </React.Fragment>
          )}
          {!isDisconnectionExecuted &&
            detail?.additionalDetails?.documents &&
            !applicationData?.applicationType?.includes("MUTATION") &&
            !businessService?.includes("MUTATION") &&
            !(
              (applicationData?.applicationType?.includes("NEW_") ||
                applicationData?.applicationType === "NEW_WATER_CONNECTION" ||
                businessService?.toUpperCase() === "NEWWS1" ||
                applicationData?.businessService?.toUpperCase() === "NEWWS1" ||
                applicationData?.applicationNo?.includes("WS_AP") ||
                applicationData?.applicationNo?.includes("SW_AP") ||
                (typeof window !== "undefined" && window.location.href.includes("WS_AP"))) &&
              !(
                applicationData?.applicationStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
                applicationData?.applicationStatus === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
                applicationData?.applicationStatus === "PENDING_FOR_DA_VERIFICATION" ||
                workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
                workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
                workflowDetails?.data?.actionState?.state === "PENDING_FOR_DA_VERIFICATION" ||
                workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
                workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
                workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_FOR_DA_VERIFICATION" ||
                ((applicationData?.applicationStatus === "PENDING_FOR_ZRO_APPROVAL" ||
                  workflowDetails?.data?.actionState?.state === "PENDING_FOR_ZRO_APPROVAL" ||
                  workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_FOR_ZRO_APPROVAL") &&
                  hasDAVerifiedInWorkflow(applicationData, workflowDetails) &&
                  !applicationData?.additionalDetails?.isDueVerificationRemoved &&
                  applicationData?.additionalDetails?.hasDueVerification !== false &&
                  (
                    (Array.isArray(applicationData?.dueVerification) && applicationData.dueVerification.length > 0) ||
                    (Array.isArray(applicationData?.additionalDetails?.dueVerification) && applicationData.additionalDetails.dueVerification.length > 0)
                  ))
              )
            ) &&
            (
              [
                "PENDING_FOR_FIELD_INSPECTION",
                "PENDING_APPROVAL_FOR_CONNECTION",
                "PENDING_FOR_CONNECTION_ACTIVATION",
                "PENDING_FOR_RECONNECTION",
                "PENDING_FOR_DUE_VERIFICATION",
                "PENDING_FOR_BILLING_CLERK_REVIEW",
                "PENDING_FOR_ASO_APPROVAL",
                "PENDING_FOR_ZRO_APPROVAL",
                "PENDING_FOR_AE_APPROVAL",
                "PENDING_FOR_FINAL_PAYMENT",
                "CONNECTION_ACTIVATED",
                "PENDING_FOR_CONNECTION_ACTIVATION",
                "PENDING_FOR_CITIZEN_ACTION",
                "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION",
                "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION",
                "PENDING_FOR_DA_VERIFICATION",
                "PENDING_FOR_JE_VERIFICATION",
              ].includes(applicationData?.applicationStatus) ||
              (applicationData?.dueVerification && applicationData.dueVerification.length > 0) ||
              (applicationData?.additionalDetails?.dueVerification && applicationData.additionalDetails.dueVerification.length > 0)
            ) && <DueVerification applicationData={applicationData} workflowDetails={workflowDetails} />}
          {detail?.additionalDetails?.taxHeadEstimatesCalculation && (
            <PropertyEstimates taxHeadEstimatesCalculation={detail?.additionalDetails?.taxHeadEstimatesCalculation} />
          )}
          {detail?.isWaterConnectionDetails && <WSAdditonalDetails wsAdditionalDetails={detail} oldValue={oldValue} />}
          {/* {detail?.isLabelShow ? <WSInfoLabel t={t} /> : null} */}
          {detail?.additionalDetails?.redirectUrl && (
            <Link to={detail?.additionalDetails?.redirectUrl?.url}>
              <span className="add-details-link hover-button">{detail?.additionalDetails?.redirectUrl?.title}</span>
            </Link>
          )}
          {detail?.additionalDetails?.estimationDetails && (
            <WSFeeEstimation
              wsAdditionalDetails={detail}
              workflowDetails={workflowDetails}
              onlyReconnectionFee={
                detail?.additionalDetails?.onlyReconnectionFee ||
                ((applicationData?.applicationType?.includes("RECONNECT") ||
                  businessService?.includes("Reconnection") ||
                  applicationData?.applicationNo?.includes("RC")) &&
                  ["PENDING_FOR_PAYMENT", "PENDING_APPROVAL_FOR_RECONNECTION", "PENDING_FOR_RECONNECTION_EXECUTION", "CONNECTION_ACTIVATED"].includes(
                    applicationData?.applicationStatus
                  ))
              }
            />
          )}
          {detail?.additionalDetails?.estimationDetails &&
            !detail?.additionalDetails?.onlyReconnectionFee &&
            !(
              (applicationData?.applicationType?.includes("RECONNECT") ||
                businessService?.includes("Reconnection") ||
                applicationData?.applicationNo?.includes("RC")) &&
              ["PENDING_FOR_PAYMENT", "PENDING_APPROVAL_FOR_RECONNECTION", "PENDING_FOR_RECONNECTION_EXECUTION", "CONNECTION_ACTIVATED"].includes(
                applicationData?.applicationStatus
              )
            ) && <ViewBreakup wsAdditionalDetails={detail} workflowDetails={workflowDetails} />}
        </React.Fragment>
      ))}
      {showApprovalChecklist &&
        (isNewConn && !isJEState && !isEEState ? (
          <div
            style={{
              marginTop: "16px",
              border: "1px solid #cbd5e1",
              borderLeft: "4px solid #00497e",
              borderRadius: "6px",
              backgroundColor: "#f8fafc",
              overflow: "hidden",
            }}
          >
            <button
              type="button"
              onClick={() => setShowApprovalChecklistPanel((prev) => !prev)}
              style={{
                width: "100%",
                padding: "12px 16px",
                backgroundColor: "#f1f5f9",
                border: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <span style={{ fontSize: "14px", fontWeight: "700", color: "#00497e" }}>
                {t("Approval Checklist")}
              </span>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#00497e", whiteSpace: "nowrap" }}>
                {showApprovalChecklistPanel ? `${t("Hide")} ▲` : `${t("View Checklist")} ▼`}
              </span>
            </button>
            {showApprovalChecklistPanel && (
              <div style={{ padding: "0px 10px", borderTop: "1px solid #cbd5e1", backgroundColor: "#ffffff" }}>
                <WSApprovalChecklist
                  applicationData={applicationData}
                  workflowDetails={workflowDetails}
                  showApprovalChecklist={showApprovalChecklist}
                  values={approvalChecklist}
                  onChange={onApprovalChecklistChange}
                  isReadOnly={isApprovalChecklistReadOnly}
                />
              </div>
            )}
          </div>
        ) : (
          <WSApprovalChecklist
            applicationData={applicationData}
            workflowDetails={workflowDetails}
            showApprovalChecklist={showApprovalChecklist}
            values={approvalChecklist}
            onChange={onApprovalChecklistChange}
            isReadOnly={isApprovalChecklistReadOnly}
          />
        ))}
      {showTimeLine && workflowDetails?.data?.timeline?.length > 0 && (
        <React.Fragment>
          <BreakLine />
          {(workflowDetails?.isLoading || isDataLoading) && <Loader />}
          {!workflowDetails?.isLoading && !isDataLoading && (
            <Fragment>
              <div id="timeline">
                <CardSectionHeader style={{ marginBottom: "16px", marginTop: "32px" }}>
                  {t("ES_APPLICATION_DETAILS_APPLICATION_TIMELINE")}
                </CardSectionHeader>
                {workflowDetails?.data?.timeline && workflowDetails?.data?.timeline?.length === 1 ? (
                  <CheckPoint
                    isCompleted={true}
                    label={t(`${timelineStatusPrefix}${workflowDetails?.data?.timeline[0]?.state}`)}
                    customChild={getTimelineCaptions(workflowDetails?.data?.timeline[0], 0, workflowDetails?.data?.timeline)}
                  />
                ) : (
                  <ConnectingCheckPoints>
                    {workflowDetails?.data?.timeline &&
                      workflowDetails?.data?.timeline
                        .slice(0, showAllTimeline ? workflowDetails?.data.timeline.length : 2)
                        .map((checkpoint, index, arr) => {
                          let timelineStatusPostfix = "";
                          if (window.location.href.includes("/obps/")) {
                            if (
                              workflowDetails?.data?.timeline[index - 1]?.state?.includes("BACK_FROM") ||
                              workflowDetails?.data?.timeline[index - 1]?.state?.includes("SEND_TO_CITIZEN")
                            )
                              timelineStatusPostfix = `_NOT_DONE`;
                            else if (checkpoint?.performedAction === "SEND_TO_ARCHITECT") timelineStatusPostfix = `_BY_ARCHITECT_DONE`;
                            else timelineStatusPostfix = index === 0 ? "" : `_DONE`;
                          }

                          return (
                            <React.Fragment key={index}>
                              <CheckPoint
                                keyValue={index}
                                isCompleted={index === 0}
                                info={checkpoint.comment}
                                label={t(
                                  `${timelineStatusPrefix}${
                                    checkpoint?.performedAction === "REOPEN" ? checkpoint?.performedAction : checkpoint?.[statusAttribute]
                                  }${timelineStatusPostfix}`
                                )}
                                customChild={getTimelineCaptions(checkpoint, index, workflowDetails?.data?.timeline)}
                              />
                            </React.Fragment>
                          );
                        })}
                  </ConnectingCheckPoints>
                )}
                {workflowDetails?.data?.timeline?.length > 2 && (
                  <LinkButton label={showAllTimeline ? t("COLLAPSE") : t("VIEW_TIMELINE")} onClick={toggleTimeline}></LinkButton>
                )}
              </div>
            </Fragment>
          )}
        </React.Fragment>
      )}
      <div>
        {showPopup && (
          <RenewPopup
            t={t}
            closeModal={() => setRnewButton(false)} // Close modal when "BACK" is clicked
            actionCancelOnSubmit={() => setRnewButton(false)} // Close modal when "BACK" is clicked
            application={application}
          />
        )}
      </div>
    </Card>
  );
}

export default ApplicationDetailsContent;