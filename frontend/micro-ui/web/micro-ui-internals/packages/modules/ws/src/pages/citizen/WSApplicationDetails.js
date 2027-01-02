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
  CardHeader,
  SubmitBar,
  GenericFileIcon,
  Modal,
  PDFSvg,
  Toast,
} from "@djb25/digit-ui-react-components";
import React, { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
//import PropertyDocument from "../../pageComponents/PropertyDocument";
import WSWFApplicationTimeline from "../../pageComponents/WSWFApplicationTimeline";
import WSDocument from "../../pageComponents/WSDocument";
import getPDFData from "../../utils/getWSAcknowledgementData";
import getDisconnectPDFData from "../../utils/getWSDisconnectionApplicationForm";
import { convertEpochToDateDMY, getFiles } from "../../utils";
import { stringReplaceAll, convertEpochToDate } from "../../utils";
import WSInfoLabel from "../../pageComponents/WSInfoLabel";
import { getAddress, formatPropertyAddress, getServiceTypeDisplay } from "../../utils";
import DisconnectionAppointmentModal from "../../components/DisconnectionAppointmentModal";
import ConnectionAppointmentModal from "../../components/ConnectionAppointmentModal";
import _ from "lodash";
import WSFeeEstimation from "../../../../templates/ApplicationDetails/components/WSFeeEstimation";
import ViewBreakup from "../../../../templates/ApplicationDetails/components/ViewBreakup";

const checkForNA = (value) => {
  return value ? value : "CS_NA";
};

const isBulkConnection = (app) => {
  const usage = app?.additionalDetails?.WaterConnectionUsageType;
  const usageVal = typeof usage === "string" ? usage : usage?.code || usage?.value || usage?.name;
  return String(usageVal || "").toUpperCase() === "BULK";
};

const maskDocNumber = (val) => {
  if (!val || val === "NA") return val || "";
  const str = String(val).trim();
  if (!str || str === "NA") return str;
  if (str.length <= 4) return str;
  return "*".repeat(str.length - 4) + str.slice(-4);
};

const isInvalidDocNum = (val, doc) => {
  if (!val || typeof val !== "string") return true;
  const trimmed = val.trim();
  if (!trimmed || trimmed === "NA" || trimmed === "N/A") return true;
  const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  if (uuidRegex.test(trimmed)) return true;
  if (/^[0-9a-fA-F]{32}$/.test(trimmed)) return true;
  if (doc?.fileStoreId && trimmed === String(doc.fileStoreId).trim()) return true;
  if (doc?.id && trimmed === String(doc.id).trim()) return true;
  if (doc?.documentId && trimmed === String(doc.documentId).trim()) return true;
  return false;
};

const getCleanDocNumber = (candidates, doc) => {
  for (const c of candidates) {
    if (c && !isInvalidDocNum(String(c), doc)) {
      return String(c).trim();
    }
  }
  return "NA";
};

const WSApplicationDetails = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const menuRef = useRef();
  const user = Digit.UserService.getUser();
  const userMobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber;
  const tenantId = Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code || user?.info?.permanentCity || Digit.ULBService.getCurrentTenantId();
  // const stateCode = Digit.ULBService.getStateId();
  const [showOptions, setShowOptions] = useState(false);
  const [viewTimeline, setViewTimeline] = useState(false);
  const [showDocModal, setShowDocModal] = useState(false);
  const [docFileUrl, setDocFileUrl] = useState(null);
  const [docFileType, setDocFileType] = useState("image");
  const [unmaskedDocNums, setUnmaskedDocNums] = useState({});

  const handleViewEmployeeDoc = async (fileStoreId) => {
    if (!fileStoreId) return;
    try {
      const response = await Digit.UploadServices.Filefetch([fileStoreId], tenantId?.split(".")[0] || Digit.ULBService.getStateId());
      let rawUrl = response?.data?.fileStoreIds?.[0]?.url || response?.data?.[fileStoreId] || "";
      let fileURL = "";
      if (rawUrl && typeof rawUrl === "string") {
        const linkList = rawUrl.split(",");
        linkList.forEach((link) => {
          const trimmed = link ? link.trim() : "";
          if (trimmed && !trimmed.includes("large") && !trimmed.includes("medium") && !trimmed.includes("small")) {
            fileURL = trimmed;
          }
        });
        if (!fileURL && linkList[0]) {
          fileURL = linkList[0].trim();
        }
      }
      if (fileURL) {
        setDocFileUrl(fileURL);
        const lowerUrl = fileURL.toLowerCase();
        if (lowerUrl.includes(".pdf")) {
          setDocFileType("pdf");
        } else {
          setDocFileType("image");
        }
        setShowDocModal(true);
        return;
      }
    } catch (e) {
      console.warn("Filefetch failed, falling back to FileFetchbyid", e);
    }

    try {
      const res = await Digit.UploadServices.FileFetchbyid(fileStoreId, Digit.ULBService.getStateId());
      if (res?.data) {
        const blob =
          res.data instanceof Blob
            ? res.data
            : new Blob([res.data], { type: res.headers?.["content-type"] || res.headers?.["Content-Type"] || "image/jpeg" });
        const fileURL = URL.createObjectURL(blob);
        setDocFileUrl(fileURL);
        const contentType = res.headers?.["content-type"] || res.headers?.["Content-Type"] || "";
        if (contentType.toLowerCase().includes("pdf")) {
          setDocFileType("pdf");
        } else {
          setDocFileType("image");
        }
        setShowDocModal(true);
      }
    } catch (err) {
      console.error("Failed to fetch file URL via FileFetchbyid", err);
    }
  };
  const applicationNobyData = window.location.href.includes("SW_")
    ? window.location.href.substring(window.location.href.indexOf("SW_"))
    : window.location.href.substring(window.location.href.indexOf("WS_"));
  //const { acknowledgementIds } = useParams();

  let filter1 = { tenantId: tenantId, applicationNumber: applicationNobyData };
  const { isLoading, isError, error, data, revalidate } = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: filter1, BusinessService: applicationNobyData?.includes("SW") ? "SW" : "WS" },
    { filters: filter1, privacy: Digit.Utils.getPrivacyObject() },
  );
  const [showDisconnectionModal, setShowDisconnectionModal] = useState(false);
  const [showConnectionModal, setShowConnectionModal] = useState(false);
  const [appointmentToast, setAppointmentToast] = useState(null);
  const [localAppointment, setLocalAppointment] = useState(null);
  const [localConnectionAppointment, setLocalConnectionAppointment] = useState(null);
  const [showWorkflowRemarks, setShowWorkflowRemarks] = useState(false);
  const [showApprovalChecklist, setShowApprovalChecklist] = useState(false);

  const closeModal = () => {
    setShowOptions(false);
  };
  Digit.Hooks.useClickOutside(menuRef, closeModal, showOptions);

  const appObj = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
  const rawAppPrefix = appObj?.applicationNo?.split("_")?.[0];
  const isSWApp = rawAppPrefix === "SW" || appObj?.applicationNo?.includes("SW");
  const isModifyApp = appObj?.applicationType?.includes("MODIFY");
  const isDisconnectApp = appObj?.applicationType?.includes("DISCONNECT");
  const isReconnectApp = appObj?.applicationType?.includes("RECONNECT");
  const defaultWfBusinessService = isSWApp
    ? isModifyApp
      ? "ModifySWConnection"
      : isDisconnectApp
        ? "DisconnectSWConnection"
        : isReconnectApp
          ? "SWReconnection"
          : "NewSW1"
    : isModifyApp
      ? "ModifyWSConnection"
      : isDisconnectApp
        ? "DisconnectWSConnection"
        : isReconnectApp
          ? "WSReconnection"
          : "NewWS1";
  const wfBusinessService = appObj?.processInstance?.businessService || defaultWfBusinessService;
  const { data: wfDetailsData } = Digit.Hooks.useWorkflowDetails({
    tenantId: appObj?.tenantId,
    id: appObj?.applicationNo,
    moduleCode: wfBusinessService,
    config: { enabled: Boolean(appObj?.applicationNo) },
  });

  const citizenWorkflowRemarks = React.useMemo(() => {
    const isNewConnOnly =
      !isDisconnectApp &&
      !isModifyApp &&
      !isReconnectApp &&
      !appObj?.applicationType?.includes("MUTATION") &&
      !appObj?.applicationNo?.includes("MUT");
    if (!isNewConnOnly) return [];
    const timeline = wfDetailsData?.timeline;
    if (!Array.isArray(timeline)) return [];
    const COMPLETED_MAP = {
      INITIATED: "Application Initiated",
      PENDING_FOR_PAYMENT: "Payment Done Successfully",
      PENDING_PAYMENT: "Payment Done Successfully",
      PENDING_FOR_JE_VERIFICATION: "JE Verification Completed",
      PENDING_FOR_DOCUMENT_VERIFICATION: "Document Verification Completed",
      PENDING_FOR_FIELD_INSPECTOR: "Field Inspection Completed",
      PENDING_FOR_FIELD_INSPECTION: "Field Inspection Completed",
      PENDING_FOR_APPROVAL: "Approval Completed",
      PENDING_FOR_METER_INSTALLATION: "Meter Details Submitted",
      PENDING_FOR_CONNECTION_ACTIVATION: "Connection Activated",
      PENDING_FOR_DISCONNECTION_EXECUTION: "Disconnection Executed",
      PENDING_FOR_CITIZEN_ACTION: "Citizen Action Completed",
      CONNECTION_ACTIVATED: "Connection Activated",
      APPROVED: "Approved",
      REJECTED: "Rejected",
    };
    return timeline
      .map((cp, idx) => {
        const rawComment = Array.isArray(cp?.wfComment)
          ? cp.wfComment.filter(Boolean).join(", ")
          : typeof cp?.wfComment === "string"
            ? cp.wfComment
            : cp?.comment || "";
        const commentText = String(rawComment || "").trim();
        const rawState = String(cp?.state || cp?.status || "").trim();
        const isJECheckpoint = rawState === "PENDING_FOR_JE_VERIFICATION" || rawState.includes("JE_VERIF");
        const addDet = appObj?.additionalDetails || {};
        const jeFallbackComment =
          isJECheckpoint && !commentText
            ? addDet?.notCompletelySatisfiedRemarks || addDet?.completelySatisfiedRemarks || ""
            : "";
        const finalComment = commentText || String(jeFallbackComment || "").trim();
        if (!finalComment && !isJECheckpoint) return null;
        const csKey = `CS_COMPLETED_${rawState}`;
        const wfKey = `WF_COMPLETED_${rawState}`;
        const csVal = rawState ? t(csKey) : "";
        const wfVal = rawState ? t(wfKey) : "";
        const stateLabel =
          csVal && csVal !== csKey
            ? csVal
            : wfVal && wfVal !== wfKey
              ? wfVal
              : COMPLETED_MAP[rawState] ||
                (rawState
                  ? `${rawState
                      .replace(/^WF_/, "")
                      .replace(/^PENDING_APPROVAL_FOR_/, "")
                      .replace(/^PENDING_FOR_/, "")
                      .replace(/^PENDING_/, "")
                      .replace(/_/g, " ")
                      .toLowerCase()
                      .replace(/\b\w/g, (c) => c.toUpperCase())} Completed`
                  : t("Status"));
        const actorName = cp?.assigner?.name || cp?.assignes?.[0]?.name || cp?.auditDetails?.lastModifiedBy || "";
        const ts = cp?.auditDetails?.lastModified;
        const dateStr = ts && !isNaN(Number(ts)) && Number(ts) > 0 ? Digit.DateUtils.ConvertTimestampToDate(Number(ts)) : "";
        return {
          key: cp?.id || `${rawState}-${idx}`,
          stateLabel,
          actorName,
          dateStr,
          commentText: finalComment || t("Verified"),
        };
      })
      .filter(Boolean);
  }, [wfDetailsData, appObj, t]);

  const citizenApprovalChecklist = React.useMemo(() => {
    const isNewConnOnly =
      !isDisconnectApp &&
      !isModifyApp &&
      !isReconnectApp &&
      !appObj?.applicationType?.includes("MUTATION") &&
      !appObj?.applicationNo?.includes("MUT");
    if (!isNewConnOnly) return [];
    const addDet = appObj?.additionalDetails;
    if (!addDet || typeof addDet !== "object") return [];
    const parseB = (v) => {
      if (typeof v === "boolean") return v;
      if (v === "true" || v === "TRUE" || v === "Yes" || v === "YES") return true;
      if (v === "false" || v === "FALSE" || v === "No" || v === "NO") return false;
      return undefined;
    };
    const items = [
      {
        key: "waterPipelineFacility",
        label: t("I hereby confirm the availability of a water pipeline facility at the premises."),
        value: parseB(addDet.waterPipelineFacility),
        remark: addDet.waterPipelineFacilityRemarks,
      },
      {
        key: "sewerageFacility",
        label: t("I hereby confirm the availability of a sewerage facility at the premises."),
        value: parseB(addDet.sewerageFacility),
        remark: addDet.sewerageFacilityRemarks,
      },
      {
        key: "infrastructureChargesApplicable",
        label: t("I hereby confirm whether infrastructure charges are applicable to the premises."),
        value: parseB(addDet.infrastructureChargesApplicable),
        remark: addDet.infrastructureChargesApplicableRemarks,
      },
      {
        key: "rainWaterHarvesting",
        label: t("I hereby confirm the availability of a functional Rainwater Harvesting Structure at the premises."),
        value: parseB(addDet.rainWaterHarvesting),
        remark: addDet.rainWaterHarvestingRemarks,
      },
      {
        key: "bulkConnectionVerification",
        label: t("I hereby confirm that the bulk water connection has been duly verified."),
        value: parseB(addDet.bulkConnectionVerification),
        remark: addDet.bulkConnectionVerificationRemarks,
      },
      {
        key: "isFullySatisfied",
        label: t("I am fully satisfied with the information and documents provided and confirm that they have been duly verified to the best of my knowledge and satisfaction."),
        value: parseB(addDet.isFullySatisfied),
        remark: parseB(addDet.isFullySatisfied) === false ? addDet.notCompletelySatisfiedRemarks : addDet.completelySatisfiedRemarks,
      },
    ];
    return items.filter((item) => item.value === true || item.value === false);
  }, [appObj, t]);

  const fetchBillParams = {
    consumerCode: data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo,
  };

  const { data: generatePdfKey } = Digit.Hooks.useCommonMDMS(tenantId, "common-masters", "ReceiptKey", {
    select: (data) =>
      data["common-masters"]?.uiCommonPay?.filter(({ code }) => "WS.ONE_TIME_FEE"?.includes(code))[0]?.receiptKey || "consolidatedreceipt",
  });
  const isMutation = Boolean(
    data?.WaterConnection?.[0]?.applicationType?.includes("MUTATION") ||
    data?.SewerageConnections?.[0]?.applicationType?.includes("MUTATION") ||
    data?.WaterConnection?.[0]?.applicationStatus?.includes("MUTATION") ||
    data?.SewerageConnections?.[0]?.applicationStatus?.includes("MUTATION") ||
    data?.WaterConnection?.[0]?.additionalDetails?.reasonForNameChange ||
    data?.SewerageConnections?.[0]?.additionalDetails?.reasonForNameChange ||
    data?.WaterConnection?.[0]?.additionalDetails?.relationshipWithExistingConsumer ||
    data?.SewerageConnections?.[0]?.additionalDetails?.relationshipWithExistingConsumer,
  );
  const isReconnection =
    data?.WaterConnection?.[0]?.applicationType?.includes("RECONNECT") ||
    data?.SewerageConnections?.[0]?.applicationType?.includes("RECONNECT") ||
    applicationNobyData?.includes("RC");

  const paymentDetails = Digit.Hooks.useFetchBillsForBuissnessService(
    {
      businessService: applicationNobyData?.includes("SW")
        ? applicationNobyData?.includes("DC")
          ? "SW.DISCONNECTION"
          : isReconnection
            ? "SWReconnection"
            : isMutation
              ? "SW.MUTATION"
              : "SW.ONE_TIME_FEE"
        : applicationNobyData?.includes("DC")
          ? "WS.DISCONNECTION"
          : isReconnection
            ? "WSReconnection"
            : isMutation
              ? "WS.MUTATION"
              : "WS.ONE_TIME_FEE",
      ...fetchBillParams,
      tenantId: tenantId,
    },
    {
      enabled: data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo ? true : false,
      retry: false,
    },
  );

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

  const applicationData = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
  const additionalDetails = applicationData?.additionalDetails || {};
  const connectionDetails = additionalDetails;
  const useDetails = additionalDetails;
  const propertyAdditionalDetails = PTData?.Properties?.[0]?.additionalDetails || {};
  const djbEmployee = additionalDetails;
  const bankDetails = additionalDetails?.bankDetails || additionalDetails || {};
  const propertyAddress = PTData?.Properties?.[0]?.address || additionalDetails;

  const rawLatitude =
    propertyAddress?.latitude ||
    propertyAddress?.Latitude ||
    propertyAddress?.geoLocation?.latitude ||
    propertyAddress?.locality?.latitude ||
    propertyAdditionalDetails?.latitude ||
    PTData?.Properties?.[0]?.address?.latitude ||
    PTData?.Properties?.[0]?.address?.Latitude ||
    PTData?.Properties?.[0]?.address?.geoLocation?.latitude ||
    PTData?.Properties?.[0]?.address?.locality?.latitude ||
    PTData?.Properties?.[0]?.latitude ||
    PTData?.Properties?.[0]?.Latitude ||
    PTData?.Properties?.[0]?.additionalDetails?.latitude ||
    additionalDetails?.latitude ||
    additionalDetails?.Latitude ||
    additionalDetails?.geoLocation?.latitude ||
    additionalDetails?.propertyLocationDetails?.latitude ||
    additionalDetails?.propertyAddress?.latitude ||
    applicationData?.property?.address?.latitude ||
    applicationData?.property?.address?.Latitude ||
    applicationData?.propertyAddress?.latitude ||
    "";

  const rawLongitude =
    propertyAddress?.longitude ||
    propertyAddress?.Longitude ||
    propertyAddress?.geoLocation?.longitude ||
    propertyAddress?.locality?.longitude ||
    propertyAdditionalDetails?.longitude ||
    PTData?.Properties?.[0]?.address?.longitude ||
    PTData?.Properties?.[0]?.address?.Longitude ||
    PTData?.Properties?.[0]?.address?.geoLocation?.longitude ||
    PTData?.Properties?.[0]?.address?.locality?.longitude ||
    PTData?.Properties?.[0]?.longitude ||
    PTData?.Properties?.[0]?.Longitude ||
    PTData?.Properties?.[0]?.additionalDetails?.longitude ||
    additionalDetails?.longitude ||
    additionalDetails?.Longitude ||
    additionalDetails?.geoLocation?.longitude ||
    additionalDetails?.propertyLocationDetails?.longitude ||
    additionalDetails?.propertyAddress?.longitude ||
    applicationData?.property?.address?.longitude ||
    applicationData?.property?.address?.Longitude ||
    applicationData?.propertyAddress?.longitude ||
    "";

  const rawFloorConsumerResides =
    propertyAddress?.atWhichFloorConsumerResides ||
    propertyAdditionalDetails?.atWhichFloorConsumerResides ||
    propertyAdditionalDetails?.numberOfFloors ||
    propertyAdditionalDetails?.noOfFloors ||
    propertyAddress?.numberOfFloors ||
    propertyAddress?.noOfFloors ||
    PTData?.Properties?.[0]?.noOfFloors ||
    PTData?.Properties?.[0]?.numberOfFloors ||
    additionalDetails?.atWhichFloorConsumerResides ||
    additionalDetails?.propertyAddress?.atWhichFloorConsumerResides ||
    additionalDetails?.propertyLocationDetails?.atWhichFloorConsumerResides ||
    additionalDetails?.numberOfFloors ||
    additionalDetails?.noOfFloors ||
    useDetails?.noOfFloors ||
    "";

  const rawTotalFloors =
    propertyAddress?.totalNumberOfFloorInTheBuilding ||
    propertyAddress?.totalNoOfFloors ||
    propertyAddress?.totalFloors ||
    propertyAdditionalDetails?.totalNumberOfFloorInTheBuilding ||
    propertyAdditionalDetails?.totalNoOfFloors ||
    propertyAdditionalDetails?.totalFloors ||
    PTData?.Properties?.[0]?.totalNumberOfFloorInTheBuilding ||
    PTData?.Properties?.[0]?.totalNoOfFloors ||
    PTData?.Properties?.[0]?.totalFloors ||
    PTData?.Properties?.[0]?.address?.totalNoOfFloors ||
    PTData?.Properties?.[0]?.address?.totalFloors ||
    additionalDetails?.totalNumberOfFloorInTheBuilding ||
    additionalDetails?.totalNoOfFloors ||
    additionalDetails?.totalFloors ||
    "";

  const getFloorDisplay = (val) => {
    if (val === undefined || val === null || val === "") return "";
    if (typeof val === "object") {
      return val?.name || val?.i18nKey ? t(val?.i18nKey || val?.name) : val?.code ? t(`PT_NO_OF_FLOORS_${val.code}`, val.code) : "";
    }
    const str = String(val).trim();
    if (!str) return "";
    const key = `PT_NO_OF_FLOORS_${str.toUpperCase()}`;
    const translated = t(key);
    if (translated && translated !== key) return translated;
    return str;
  };

  const getMaskedMeterNumber = (meter) => {
    if (!meter || meter === "NA") return t("NA");
    const str = String(meter).trim();
    if (str.length <= 4) return "****";
    return `******${str.slice(-4)}`;
  };

  const getMaskedDocNumber = (doc) => {
    if (!doc || doc === "NA") return t("NA");
    const str = String(doc).trim();
    if (str.length <= 4) return "****";
    return `******${str.slice(-4)}`;
  };

  const getMaskedName = (name) => {
    if (!name) return t("NA");
    return String(name)
      .split("")
      .map((char, index) => (index % 2 === 1 && char !== " " ? "*" : char))
      .join("");
  };

  const getMaskedPhone = (phone) => {
    if (!phone || String(phone).length < 10) return t("NA");
    const str = String(phone).replace(/\D/g, "").slice(-10);
    return `******${str.slice(-4)}`;
  };

  const getRelationshipName = (code) => {
    if (!code) return t("NA");
    if (code?.code) return t(code.i18nKey || code.name || code.code);
    const map = { BLOOD_RELATION: t("Blood Relation"), LEGAL_HEIR: t("Legal Heir"), OTHER: t("Other") };
    return map[code] || t(code);
  };

  const getReasonName = (code) => {
    if (!code) return t("NA");
    if (code?.code) return t(code.i18nKey || code.name || code.code);
    const map = { SALE_PURCHASE: t("Purchase of Property"), DEVOLUTION_INHERITANCE: t("Inheritance"), OTHER: t("Devolution/Other") };
    return map[code] || t(code);
  };

  const getDocumentSectionHeader = (docType) => {
    if (!docType) return "";
    const upper = docType.toUpperCase();
    if (isMutation) {
      if (
        upper.includes("IDENTITY") ||
        upper.includes("AADHAAR") ||
        upper.includes("VOTER") ||
        upper.includes("PAN") ||
        upper.includes("PASSPORT") ||
        upper.includes("DRIVING")
      ) {
        return t("WS_IDENTITY_PROOF", "Proof of Identity");
      }
      return t("WS_REASON_BASED_DOCUMENT", "Supporting Document");
    }
    if (upper.includes("SEWER") || upper.includes("STP")) {
      return t("WS_SEWER_TREATMENT_PLANT_CERTIFICATE") && t("WS_SEWER_TREATMENT_PLANT_CERTIFICATE") !== "WS_SEWER_TREATMENT_PLANT_CERTIFICATE"
        ? t("WS_SEWER_TREATMENT_PLANT_CERTIFICATE")
        : "Sewer Treatment Plant (STP) Certificate";
    }
    if (upper.includes("RAIN") || upper.includes("HARVEST")) {
      return t("WS_RAIN_WATER_HARVESTING_CERTIFICATE") && t("WS_RAIN_WATER_HARVESTING_CERTIFICATE") !== "WS_RAIN_WATER_HARVESTING_CERTIFICATE"
        ? t("WS_RAIN_WATER_HARVESTING_CERTIFICATE")
        : "Rain Water Harvesting Certificate";
    }
    return t(docType?.split(".").slice(0, 2).join("_"));
  };

  const getDocSortWeight = (doc) => {
    const type = (doc?.documentType || "").toUpperCase();
    if (type.includes("PHOTO")) return 1;
    if (type.includes("IDENTITY")) return 2;
    if (type.includes("OWNERSHIP") || type.includes("ADDRESS") || type.includes("SALE_DEED")) return 3;
    if (type.includes("RAIN") || type.includes("HARVEST")) return 4;
    if (type.includes("SEWER") || type.includes("STP")) return 5;
    if (type.includes("DJB") || type.includes("EMPLOYEE")) return 6;
    return 7;
  };

  const getEnrichedDocuments = (docs = []) => {
    let allDocs = [...(docs || [])];
    return allDocs.map((doc) => {
      const isStp = (doc?.documentType || "").toUpperCase().includes("SEWER") || (doc?.documentType || "").toUpperCase().includes("STP");
      const isRwh = (doc?.documentType || "").toUpperCase().includes("RAIN") || (doc?.documentType || "").toUpperCase().includes("HARVEST");
      let docNumber = doc?.documentNumber;
      if (!docNumber || docNumber === "NA") {
        if (isStp) {
          docNumber = additionalDetails?.otherDocumentNumber || additionalDetails?.otherDocumentRemark || additionalDetails?.stpDocumentNumber;
        } else if (isRwh) {
          docNumber = additionalDetails?.rwhDocumentNumber || additionalDetails?.otherDocumentNumber;
        }
      }
      return {
        ...doc,
        documentNumber: docNumber || doc?.documentNumber || doc?.documentUid,
        additionalDetails: {
          ...(doc?.additionalDetails || {}),
          otherDocumentNumber: additionalDetails?.otherDocumentNumber,
          otherDocumentRemark: additionalDetails?.otherDocumentRemark,
        },
      };
    });
  };

  const baseAssembly =
    propertyAddress?.assembly?.name || propertyAddress?.assembly?.code || propertyAddress?.assembly || additionalDetails?.assembly || "";
  const baseWard =
    propertyAddress?.block?.name ||
    propertyAddress?.block?.code ||
    propertyAddress?.block ||
    propertyAddress?.ward?.name ||
    propertyAddress?.ward?.code ||
    propertyAddress?.ward ||
    additionalDetails?.ward ||
    "";
  const baseZone = propertyAddress?.zone?.name || propertyAddress?.zone?.code || propertyAddress?.zone || additionalDetails?.zone || "";

  const getValidActualValue = (actualVal, baseVal) => {
    if (!actualVal) return null;
    const str = String(typeof actualVal === "object" ? actualVal?.name || actualVal?.code || "" : actualVal).trim();
    const baseStr = String(typeof baseVal === "object" ? baseVal?.name || baseVal?.code || "" : baseVal).trim();
    if (!str || str === "NA" || str === "null" || str === "undefined") return null;
    if (baseStr && str.toUpperCase() === baseStr.toUpperCase()) return null;
    return str;
  };

  const validActualAssembly = getValidActualValue(propertyAddress?.actualAssembly || additionalDetails?.actualAssembly, baseAssembly);
  const validActualWard = getValidActualValue(propertyAddress?.actualWard || additionalDetails?.actualWard, baseWard);
  const validActualZone = getValidActualValue(propertyAddress?.actualZone || additionalDetails?.actualZone, baseZone);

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

  const applicationStatus = data?.WaterConnection?.[0]?.applicationStatus || data?.SewerageConnections?.[0]?.applicationStatus;
  const isDisconnectionExecuted = applicationStatus === "DISCONNECTION_EXECUTED";

  const [activationDocUrls, setActivationDocUrls] = useState({});
  const connData = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
  const allDocuments = connData?.documents || [];
  const meterPhotoDoc =
    allDocuments.find((d) => d?.documentType === "METER_PHOTO") ||
    (connData?.additionalDetails?.meterPhotoFileStoreId
      ? { fileStoreId: connData?.additionalDetails?.meterPhotoFileStoreId, documentType: "METER_PHOTO" }
      : null) ||
    (connData?.additionalDetails?.meterPhoto?.fileStoreId
      ? { fileStoreId: connData?.additionalDetails?.meterPhoto?.fileStoreId, documentType: "METER_PHOTO" }
      : null);

  const meterWarrantyDoc =
    allDocuments.find((d) => d?.documentType === "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE") ||
    (connData?.additionalDetails?.meterWarrantyFileStoreId
      ? { fileStoreId: connData?.additionalDetails?.meterWarrantyFileStoreId, documentType: "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" }
      : null) ||
    (connData?.additionalDetails?.meterWarranty?.fileStoreId
      ? { fileStoreId: connData?.additionalDetails?.meterWarranty?.fileStoreId, documentType: "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" }
      : null);

  useEffect(() => {
    const ids = [meterPhotoDoc?.fileStoreId, meterWarrantyDoc?.fileStoreId].filter(Boolean);
    if (ids.length > 0) {
      Digit.UploadServices.Filefetch(ids, Digit.ULBService.getStateId())
        .then((res) => {
          if (res?.data) {
            setActivationDocUrls(res.data);
          }
        })
        .catch((e) => {
          console.error("Error fetching activation docs", e);
        });
    }
  }, [meterPhotoDoc?.fileStoreId, meterWarrantyDoc?.fileStoreId]);

  const meterPhotoUrl = meterPhotoDoc?.fileStoreId
    ? activationDocUrls?.[meterPhotoDoc.fileStoreId]?.split(",")?.[0] || activationDocUrls?.[meterPhotoDoc.fileStoreId] || ""
    : "";
  const meterWarrantyUrl = meterWarrantyDoc?.fileStoreId
    ? activationDocUrls?.[meterWarrantyDoc.fileStoreId]?.split(",")?.[0] || activationDocUrls?.[meterWarrantyDoc.fileStoreId] || ""
    : "";

  const isPaid =
    applicationStatus &&
    applicationStatus !== "INITIATED" &&
    applicationStatus !== "PENDING_APPROVAL_FOR_MUTATION" &&
    applicationStatus !== "PENDING_FOR_PAYMENT" &&
    applicationStatus !== "PENDING_FOR_FINAL_PAYMENT" &&
    applicationStatus !== "PENDING_FOR_ADDITIONAL_PAYMENT" &&
    applicationStatus !== "PENDING_FOR_INFRA_PAYMENT_ZRO" &&
    applicationStatus !== "PENDING_FOR_INFRA_PAYMENT_EE" &&
    !applicationStatus.includes("PENDING_FOR_INFRA_PAYMENT")
      ? true
      : false;

  const { isLoading: isAppDetailsLoading, data: appDetailsData } = Digit.Hooks.ws.useWSDetailsPage(
    t,
    tenantId,
    applicationNobyData,
    applicationNobyData?.includes("SW") ? "SEWERAGE" : "WATER",
    user,
  );

  const feeEstimationSection = appDetailsData?.applicationDetails?.find((section) => section?.title === "WS_TASK_DETAILS_FEE_ESTIMATE");

  if (feeEstimationSection && feeEstimationSection.additionalDetails) {
    const isPropUpdated = Boolean(
      feeEstimationSection.additionalDetails.isPropUpdated ||
      feeEstimationSection.additionalDetails.hasAdditionalInfraCharge ||
      feeEstimationSection.additionalDetails.values?.some(
        (v) => v?.title === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" || v?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE",
      ) ||
      feeEstimationSection.additionalDetails.data?.taxHeadEstimates?.some((t) => t?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE") ||
      feeEstimationSection.additionalDetails.data?.billDetails?.[0]?.billAccountDetails?.some(
        (t) => t?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE",
      ),
    );

    if (isPropUpdated) {
      const hasUnpaid =
        feeEstimationSection.additionalDetails.hasUnpaidCharge !== undefined
          ? feeEstimationSection.additionalDetails.hasUnpaidCharge
          : feeEstimationSection.additionalDetails.data?.taxHeadEstimates?.some((t) => {
              const st = String(t?.status || "").toUpperCase();
              return st === "UNPAID" || (t?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" && st !== "PAID");
            }) ||
            feeEstimationSection.additionalDetails.values?.some((v) => {
              const st = String(v?.status || "").toUpperCase();
              return (
                st === "UNPAID" ||
                ((v?.title === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" || v?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE") && st !== "PAID")
              );
            });

      feeEstimationSection.additionalDetails.isPaid = !hasUnpaid;
      feeEstimationSection.additionalDetails.hasUnpaidCharge = hasUnpaid;
      feeEstimationSection.additionalDetails.isPropUpdated = true;
    } else {
      feeEstimationSection.additionalDetails.isPaid = isPaid;
    }
  }

  if (isLoading || isAppDetailsLoading) {
    return <Loader />;
  }

  const handleDownloadPdf = async () => {
    const tenantInfo = data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId;
    let res = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
    const PDFdata = getPDFData({ ...res }, { ...PTData?.Properties?.[0] }, tenantInfo, t);
    PDFdata.then((ress) => Digit.Utils.pdf.generatev1(ress));
    setShowOptions(false);
  };

  const handleDownloadDisconnectPdf = async () => {
    const tenantInfo = data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId;
    let res = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
    const PDFdata = getDisconnectPDFData({ ...res }, { ...PTData?.Properties?.[0] }, tenantInfo, t);
    PDFdata.then((ress) => Digit.Utils.pdf.generatev1(ress));
    setShowOptions(false);
  };

  async function getDisconnectionNoticeSearch() {
    let key = "ws-waterdisconnectionnotice";
    let details = {};
    if (applicationNobyData?.includes("WS")) {
      details = { WaterConnection: [{ ...data?.WaterConnection?.[0], property: PTData?.Properties?.[0] }] };
    } else {
      key = "ws-seweragedisconnectionnotice";
      details = { SewerageConnection: [{ ...data?.SewerageConnections?.[0], property: PTData?.Properties?.[0] }] };
    }
    let response = await Digit.WSService.WSDisconnectionNotice(
      data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId,
      details,
      key,
    );
    const fileStore = await Digit.PaymentService.printReciept(data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId, {
      fileStoreIds: response.filestoreIds[0],
    });
    window.open(fileStore[response?.filestoreIds[0]], "_blank");
  }

  const handleViewTimeline = () => {
    const timelineSection = document.getElementById("timeline");
    if (timelineSection) {
      timelineSection.scrollIntoView({ behavior: "smooth" });
    }
    setViewTimeline(true);
  };
  const printApplicationReceipts = async () => {
    const tenantId = Digit.ULBService.getCurrentTenantId();
    const state = Digit.ULBService.getStateId();

    let key = data?.WaterConnection?.[0]
      ? isReconnection
        ? "WSReconnection"
        : isMutation
          ? "WS.MUTATION"
          : "WS.ONE_TIME_FEE"
      : isReconnection
        ? "SWReconnection"
        : isMutation
          ? "SW.MUTATION"
          : "SW.ONE_TIME_FEE";
    const payments = await Digit.PaymentService.getReciept(tenantId, key, {
      consumerCodes: data?.WaterConnection?.[0] ? data?.WaterConnection?.[0]?.applicationNo : data?.SewerageConnections?.[0]?.applicationNo,
    });
    let response = { filestoreIds: [payments.Payments[0]?.fileStoreId] };

    if (!payments.Payments[0]?.fileStoreId) {
      response = await Digit.PaymentService.generatePdf(state, { Payments: payments.Payments }, generatePdfKey);
    }
    const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: response.filestoreIds[0] });
    window.open(fileStore[response.filestoreIds[0]], "_blank");
  };

  // const { WaterConnection: applicationsList } = data || {};
  let downloadOptions = [];

  // downloadOptions.push({
  //   label: t("CS_COMMON_APPLICATION_ACKNOWLEDGEMENT"),
  //   onClick: handleDownloadPdf,
  // })

  const wsEstimateDownloadObject = {
    order: 1,
    label: t("WS_ESTIMATION_NOTICE"),
    onClick: () =>
      data?.WaterConnection?.[0]
        ? getFiles([data?.WaterConnection?.[0]?.additionalDetails?.estimationFileStoreId], tenantId)
        : getFiles([data?.SewerageConnections?.[0]?.additionalDetails?.estimationFileStoreId], tenantId),
  };

  const sanctionDownloadObject = {
    order: 2,
    label: t("WS_SANCTION_LETTER"),
    onClick: () =>
      data?.WaterConnection?.[0]
        ? getFiles([data?.WaterConnection?.[0]?.additionalDetails?.sanctionFileStoreId], tenantId)
        : getFiles([data?.SewerageConnections?.[0]?.additionalDetails?.sanctionFileStoreId], tenantId),
  };

  const applicationDownloadObject = {
    order: 3,
    label: t("WS_APPLICATION"),
    onClick: handleDownloadPdf,
  };

  const receiptApplicationFeeDownloadObject = {
    order: 4,
    label: t("DOWNLOAD_RECEIPT_HEADER"),
    onClick: printApplicationReceipts,
  };

  const disconnectionNoticeNApplicationFormOptions = [
    {
      order: 1,
      label: t("WS_APPLICATION"),
      onClick: handleDownloadDisconnectPdf,
    },
    {
      order: 2,
      label: t("WS_DISCONNECTION_NOTICE_LABEL"),
      onClick: () => getDisconnectionNoticeSearch(),
    },
  ];

  const isDisconnection =
    data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") ||
    data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT") ||
    applicationNobyData?.includes("DC");

  const appStatus =
    data?.WaterConnection?.[0]?.applicationStatus ||
    data?.SewerageConnections?.[0]?.applicationStatus ||
    appDetailsData?.applicationStatus ||
    appDetailsData?.applicationData?.applicationStatus;
  const isDisconnectionPaymentPending =
    isDisconnection &&
    [
      "PENDING_FOR_PAYMENT",
      "PENDING_FOR_FINAL_PAYMENT",
      "PENDING_FOR_ADDITIONAL_PAYMENT",
      "PENDING_APPROVAL_FOR_DISCONNECTION",
      "PENDING_FOR_DISCONNECTION_EXECUTION",
    ].includes(appStatus);
  const isReconnectionFeeOnly =
    isReconnection &&
    ["PENDING_FOR_PAYMENT", "PENDING_APPROVAL_FOR_RECONNECTION", "PENDING_FOR_RECONNECTION_EXECUTION", "CONNECTION_ACTIVATED"].includes(appStatus);
  switch (appStatus) {
    case "PENDING_FOR_DOCUMENT_VERIFICATION":
      if (
        data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") ||
        data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT")
      ) {
        downloadOptions = disconnectionNoticeNApplicationFormOptions;
      } else {
        downloadOptions = downloadOptions.concat(applicationDownloadObject);
      }
      break;
    case "PENDING_FOR_CITIZEN_ACTION":
    case "PENDING_FOR_FIELD_INSPECTION":
      downloadOptions = downloadOptions.concat(applicationDownloadObject);
      // dowloadOptions = [applicationDownloadObject];
      break;
    case "PENDING_APPROVAL_FOR_CONNECTION":
    case "PENDING_FOR_INFRA_PAYMENT_ZRO":
    case "PENDING_FOR_INFRA_PAYMENT_EE":
      downloadOptions = downloadOptions.concat(applicationDownloadObject, wsEstimateDownloadObject);
      break;
    case "PENDING_FOR_CONNECTION_ACTIVATION":
    case "PENDING_FOR_METER_INSTALLATION":
    case "CONNECTION_ACTIVATED":
      downloadOptions = downloadOptions.concat(
        sanctionDownloadObject,
        wsEstimateDownloadObject,
        applicationDownloadObject,
        receiptApplicationFeeDownloadObject,
      );
      break;
    case "REJECTED":
      downloadOptions = downloadOptions.concat(applicationDownloadObject);
      break;
    case "PENDING_FOR_DISCONNECTION_EXECUTION":
    case "DISCONNECTION_EXECUTED":
    case "PENDING_FOR_PAYMENT":
      if (
        data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") ||
        data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT")
      ) {
        downloadOptions = disconnectionNoticeNApplicationFormOptions;
      } else {
        downloadOptions = downloadOptions.concat(applicationDownloadObject);
      }
      break;
    default:
      downloadOptions = downloadOptions.concat(applicationDownloadObject);
      break;
  }

  downloadOptions.sort(function (a, b) {
    return a.order - b.order;
  });
  let serviceType = data && data?.WaterConnection?.[0] ? "WATER" : "SEWERAGE";
  //const application = data?.Properties[0];
  sessionStorage.setItem("ApplicationNoState", applicationNobyData);
  return (
    <React.Fragment>
      <style>{`
        .ws-app-details-container {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }
        @media (min-width: 768px) {
          .ws-app-details-container {
            flex-direction: row;
          }
          .ws-app-details-left {
            flex: 0 0 320px;
            max-width: 350px;
            min-width: 280px;
          }
          .ws-app-details-right {
            flex: 1;
            min-width: 0;
          }
        }
        /* Enhance Card styling */
        .ws-app-details-container .digit-card, .ws-app-details-container .modern-card {
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
          border-radius: 12px;
          border: 1px solid #edf2f7;
        }
      `}</style>
      <div className="ws-app-details-container">
        {/* Left Column: Workflow Timeline */}
        <div className="ws-app-details-left workflow-timeline-wrapper no-scrollbar">
          <Card className="modern-card">
            <div id="timeline">
              <WSWFApplicationTimeline
                application={data?.WaterConnection?.[0] || data?.SewerageConnections?.[0]}
                id={data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo}
                paymentbuttonenabled={false}
              />
            </div>
          </Card>
        </div>

        {/* Right Column: Application Details */}
        <div className="ws-app-details-right">
          <Card className="modern-card">
            <div className="cardHeaderWithOptions" style={{ marginRight: "auto", maxWidth: "960px" }}>
              {/* <Header>{t("WS_APPLICATION_DETAILS_HEADER")}</Header> */}
              {/* <div style={{ zIndex: "10", display: "flex", flexDirection: "row-reverse", alignItems: "center", marginTop: "-25px" }}>
                {downloadOptions && downloadOptions.length > 0 && (
                  <div ref={menuRef}>
                    <MultiLink
                      className="multilinkWrapper"
                      onHeadClick={() => setShowOptions(!showOptions)}
                      displayOptions={showOptions}
                      options={downloadOptions}
                    // optionsStyle={{margin: '0px'}}
                    />
                  </div>
                )}
              </div> */}
            </div>
            {checkifPrivacyenabled && <WSInfoLabel t={t} />}
            <div className="hide-seperator">
              <StatusTable>
                <Row
                  label={t("WS_MYCONNECTIONS_APPLICATION_NO")}
                  text={data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo}
                  textStyle={{}}
                />
                {(data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") ||
                  data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT") ||
                  applicationData?.applicationStatus?.includes("CONNECTION_ACTIVATED")) &&
                  (data?.WaterConnection?.[0]?.connectionNo || data?.SewerageConnections?.[0]?.connectionNo) && (
                    <Row
                      label={t("WS_MYCONNECTIONS_CONSUMER_NO")}
                      text={data?.WaterConnection?.[0]?.connectionNo || data?.SewerageConnections?.[0]?.connectionNo}
                      textStyle={{ wordBreak: "break-word" }}
                    />
                  )}
                {!isMutation && (
                  <Row label={t("WS_SERVICE_NAME_LABEL")} text={getServiceTypeDisplay(applicationData, t)} textStyle={{ wordBreak: "break-word" }} />
                )}
                {/* <Row
              
              label={t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL")}
              text={
                paymentDetails?.data?.Bill?.[0]?.billDetails?.[0]?.amount
                  ? "₹ " + Number(paymentDetails?.data?.Bill?.[0]?.billDetails?.[0]?.amount).toFixed(2)
                  : t("₹0")
              }
              textStyle={{ whiteSpace: "pre" }}
            /> */}
                {(data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") ||
                  data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT")) && (
                  <Row
                    label={t("WS_DISCONNECTION_PROPOSED_DATE")}
                    text={
                      applicationNobyData?.includes("WS")
                        ? convertEpochToDate(data?.WaterConnection?.[0]?.dateEffectiveFrom)
                        : convertEpochToDate(data?.SewerageConnections?.[0]?.dateEffectiveFrom)
                    }
                    textStyle={{ wordBreak: "break-word" }}
                  />
                )}
                {(data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") ||
                  data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT")) && (
                  <Row
                    label={t("WS_DISCONNECTION_EXECUTED_DATE")}
                    text={
                      applicationNobyData?.includes("WS")
                        ? convertEpochToDate(data?.WaterConnection?.[0]?.disconnectionExecutionDate)
                        : convertEpochToDate(data?.SewerageConnections?.[0]?.disconnectionExecutionDate)
                    }
                    textStyle={{ wordBreak: "break-word" }}
                  />
                )}
                {(data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") ||
                  data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT")) && (
                  <Row
                    label={t("WS_DISCONNECTION_REASON")}
                    text={
                      data?.WaterConnection?.[0]?.disconnectionReason != null
                        ? data?.WaterConnection?.[0]?.disconnectionReason
                        : data?.SewerageConnections?.[0]?.disconnectionReason != null
                          ? data?.SewerageConnections?.[0]?.disconnectionReason
                          : t("NA")
                    }
                    textStyle={{ wordBreak: "break-word" }}
                  />
                )}
              </StatusTable>
              {feeEstimationSection && (
                <React.Fragment>
                  <CardSectionHeader style={{ marginBottom: "16px", marginTop: "16px", fontSize: "24px" }}>
                    {t(feeEstimationSection.title)}
                  </CardSectionHeader>
                  <WSFeeEstimation
                    wsAdditionalDetails={feeEstimationSection}
                    workflowDetails={null}
                    onlyDisconnectionFee={isDisconnectionPaymentPending || isDisconnectionExecuted}
                    onlyReconnectionFee={isReconnectionFeeOnly}
                  />
                  {!isDisconnectionPaymentPending && !isDisconnectionExecuted && !isReconnectionFeeOnly && (
                    <ViewBreakup wsAdditionalDetails={feeEstimationSection} workflowDetails={null} />
                  )}
                </React.Fragment>
              )}

              {(() => {
                const targetApp = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
                const isDisconnectionApp = targetApp?.applicationType?.includes("DISCONNECT") || targetApp?.applicationNo?.includes("DC");
                const appt = isDisconnectionApp
                  ? targetApp?.additionalDetails?.disconnectionAppointment || localAppointment
                  : isBulkConnection(targetApp)
                    ? targetApp?.additionalDetails?.connectionAppointment || localConnectionAppointment
                    : null;
                if (!appt) return null;

                const formatTimeSlot = (startEpoch, endEpoch) => {
                  if (!startEpoch || !endEpoch) return t("NA");
                  const fmt = (ep) =>
                    new Date(ep).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    });
                  return `${fmt(startEpoch)} – ${fmt(endEpoch)}`;
                };

                const requestTypeLabel =
                  appt.requestType === "RESCHEDULE"
                    ? t("Reschedule Existing Appointment")
                    : appt.requestType === "SCHEDULE"
                      ? t(isDisconnectionApp ? "Schedule New Disconnection" : "Schedule New Connection")
                      : appt.requestType || t("NA");

                return (
                  <React.Fragment>
                    <CardHeader styles={{ fontSize: "28px", marginTop: "20px" }}>
                      {t(isDisconnectionApp ? "Disconnection Appointment Details" : "Connection Appointment Details")}
                    </CardHeader>
                    <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                      <Row label={t("Request Type")} text={requestTypeLabel} textStyle={{ wordBreak: "break-word" }} />
                      <Row label={t("Appointment Status")} text={appt.status || t("NA")} textStyle={{ wordBreak: "break-word" }} />
                      <Row
                        label={t(isDisconnectionApp ? "Preferred Disconnection Date" : "Preferred Connection Date")}
                        text={appt.slotStartEpoch ? convertEpochToDate(appt.slotStartEpoch) : t("NA")}
                        textStyle={{ wordBreak: "break-word" }}
                      />
                      <Row
                        label={t("Preferred Time Slot")}
                        text={formatTimeSlot(appt.slotStartEpoch, appt.slotEndEpoch)}
                        textStyle={{ wordBreak: "break-word" }}
                      />
                      {appt.zroName && <Row label={t("ZRO Name")} text={appt.zroName} textStyle={{ wordBreak: "break-word" }} />}
                      {appt.zroMobileNumber && (
                        <Row label={t("ZRO Mobile Number")} text={appt.zroMobileNumber} textStyle={{ wordBreak: "break-word" }} />
                      )}
                      {appt.zone && <Row label={t("Zone")} text={appt.zone} textStyle={{ wordBreak: "break-word" }} />}
                      {appt.remarks && <Row label={t("Additional Remarks")} text={appt.remarks} textStyle={{ wordBreak: "break-word" }} />}
                    </StatusTable>
                  </React.Fragment>
                );
              })()}

              {!isMutation ? (
                <React.Fragment>
                  <CardHeader styles={{ fontSize: "28px" }}>{t("WS_COMMON_CONNECTION_DETAIL")}</CardHeader>
                  <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                    <Row label={t("WS_SERVICE_TYPE")} text={getServiceTypeDisplay(applicationData, t)} />
                    {/* <Row
                  label={t("WS_CONNECTION_TYPE")}
                  text={`${t(
                    checkForNA(
                      connectionDetails?.connectionType?.i18nKey || connectionDetails?.connectionType?.code || connectionDetails?.connectionType
                    )
                  )}`}
                /> */}
                    {/* <Row
                  label={t("WS_WATER_DEMAND_TYPE")}
                  text={`${t(
                    checkForNA(
                      connectionDetails?.waterDemandType?.i18nKey || connectionDetails?.waterDemandType?.code || connectionDetails?.waterDemandType
                    )
                  )}`}
                /> */}
                    <Row
                      label={t("WS_APPLICANT_TYPE")}
                      text={`${t(
                        checkForNA(
                          connectionDetails?.applicantType?.i18nKey || connectionDetails?.applicantType?.code || connectionDetails?.applicantType,
                        ),
                      )}`}
                    />
                    {(() => {
                      const authRepName =
                        applicationData?.additionalDetails?.authorizedRepresentativeName || connectionDetails?.authorizedRepresentativeName;
                      const authRepDesig =
                        applicationData?.additionalDetails?.authorizedRepresentativeDesignation ||
                        connectionDetails?.authorizedRepresentativeDesignation;
                      const authRepMobile =
                        applicationData?.additionalDetails?.authorizedRepresentativeMobileNumber ||
                        applicationData?.additionalDetails?.authorizedMobileNumber ||
                        connectionDetails?.authorizedRepresentativeMobileNumber;

                      if (authRepName || authRepDesig || authRepMobile) {
                        return (
                          <React.Fragment>
                            {authRepName && <Row label={t("Authorized Representative Name")} text={authRepName} />}
                            {authRepDesig && <Row label={t("Authorized Representative Designation")} text={authRepDesig} />}
                            {authRepMobile && <Row label={t("Authorized Representative Mobile Number")} text={authRepMobile} />}
                          </React.Fragment>
                        );
                      }
                      return null;
                    })()}
                    <Row
                      label={t("WS_Billing_Address_Type")}
                      text={`${t(
                        checkForNA(
                          connectionDetails?.addressType?.i18nKey ||
                            connectionDetails?.addressType?.name ||
                            (typeof connectionDetails?.addressType?.code === "string"
                              ? connectionDetails.addressType.code === "PERMANENT"
                                ? "Permanent"
                                : connectionDetails.addressType.code === "CORRESPONDENCE"
                                  ? "Correspondence"
                                  : connectionDetails.addressType.code
                              : null) ||
                            (typeof connectionDetails?.addressType === "string"
                              ? connectionDetails.addressType === "PERMANENT"
                                ? "Permanent"
                                : connectionDetails.addressType === "CORRESPONDENCE"
                                  ? "Correspondence"
                                  : connectionDetails.addressType
                              : null) ||
                            applicationData?.additionalDetails?.addressType,
                        ),
                      )}`}
                    />
                    {(() => {
                      const addrTypeStr =
                        (typeof connectionDetails?.addressType === "string"
                          ? connectionDetails.addressType
                          : connectionDetails?.addressType?.code || connectionDetails?.addressType?.name) ||
                        applicationData?.additionalDetails?.addressType ||
                        "";
                      const compAddrStr = connectionDetails?.completeAddress || applicationData?.additionalDetails?.completeAddress || "";
                      if (
                        compAddrStr &&
                        compAddrStr !== addrTypeStr &&
                        ["PERMANENT", "CORRESPONDENCE", "Permanent", "Correspondence"].includes(addrTypeStr)
                      ) {
                        return <Row label={t("Complete Address")} text={`${checkForNA(compAddrStr)}`} />;
                      }
                      return null;
                    })()}
                    {(() => {
                      const appTypeVal =
                        connectionDetails?.applicantType?.code ||
                        connectionDetails?.applicantType?.name ||
                        connectionDetails?.applicantType?.i18nKey ||
                        connectionDetails?.applicantType ||
                        "";
                      const isAuthRep =
                        String(appTypeVal).toLowerCase().includes("authorized") || String(appTypeVal).toLowerCase().includes("representative");
                      if (isAuthRep) return null;
                      return (
                        <Row
                          label={
                            t("WS_DIVYANGJAN_INFORMATION") && t("WS_DIVYANGJAN_INFORMATION") !== "WS_DIVYANGJAN_INFORMATION"
                              ? t("WS_DIVYANGJAN_INFORMATION")
                              : "Divyangjan Information"
                          }
                          text={`${connectionDetails?.isDivyangjan ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}`}
                        />
                      );
                    })()}
                    {connectionDetails?.domesticType?.code === "ORGANIZATION" && (
                      <React.Fragment>
                        <Row
                          label={t("WS_DEPARTMENT_TYPE")}
                          text={`${t(
                            checkForNA(
                              connectionDetails?.departmentType?.i18nKey ||
                                connectionDetails?.departmentType?.code ||
                                connectionDetails?.departmentType,
                            ),
                          )}`}
                        />
                        <Row label={t("WS_ORGANIZATION_DEPARTMENT_NAME")} text={`${t(checkForNA(connectionDetails?.institutionName))}`} />
                        <Row label={t("WS_NATURE_OF_WORK")} text={`${t(checkForNA(connectionDetails?.natureOfWork))}`} />
                      </React.Fragment>
                    )}
                  </StatusTable>

                  {data?.WaterConnection?.[0]?.connectionHolders?.length > 0 || data?.SewerageConnections?.[0]?.connectionHolders?.length > 0 ? (
                    <React.Fragment>
                      <CardHeader styles={{ fontSize: "28px" }}>
                        {(() => {
                          const appTypeVal =
                            connectionDetails?.applicantType?.code ||
                            connectionDetails?.applicantType?.name ||
                            connectionDetails?.applicantType?.i18nKey ||
                            connectionDetails?.applicantType ||
                            "";
                          const isAuthRep =
                            String(appTypeVal).toLowerCase().includes("authorized") || String(appTypeVal).toLowerCase().includes("representative");
                          if (isAuthRep) {
                            return t("WS_APPLICANT_DETAILS_AUTHORIZED_REPRESENTATIVE");
                          }
                          return t("WS_CONNECTION_HOLDER_DETAILS");
                        })()}
                      </CardHeader>
                      <StatusTable>
                        <Row
                          label={t("WS_OWN_DETAIL_MOBILE_NO_LABEL")}
                          text={
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.mobileNumber ||
                            data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.mobileNumber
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
                          label={t("WS_OWN_DETAIL_OWN_NAME_LABEL")}
                          text={
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.name || data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.name
                          }
                          textStyle={{ whiteSpace: "pre" }}
                        />
                        <Row
                          label={t("WS_OWN_DETAIL_MIDDLE_NAME")}
                          text={
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.middleName ||
                            data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.middleName
                          }
                          textStyle={{ whiteSpace: "pre" }}
                        />
                        <Row
                          label={t("WS_OWN_DETAIL_LAST_NAME")}
                          text={
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.lastName ||
                            data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.lastName
                          }
                          textStyle={{ whiteSpace: "pre" }}
                        />
                        <Row
                          label={t("WS_OWN_DETAIL_GENDER_LABEL")}
                          text={t(
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.gender ||
                              data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.gender,
                          )}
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
                        {/* {!isMutation && (
                      <React.Fragment>
                        <Row
                          label={t("WS_OWN_DETAIL_FATHER_OR_HUSBAND_NAME")}
                          text={
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.fatherOrHusbandName ||
                            data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.fatherOrHusbandName ||
                            t("CS_NA")
                          }
                          textStyle={{ whiteSpace: "pre" }}
                          privacy={{
                            uuid: applicationNobyData?.includes("WS")
                              ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                              : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                            fieldName: "fatherOrHusbandName",
                            model: "WnSConnectionOwner",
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
                          label={t("WS_OWN_DETAIL_RELATION_LABEL")}
                          text={
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.relationship ||
                            data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.relationship ||
                            t("CS_NA")
                          }
                          textStyle={{ whiteSpace: "pre" }}
                          privacy={{
                            uuid: applicationNobyData?.includes("WS")
                              ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                              : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                            fieldName: "relationship",
                            model: "WnSConnection",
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
                      </React.Fragment>
                    )} */}
                        {/* <Row
                      label={t("WS_OWN_DETAIL_CROSADD")}
                      text={
                        data?.WaterConnection?.[0]?.connectionHolders?.[0]?.correspondenceAddress ||
                        data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.correspondenceAddress ||
                        t("CS_NA")
                      }
                      //textStyle={{ whiteSpace: "pre" }}
                      privacy={{
                        uuid: applicationNobyData?.includes("WS")
                          ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                          : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                        fieldName: "correspondenceAddress",
                        model: "WnSConnectionOwner",
                        showValue: false,
                        loadData: {
                          serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                          requestBody: {},
                          requestParam: { tenantId, applicationNumber: applicationNobyData },
                          jsonPath:
                            serviceType === "WATER"
                              ? "WaterConnection[0].connectionHolders[0].correspondenceAddress"
                              : "SewerageConnections[0].connectionHolders[0].correspondenceAddress",
                          isArray: false,
                        },
                      }}
                    /> */}
                        {/* <Row
                      label={t("WS_OWN_DETAIL_SPECIAL_APPLICANT_LABEL")}
                      text={
                        (
                          applicationNobyData?.includes("WS")
                            ? !data?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.includes("*")
                            : !data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.includes("*")
                        )
                          ? t(
                            `COMMON_MASTERS_OWNERTYPE_${applicationNobyData?.includes("WS")
                              ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType
                              : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType
                            }`
                          )
                          : applicationNobyData?.includes("WS")
                            ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType
                            : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType
                      }
                      textStyle={{ whiteSpace: "pre" }}
                      privacy={{
                        uuid: applicationNobyData?.includes("WS")
                          ? data?.WaterConnection?.[0]?.connectionHolders?.[0]?.uuid
                          : data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.uuid,
                        fieldName: "ownerType",
                        model: "WnSConnection",
                        showValue: false,
                        loadData: {
                          serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                          requestBody: {},
                          requestParam: { tenantId, applicationNumber: applicationNobyData },
                          jsonPath:
                            serviceType === "WATER"
                              ? "WaterConnection[0].connectionHolders[0].ownerType"
                              : "SewerageConnections[0].connectionHolders[0].ownerType",
                          isArray: false,
                          d: (res) => {
                            let resultString = res?.WaterConnection?.[0]
                              ? t(`PROPERTYTAX_OWNERTYPE_${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`)
                              : t(`PROPERTYTAX_OWNERTYPE_${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`);
                            return resultString;
                          },
                        },
                      }}
                    /> */}
                        <Row
                          label={t("WS_OWN_DETAIL_EMAIL_ID_LABEL")}
                          text={
                            data?.WaterConnection?.[0]?.connectionHolders?.[0]?.emailId ||
                            data?.SewerageConnections?.[0]?.connectionHolders?.[0]?.emailId ||
                            "NA"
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
                    </React.Fragment>
                  ) : (
                    <div>
                      <CardSubHeader>{t("WS_COMMON_CONNECTION_HOLDER_DETAILS_HEADER")}</CardSubHeader>
                      <CardText>{t("WS_SAME_AS_PROPERTY_OWNERS")}</CardText>
                    </div>
                  )}
                  <React.Fragment>
                    <CardHeader styles={{ fontSize: "28px" }}>{t("WS_COMMON_PROPERTY_DETAILS")}</CardHeader>
                    <StatusTable>
                      {/* <Row
                    label={t("WS_PROPERTY_ID_LABEL")}
                    text={data?.WaterConnection?.[0]?.propertyId || data?.SewerageConnections?.[0]?.propertyId}
                    textStyle={{ wordBreak: "break-word" }}
                  /> */}
                      <Row
                        label={t("WS_OWN_DETAIL_OWN_NAME_LABEL")}
                        text={
                          PTData?.Properties?.[0]?.owners.sort(
                            (a, b) => a?.additionalDetails?.ownerSequence - b?.additionalDetails?.ownerSequence,
                          )?.[0]?.name
                        }
                        textStyle={{ whiteSpace: "pre" }}
                      />
                      <Row
                        label={t("WS_PROPERTY_ADDRESS")}
                        text={formatPropertyAddress(PTData?.Properties?.[0]?.address) || t("CS_NA")}
                        textStyle={{ wordBreak: "break-word" }}
                        privacy={{
                          uuid: PTData?.Properties?.[0]?.owners?.[0]?.uuid,
                          fieldName: ["houseNo", "buildingName", "street", "landmark", "locality", "subLocality", "block", "zone", "pincode"],
                          model: "Property",
                          hide: !PTData?.Properties?.[0]?.address,
                          showValue: true,
                          loadData: {
                            serviceName: "/property-services/property/_search",
                            requestBody: {},
                            requestParam: {
                              tenantId: tenantId,
                              propertyIds: PTData?.Properties?.[0]?.propertyId,
                            },
                            jsonPath: "Properties[0].address.street",
                            isArray: false,
                            d: (res) => formatPropertyAddress(_.get(res, "Properties[0].address", {})),
                          },
                        }}
                      />
                      <Link
                        to={`/digit-ui/citizen/commonpt/view-property?propertyId=${
                          data?.WaterConnection?.[0]?.propertyId || data?.SewerageConnections?.[0]?.propertyId
                        }&tenantId=${data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId}`}
                      >
                        <LinkButton style={{ textAlign: "left" }} label={t("WS_VIEW_PROPERTY")} />
                      </Link>
                    </StatusTable>
                  </React.Fragment>

                  <CardHeader styles={{ fontSize: "28px" }}>{t("PT_LOCATION_DETAILS")}</CardHeader>
                  <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                    {/* <Row
                  label={t("WS_ZRO_LOCATION")}
                  text={`${t(
                    checkForNA(
                      propertyAddress?.zro?.name ||
                      propertyAddress?.zro ||
                      propertyAddress?.zroLocation ||
                      additionalDetails?.zroLocation ||
                      propertyAddress?.additionalDetails?.zroLocation
                    )
                  )}`}
                /> */}
                    <Row
                      label={t("COMMON_ADDRESS_TYPE")}
                      text={`${t(checkForNA(propertyAddress?.addressType?.i18nKey || propertyAddress?.addressType?.code || propertyAddress?.addressType))}`}
                    />
                    <Row
                      label={t("CORE_COMMON_PROFILE_CITY")}
                      text={`${t(
                        checkForNA(
                          (propertyAddress?.city?.name || propertyAddress?.city?.code || propertyAddress?.city) === "dl.djb"
                            ? "Delhi"
                            : propertyAddress?.city?.name || propertyAddress?.city?.code || propertyAddress?.city,
                        ),
                      )}`}
                    />
                    <Row label={t("PINCODE")} text={`${t(checkForNA(propertyAddress?.pincode || propertyAddress?.pinCode))}`} />
                    <Row
                      label={t("LOCALITY")}
                      text={`${t(checkForNA(propertyAddress?.locality?.name || propertyAddress?.locality?.code || propertyAddress?.locality))}`}
                    />
                    <Row
                      label={t("SubLocality")}
                      text={`${t(checkForNA(propertyAddress?.subLocality?.name || propertyAddress?.subLocality?.code || propertyAddress?.subLocality))}`}
                    />
                    <Row label={t("COMMON_COLONY_MCD_CATEGORY")} text={`${t(checkForNA(propertyAddress?.colonyMcdCategory))}`} />
                    <Row label={t("STREET_NAME")} text={`${t(checkForNA(propertyAddress?.streetName || propertyAddress?.street))}`} />
                    <Row label={t("ADDRESS_LINE2")} text={`${t(checkForNA(propertyAddress?.addressLine2))}`} />
                    <Row label={t("HOUSE_NO")} text={`${t(checkForNA(propertyAddress?.houseNo || propertyAddress?.doorNo))}`} />
                    <Row
                      label={
                        t("WS_AT_WHICH_FLOOR_CONSUMER_RESIDES") !== "WS_AT_WHICH_FLOOR_CONSUMER_RESIDES"
                          ? t("WS_AT_WHICH_FLOOR_CONSUMER_RESIDES")
                          : "At which Floor Consumer Resides"
                      }
                      text={`${t(checkForNA(getFloorDisplay(rawFloorConsumerResides)))}`}
                    />
                    <Row
                      label={
                        t("WS_TOTAL_NUMBER_OF_FLOORS_IN_THE_BUILDING") !== "WS_TOTAL_NUMBER_OF_FLOORS_IN_THE_BUILDING"
                          ? t("WS_TOTAL_NUMBER_OF_FLOORS_IN_THE_BUILDING")
                          : "Total Number of floor in the Building"
                      }
                      text={`${t(checkForNA(getFloorDisplay(rawTotalFloors)))}`}
                    />
                    <Row label={t("LATITUDE_GEOTAG")} text={`${t(checkForNA(rawLatitude))}`} />
                    <Row label={t("LONGITUDE_GEOTAG")} text={`${t(checkForNA(rawLongitude))}`} />
                    <Row
                      label={t("COMMON_ASSEMBLY")}
                      text={`${t(
                        checkForNA(
                          propertyAddress?.assembly?.name ||
                            propertyAddress?.assembly?.code ||
                            propertyAddress?.assembly ||
                            additionalDetails?.assembly,
                        ),
                      )}`}
                    />

                    <Row
                      label={t("COMMON_WARD")}
                      text={`${t(
                        checkForNA(
                          propertyAddress?.block?.name ||
                            propertyAddress?.block?.code ||
                            propertyAddress?.block ||
                            propertyAddress?.ward?.name ||
                            propertyAddress?.ward?.code ||
                            propertyAddress?.ward ||
                            additionalDetails?.ward,
                        ),
                      )}`}
                    />
                    <Row
                      label={t("COMMON_ZONE")}
                      text={`${t(
                        checkForNA(propertyAddress?.zone?.name || propertyAddress?.zone?.code || propertyAddress?.zone || additionalDetails?.zone),
                      )}`}
                    />

                    {validActualAssembly ? (
                      <Row
                        label={
                          t("COMMON_CURRENT_ASSEMBLY") &&
                          t("COMMON_CURRENT_ASSEMBLY") !== "Assembly" &&
                          t("COMMON_CURRENT_ASSEMBLY") !== "COMMON_CURRENT_ASSEMBLY"
                            ? t("COMMON_CURRENT_ASSEMBLY")
                            : "Actual Assembly"
                        }
                        text={`${t(validActualAssembly)}`}
                      />
                    ) : null}
                    {validActualWard ? (
                      <Row
                        label={
                          t("COMMON_CURRENT_WARD") && t("COMMON_CURRENT_WARD") !== "Ward" && t("COMMON_CURRENT_WARD") !== "COMMON_CURRENT_WARD"
                            ? t("COMMON_CURRENT_WARD")
                            : "Actual Ward"
                        }
                        text={`${t(validActualWard)}`}
                      />
                    ) : null}
                    {validActualZone ? (
                      <Row
                        label={
                          t("COMMON_CURRENT_ZONE") && t("COMMON_CURRENT_ZONE") !== "Zone" && t("COMMON_CURRENT_ZONE") !== "COMMON_CURRENT_ZONE"
                            ? t("COMMON_CURRENT_ZONE")
                            : "Actual Zone"
                        }
                        text={`${t(validActualZone)}`}
                      />
                    ) : null}
                    <Row label={t("LANDMARK")} text={`${t(checkForNA(propertyAddress?.landmark))}`} />
                  </StatusTable>

                  <CardHeader styles={{ fontSize: "28px" }}>{t("WS_PROPERTY_AND_WATER_CONNECTION_USE_DETAILS")}</CardHeader>
                  <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                    <Row
                      label={t("WS_CATEGORY_TYPE")}
                      text={`${t(
                        checkForNA(
                          propertyAdditionalDetails?.categoryType?.i18nKey ||
                            propertyAdditionalDetails?.categoryType?.code ||
                            propertyAdditionalDetails?.categoryType ||
                            propertyAdditionalDetails?.waterConnectionUsageType?.i18nKey ||
                            propertyAdditionalDetails?.waterConnectionUsageType?.code ||
                            propertyAdditionalDetails?.waterConnectionUsageType ||
                            useDetails?.categoryType?.i18nKey ||
                            useDetails?.categoryType?.code ||
                            useDetails?.categoryType ||
                            useDetails?.WaterConnectionUsageType?.i18nKey ||
                            useDetails?.WaterConnectionUsageType?.code ||
                            useDetails?.WaterConnectionUsageType,
                        ),
                      )}`}
                    />
                    <Row
                      label={t("WS_PROPERTY_CATEGORY")}
                      text={`${t(
                        checkForNA(
                          propertyAdditionalDetails?.propertyCategory?.i18nKey ||
                            propertyAdditionalDetails?.propertyCategory?.name ||
                            propertyAdditionalDetails?.propertyCategory?.code ||
                            propertyAdditionalDetails?.propertyCategory ||
                            PTData?.Properties?.[0]?.usageCategory ||
                            useDetails?.propertyCategory?.i18nKey ||
                            useDetails?.propertyCategory?.name ||
                            useDetails?.propertyCategory?.code ||
                            useDetails?.propertyCategory ||
                            applicationData?.property?.usageCategory,
                        ),
                      )}`}
                    />
                    <Row
                      label={t("WS_PROPERTY_TYPE")}
                      text={`${t(
                        checkForNA(
                          propertyAdditionalDetails?.propertyType?.i18nKey ||
                            propertyAdditionalDetails?.propertyType?.name ||
                            propertyAdditionalDetails?.propertyType?.code ||
                            propertyAdditionalDetails?.propertyType ||
                            PTData?.Properties?.[0]?.propertyType ||
                            useDetails?.propertyType?.i18nKey ||
                            useDetails?.propertyType?.name ||
                            useDetails?.propertyType?.code ||
                            useDetails?.propertyType,
                        ),
                      )}`}
                    />
                    <Row
                      label={t("WS_NUMBER_OF_FLOORS")}
                      text={`${t(
                        checkForNA(
                          getFloorDisplay(
                            propertyAddress?.atWhichFloorConsumerResides ||
                              propertyAdditionalDetails?.atWhichFloorConsumerResides ||
                              propertyAdditionalDetails?.numberOfFloors ||
                              propertyAdditionalDetails?.noOfFloors ||
                              propertyAddress?.numberOfFloors ||
                              propertyAddress?.noOfFloors ||
                              PTData?.Properties?.[0]?.noOfFloors ||
                              PTData?.Properties?.[0]?.numberOfFloors ||
                              rawFloorConsumerResides ||
                              useDetails?.noOfFloors?.i18nKey ||
                              useDetails?.noOfFloors?.code ||
                              useDetails?.noOfFloors ||
                              useDetails?.numberOfFloors,
                          ),
                        ),
                      )}`}
                    />
                    <Row
                      label={t("WS_PLOT_AREA")}
                      text={`${t(
                        checkForNA(
                          propertyAdditionalDetails?.plotArea !== undefined &&
                            propertyAdditionalDetails?.plotArea !== null &&
                            propertyAdditionalDetails?.plotArea !== ""
                            ? propertyAdditionalDetails.plotArea
                            : PTData?.Properties?.[0]?.landArea !== undefined &&
                                PTData?.Properties?.[0]?.landArea !== null &&
                                PTData?.Properties?.[0]?.landArea !== ""
                              ? PTData.Properties[0].landArea
                              : useDetails?.plotArea,
                        ),
                      )}`}
                    />
                    <Row
                      label={t("WS_BUILT_UP_AREA")}
                      text={`${t(
                        checkForNA(
                          propertyAdditionalDetails?.builtUpArea !== undefined &&
                            propertyAdditionalDetails?.builtUpArea !== null &&
                            propertyAdditionalDetails?.builtUpArea !== ""
                            ? propertyAdditionalDetails.builtUpArea
                            : PTData?.Properties?.[0]?.superBuiltUpArea !== undefined &&
                                PTData?.Properties?.[0]?.superBuiltUpArea !== null &&
                                PTData?.Properties?.[0]?.superBuiltUpArea !== ""
                              ? PTData.Properties[0].superBuiltUpArea
                              : useDetails?.builtUpArea,
                        ),
                      )}`}
                    />
                    <Row
                      label={t("WS_HEIGHT_OF_THE_BUILDING")}
                      text={`${t(
                        checkForNA(
                          propertyAdditionalDetails?.heightOfTheBuilding !== undefined &&
                            propertyAdditionalDetails?.heightOfTheBuilding !== null &&
                            propertyAdditionalDetails?.heightOfTheBuilding !== ""
                            ? propertyAdditionalDetails.heightOfTheBuilding
                            : PTData?.Properties?.[0]?.heightOfTheBuilding !== undefined &&
                                PTData?.Properties?.[0]?.heightOfTheBuilding !== null &&
                                PTData?.Properties?.[0]?.heightOfTheBuilding !== ""
                              ? PTData.Properties[0].heightOfTheBuilding
                              : useDetails?.heightOfTheBuilding,
                        ),
                      )}`}
                    />
                    <Row
                      label={t("WS_SELECT_YEAR_OF_CONSTRUCTION")}
                      text={`${t(
                        checkForNA(
                          propertyAdditionalDetails?.yearOfConstruction?.i18nKey ||
                            propertyAdditionalDetails?.yearOfConstruction?.value ||
                            propertyAdditionalDetails?.yearOfConstruction?.code ||
                            propertyAdditionalDetails?.yearOfConstruction ||
                            propertyAdditionalDetails?.SelectYearofConstruction?.i18nKey ||
                            propertyAdditionalDetails?.SelectYearofConstruction?.value ||
                            propertyAdditionalDetails?.SelectYearofConstruction?.code ||
                            propertyAdditionalDetails?.SelectYearofConstruction ||
                            propertyAdditionalDetails?.constructionYear?.i18nKey ||
                            propertyAdditionalDetails?.constructionYear?.value ||
                            propertyAdditionalDetails?.constructionYear?.code ||
                            propertyAdditionalDetails?.constructionYear ||
                            useDetails?.SelectYearofConstruction?.i18nKey ||
                            useDetails?.SelectYearofConstruction?.value ||
                            useDetails?.SelectYearofConstruction?.code ||
                            useDetails?.SelectYearofConstruction ||
                            useDetails?.constructionYear?.i18nKey ||
                            useDetails?.constructionYear?.code ||
                            useDetails?.constructionYear ||
                            useDetails?.yearOfConstruction,
                        ),
                      )}`}
                    />
                    {(() => {
                      const isRes = String(
                        propertyAdditionalDetails?.propertyCategory?.code ||
                          propertyAdditionalDetails?.propertyCategory?.name ||
                          propertyAdditionalDetails?.propertyCategory ||
                          PTData?.Properties?.[0]?.usageCategory ||
                          PTData?.Properties?.[0]?.propertyType ||
                          useDetails?.propertyCategory?.code ||
                          useDetails?.propertyCategory?.name ||
                          useDetails?.propertyCategory ||
                          applicationData?.additionalDetails?.propertyCategory?.code ||
                          applicationData?.additionalDetails?.propertyCategory ||
                          applicationData?.property?.propertyType?.propertyCategory ||
                          applicationData?.property?.usageCategory ||
                          "",
                      )
                        .toUpperCase()
                        .includes("RESIDENTIAL");
                      const duVal =
                        propertyAdditionalDetails?.numberOfDwellingUnits !== undefined &&
                        propertyAdditionalDetails?.numberOfDwellingUnits !== null &&
                        propertyAdditionalDetails?.numberOfDwellingUnits !== ""
                          ? propertyAdditionalDetails.numberOfDwellingUnits
                          : propertyAdditionalDetails?.NumberofDwellingUnits !== undefined &&
                              propertyAdditionalDetails?.NumberofDwellingUnits !== null &&
                              propertyAdditionalDetails?.NumberofDwellingUnits !== ""
                            ? propertyAdditionalDetails.NumberofDwellingUnits
                            : propertyAdditionalDetails?.noOfDwellingUnits !== undefined &&
                                propertyAdditionalDetails?.noOfDwellingUnits !== null &&
                                propertyAdditionalDetails?.noOfDwellingUnits !== ""
                              ? propertyAdditionalDetails.noOfDwellingUnits
                              : PTData?.Properties?.[0]?.numberOfDwellingUnits !== undefined &&
                                  PTData?.Properties?.[0]?.numberOfDwellingUnits !== null &&
                                  PTData?.Properties?.[0]?.numberOfDwellingUnits !== ""
                                ? PTData.Properties[0].numberOfDwellingUnits
                                : PTData?.Properties?.[0]?.noOfDwellingUnits !== undefined &&
                                    PTData?.Properties?.[0]?.noOfDwellingUnits !== null &&
                                    PTData?.Properties?.[0]?.noOfDwellingUnits !== ""
                                  ? PTData.Properties[0].noOfDwellingUnits
                                  : useDetails?.NumberofDwellingUnits !== undefined &&
                                      useDetails?.NumberofDwellingUnits !== null &&
                                      useDetails?.NumberofDwellingUnits !== ""
                                    ? useDetails.NumberofDwellingUnits
                                    : useDetails?.noOfDwellingUnits !== undefined &&
                                        useDetails?.noOfDwellingUnits !== null &&
                                        useDetails?.noOfDwellingUnits !== ""
                                      ? useDetails.noOfDwellingUnits
                                      : useDetails?.numberOfDwellingUnits;
                      if (!isRes || duVal === undefined || duVal === null || duVal === "" || duVal === "NA" || duVal === "N/A") {
                        return null;
                      }
                      return <Row label={t("WS_NUMBER_OF_DWELLING_UNITS")} text={`${t(duVal)}`} />;
                    })()}
                    {Boolean(
                      propertyAdditionalDetails?.numberOfRooms ||
                      propertyAdditionalDetails?.NumberofRooms ||
                      PTData?.Properties?.[0]?.numberOfRooms ||
                      useDetails?.NumberofRooms ||
                      useDetails?.numberOfRooms,
                    ) && (
                      <Row
                        label={t("WS_NUMBER_OF_ROOMS")}
                        text={`${t(
                          checkForNA(
                            propertyAdditionalDetails?.numberOfRooms ||
                              propertyAdditionalDetails?.NumberofRooms ||
                              PTData?.Properties?.[0]?.numberOfRooms ||
                              useDetails?.NumberofRooms ||
                              useDetails?.numberOfRooms,
                          ),
                        )}`}
                      />
                    )}
                    {Boolean(
                      propertyAdditionalDetails?.numberOfBeds ||
                      propertyAdditionalDetails?.hospitalBeds ||
                      PTData?.Properties?.[0]?.numberOfBeds ||
                      useDetails?.numberOfBeds,
                    ) && (
                      <Row
                        label={t("WS_NUMBER_OF_BEDS")}
                        text={`${t(
                          checkForNA(
                            propertyAdditionalDetails?.numberOfBeds ||
                              propertyAdditionalDetails?.hospitalBeds ||
                              PTData?.Properties?.[0]?.numberOfBeds ||
                              useDetails?.numberOfBeds,
                          ),
                        )}`}
                      />
                    )}
                    {Boolean(
                      propertyAdditionalDetails?.numberOfStudents || PTData?.Properties?.[0]?.numberOfStudents || useDetails?.numberOfStudents,
                    ) && (
                      <Row
                        label={t("WS_NUMBER_OF_STUDENTS")}
                        text={`${t(
                          checkForNA(
                            propertyAdditionalDetails?.numberOfStudents || PTData?.Properties?.[0]?.numberOfStudents || useDetails?.numberOfStudents,
                          ),
                        )}`}
                      />
                    )}
                    {(Array.isArray(
                      propertyAdditionalDetails?.questions ||
                        propertyAdditionalDetails?.questionAnswers ||
                        propertyAdditionalDetails?.propertyQuestions ||
                        PTData?.Properties?.[0]?.questions ||
                        useDetails?.questions ||
                        useDetails?.questionAnswers ||
                        applicationData?.additionalDetails?.questions ||
                        applicationData?.additionalDetails?.questionAnswers ||
                        applicationData?.property?.additionalDetails?.questions,
                    )
                      ? propertyAdditionalDetails?.questions ||
                        propertyAdditionalDetails?.questionAnswers ||
                        propertyAdditionalDetails?.propertyQuestions ||
                        PTData?.Properties?.[0]?.questions ||
                        useDetails?.questions ||
                        useDetails?.questionAnswers ||
                        applicationData?.additionalDetails?.questions ||
                        applicationData?.additionalDetails?.questionAnswers ||
                        applicationData?.property?.additionalDetails?.questions
                      : []
                    ).map((q, idx) => {
                      const qText =
                        typeof q === "object" ? q?.question || q?.questionText || q?.title || `Question ${idx + 1}` : `Question ${idx + 1}`;
                      const aText =
                        typeof q === "object"
                          ? typeof q?.answer === "object"
                            ? q?.answer?.name || q?.answer?.value || q?.answer?.code
                            : q?.answer
                          : q;
                      const trimmedQ = String(qText || "").trim();
                      const directTrans = t(trimmedQ);
                      const snakeKey = `WS_${trimmedQ
                        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
                        .replace(/[\s-]+/g, "_")
                        .toUpperCase()}`;
                      const snakeTrans = t(snakeKey);
                      const displayLabel =
                        directTrans && directTrans !== trimmedQ
                          ? directTrans
                          : snakeTrans && snakeTrans !== snakeKey
                            ? snakeTrans
                            : trimmedQ
                                .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
                                .replace(/[_-]+/g, " ")
                                .replace(/\s+/g, " ")
                                .trim()
                                .replace(/\b\w/g, (c) => c.toUpperCase());
                      return <Row key={`question_${idx}`} label={displayLabel} text={`${t(checkForNA(aText))}`} />;
                    })}
                    {(() => {
                      const isInfraPaid =
                        propertyAdditionalDetails?.isInfraChargesPaid ||
                        PTData?.Properties?.[0]?.additionalDetails?.isInfraChargesPaid ||
                        useDetails?.isInfraChargesPaid ||
                        applicationData?.additionalDetails?.isInfraChargesPaid ||
                        applicationData?.property?.additionalDetails?.isInfraChargesPaid;
                      const isPrevConn =
                        propertyAdditionalDetails?.isPreviousWaterConnectionExist ||
                        PTData?.Properties?.[0]?.additionalDetails?.isPreviousWaterConnectionExist ||
                        useDetails?.isPreviousWaterConnectionExist ||
                        applicationData?.additionalDetails?.isPreviousWaterConnectionExist ||
                        applicationData?.property?.additionalDetails?.isPreviousWaterConnectionExist;
                      return (
                        <React.Fragment>
                          {isInfraPaid && (
                            <Row
                              label={t("WS_INFRA_CHARGES_PREVIOUSLY_PAID")}
                              text={isInfraPaid === "YES" ? t("CS_COMMON_YES") || "Yes" : t("CS_COMMON_NO") || "No"}
                            />
                          )}
                          {isInfraPaid === "NO" && isPrevConn && (
                            <Row
                              label={t("WS_PREVIOUS_WATER_CONNECTION_EXIST")}
                              text={isPrevConn === "YES" ? t("CS_COMMON_YES") || "Yes" : t("CS_COMMON_NO") || "No"}
                            />
                          )}
                        </React.Fragment>
                      );
                    })()}
                  </StatusTable>

                  {/* Mixed Occupancy Details Table - Only shown for Institutional property when mixed occupancy rows exist */}
                  {(() => {
                    const propCatCode = String(
                      propertyAdditionalDetails?.propertyCategory?.code ||
                        propertyAdditionalDetails?.propertyCategory?.name ||
                        propertyAdditionalDetails?.propertyCategory ||
                        PTData?.Properties?.[0]?.propertyCategory ||
                        applicationData?.property?.propertyCategory ||
                        useDetails?.propertyCategory?.code ||
                        useDetails?.propertyCategory?.name ||
                        useDetails?.propertyCategory ||
                        "",
                    )
                      .toUpperCase()
                      .trim();
                    const isInst = propCatCode === "INSTITUTIONAL";
                    const mixedRows =
                      (Array.isArray(propertyAdditionalDetails?.mixedOccupancyDetails) &&
                        propertyAdditionalDetails.mixedOccupancyDetails.length > 0 &&
                        propertyAdditionalDetails.mixedOccupancyDetails) ||
                      (Array.isArray(PTData?.Properties?.[0]?.additionalDetails?.mixedOccupancyDetails) &&
                        PTData.Properties[0].additionalDetails.mixedOccupancyDetails.length > 0 &&
                        PTData.Properties[0].additionalDetails.mixedOccupancyDetails) ||
                      (Array.isArray(applicationData?.property?.additionalDetails?.mixedOccupancyDetails) &&
                        applicationData.property.additionalDetails.mixedOccupancyDetails.length > 0 &&
                        applicationData.property.additionalDetails.mixedOccupancyDetails) ||
                      (Array.isArray(useDetails?.mixedOccupancyDetails) &&
                        useDetails.mixedOccupancyDetails.length > 0 &&
                        useDetails.mixedOccupancyDetails) ||
                      [];

                    if (!isInst || mixedRows.length === 0) return null;

                    return (
                      <div style={{ marginTop: "20px", marginBottom: "30px" }}>
                        <CardHeader styles={{ fontSize: "24px", marginBottom: "12px" }}>
                          {t("WS_MIXED_OCCUPANCY_DETAILS") || "Mixed Occupancy Details"}
                        </CardHeader>
                        <div style={{ overflowX: "auto", border: "1px solid #e0e0e0", borderRadius: "4px", marginTop: "10px" }}>
                          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "14px" }}>
                            <thead>
                              <tr style={{ backgroundColor: "#f3f4f6", borderBottom: "2px solid #e5e7eb" }}>
                                <th style={{ padding: "10px 14px", width: "40px" }}>{t("CS_COMMON_S_NO") || "S.No."}</th>
                                <th style={{ padding: "10px 14px" }}>{t("WS_PROPERTY_TYPE") || "Property Type"}</th>
                                <th style={{ padding: "10px 14px" }}>{t("WS_BUILT_UP_AREA") || "Built-up Area (sq. meter)"}</th>
                                <th style={{ padding: "10px 14px" }}>{t("WS_HEIGHT_OF_THE_BUILDING_METERS") || "Height of the Building (meter)"}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {mixedRows.map((row, idx) => (
                                <tr
                                  key={`mixed_app_details_row_${idx}`}
                                  style={{ borderBottom: "1px solid #f0f0f0", backgroundColor: idx % 2 === 0 ? "#ffffff" : "#fafafa" }}
                                >
                                  <td style={{ padding: "10px 14px" }}>{idx + 1}</td>
                                  <td style={{ padding: "10px 14px", fontWeight: "600", color: "#0b0c0c" }}>
                                    {row.propertyTypeName || row.propertyType?.name || row.propertyTypeCode}
                                  </td>
                                  <td style={{ padding: "10px 14px" }}>{row.builtUpArea} sq. meter</td>
                                  <td style={{ padding: "10px 14px" }}>{row.heightOfTheBuilding} meter</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}

                  {(() => {
                    const appTypeVal =
                      connectionDetails?.applicantType?.code ||
                      connectionDetails?.applicantType?.name ||
                      connectionDetails?.applicantType?.i18nKey ||
                      connectionDetails?.applicantType ||
                      "";
                    const isAuthRep =
                      String(appTypeVal).toLowerCase().includes("authorized") || String(appTypeVal).toLowerCase().includes("representative");
                    if (isAuthRep) return null;
                    return (
                      <React.Fragment>
                        <CardHeader styles={{ fontSize: "28px" }}>
                          {t("WS_DJB_EMPLOYEE_INFORMATION") && t("WS_DJB_EMPLOYEE_INFORMATION") !== "WS_DJB_EMPLOYEE_INFORMATION"
                            ? t("WS_DJB_EMPLOYEE_INFORMATION")
                            : "DJB Employee Information"}
                        </CardHeader>
                        <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                          <Row
                            label={
                              t("WS_DJB_EMPLOYEE_INFORMATION") && t("WS_DJB_EMPLOYEE_INFORMATION") !== "WS_DJB_EMPLOYEE_INFORMATION"
                                ? t("WS_DJB_EMPLOYEE_INFORMATION")
                                : "DJB Employee Information"
                            }
                            text={`${djbEmployee?.isDjbEmployee ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}`}
                          />
                          {djbEmployee?.isDjbEmployee && (
                            <React.Fragment>
                              <Row label={t("WS_EMPLOYEE_ID")} text={`${t(checkForNA(djbEmployee?.employeeId))}`} />
                              <Row label={t("WS_EMPLOYEE_DESIGNATION")} text={`${t(checkForNA(djbEmployee?.designation))}`} />
                              {!isDisconnectionExecuted && djbEmployee?.document && (
                                <Row
                                  label={t("WS_UPLOAD_EMPLOYEE_ID_DOC")}
                                  text={
                                    <span
                                      style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#1f5fa8" }}
                                      onClick={() => handleViewEmployeeDoc(djbEmployee?.document)}
                                    >
                                      <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                                    </span>
                                  }
                                />
                              )}
                            </React.Fragment>
                          )}
                        </StatusTable>
                      </React.Fragment>
                    );
                  })()}

                  <CardHeader styles={{ fontSize: "28px" }}>
                    {t("WS_RAIN_WATER_HARVESTING_INFORMATION") && t("WS_RAIN_WATER_HARVESTING_INFORMATION") !== "WS_RAIN_WATER_HARVESTING_INFORMATION"
                      ? t("WS_RAIN_WATER_HARVESTING_INFORMATION")
                      : "Rain Water Harvesting Information"}
                  </CardHeader>
                  <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                    <Row
                      label={
                        t("WS_RAIN_WATER_HARVESTING_INFORMATION") &&
                        t("WS_RAIN_WATER_HARVESTING_INFORMATION") !== "WS_RAIN_WATER_HARVESTING_INFORMATION"
                          ? t("WS_RAIN_WATER_HARVESTING_INFORMATION")
                          : "Rain Water Harvesting Information"
                      }
                      text={`${
                        connectionDetails?.hasRainWaterHarvestingCertificate || connectionDetails?.isRainwaterHarvesting
                          ? t("CORE_COMMON_YES")
                          : t("CORE_COMMON_NO")
                      }`}
                    />
                    {(connectionDetails?.hasRainWaterHarvestingCertificate || connectionDetails?.isRainwaterHarvesting) && (
                      <Row
                        label={
                          t("WS_RAIN_WATER_HARVESTING_ADEQUACY_CERTIFICATE") &&
                          t("WS_RAIN_WATER_HARVESTING_ADEQUACY_CERTIFICATE") !== "WS_RAIN_WATER_HARVESTING_ADEQUACY_CERTIFICATE"
                            ? t("WS_RAIN_WATER_HARVESTING_ADEQUACY_CERTIFICATE")
                            : "Having Rain water harvesting Adequacy certificate?"
                        }
                        text={`${
                          connectionDetails?.hasRainWaterHarvestingAdequacyCertificate ||
                          connectionDetails?.hasAdequacyCertificate ||
                          connectionDetails?.hasCertificate
                            ? t("CORE_COMMON_YES")
                            : t("CORE_COMMON_NO")
                        }`}
                      />
                    )}
                    {(connectionDetails?.hasRainWaterHarvestingCertificate || connectionDetails?.isRainwaterHarvesting) &&
                      (connectionDetails?.hasRainWaterHarvestingAdequacyCertificate ||
                        connectionDetails?.hasAdequacyCertificate ||
                        connectionDetails?.hasCertificate) &&
                      (connectionDetails?.validityDate || connectionDetails?.validityUpTo || connectionDetails?.rwhValidityUpTo) && (
                        <Row
                          label={
                            t("WS_VALIDITY_UP_TO_DATE") && t("WS_VALIDITY_UP_TO_DATE") !== "WS_VALIDITY_UP_TO_DATE"
                              ? t("WS_VALIDITY_UP_TO_DATE")
                              : "Validity up to date"
                          }
                          text={connectionDetails?.validityDate || connectionDetails?.validityUpTo || connectionDetails?.rwhValidityUpTo || "NA"}
                        />
                      )}
                    {(() => {
                      const allDocs = [...(data?.WaterConnection?.[0]?.documents || []), ...(data?.SewerageConnections?.[0]?.documents || [])];
                      const rwhDoc = allDocs.find((doc) => {
                        const dt = (doc?.documentType || "").toUpperCase();
                        return dt.includes("RAIN") || dt.includes("HARVEST");
                      });
                      if (!rwhDoc) return null;
                      const docSubType = rwhDoc?.documentType
                        ? rwhDoc.documentType.split(".").pop().replace(/_/g, " ").toUpperCase()
                        : "RAIN WATER HARVESTING CERTIFICATE";
                      const docUid = getCleanDocNumber(
                        [
                          rwhDoc?.documentNumber,
                          rwhDoc?.additionalDetails?.documentNumber,
                          rwhDoc?.documentUid,
                          rwhDoc?.additionalDetails?.documentUid,
                          connectionDetails?.rainWaterHarvestingDocumentNumber,
                        ],
                        rwhDoc,
                      );
                      const isRwhUnmasked = !!unmaskedDocNums["rwh"];
                      return (
                        <React.Fragment>
                          <Row label={t("Rain Water Harvesting Certificate*")} text={docSubType} />
                          <Row
                            label={t("Document Number")}
                            text={
                              docUid !== "NA" ? (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                                  <span>{isRwhUnmasked ? docUid : maskDocNumber(docUid)}</span>
                                  <span
                                    onClick={() => setUnmaskedDocNums((prev) => ({ ...prev, rwh: !prev.rwh }))}
                                    title={isRwhUnmasked ? "Hide" : "Show"}
                                    style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", color: "#505A5F" }}
                                  >
                                    {isRwhUnmasked ? (
                                      <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                        <circle cx="12" cy="12" r="3"></circle>
                                      </svg>
                                    ) : (
                                      <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                        <line x1="1" y1="1" x2="23" y2="23"></line>
                                      </svg>
                                    )}
                                  </span>
                                </span>
                              ) : (
                                "NA"
                              )
                            }
                          />
                          {rwhDoc?.fileStoreId && (
                            <Row
                              label={t("Uploaded Document*")}
                              text={
                                <span
                                  style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#1f5fa8" }}
                                  onClick={() => handleViewEmployeeDoc(rwhDoc.fileStoreId)}
                                >
                                  <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                                </span>
                              }
                            />
                          )}
                        </React.Fragment>
                      );
                    })()}
                  </StatusTable>

                  <CardHeader styles={{ fontSize: "28px" }}>
                    {t("WS_SEWER_TREATMENT_PLANT_INFORMATION") && t("WS_SEWER_TREATMENT_PLANT_INFORMATION") !== "WS_SEWER_TREATMENT_PLANT_INFORMATION"
                      ? t("WS_SEWER_TREATMENT_PLANT_INFORMATION")
                      : "Sewer Treatment Plant (STP) Information"}
                  </CardHeader>
                  <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                    <Row
                      label={
                        t("WS_SEWER_TREATMENT_PLANT_INFORMATION") &&
                        t("WS_SEWER_TREATMENT_PLANT_INFORMATION") !== "WS_SEWER_TREATMENT_PLANT_INFORMATION"
                          ? t("WS_SEWER_TREATMENT_PLANT_INFORMATION")
                          : "Sewer Treatment Plant (STP) Information"
                      }
                      text={`${
                        connectionDetails?.hasSewerTreatmentPlant || connectionDetails?.isSewerTreatmentPlant || connectionDetails?.hasStp
                          ? t("CORE_COMMON_YES")
                          : t("CORE_COMMON_NO")
                      }`}
                    />
                    {(connectionDetails?.hasSewerTreatmentPlant || connectionDetails?.isSewerTreatmentPlant || connectionDetails?.hasStp) && (
                      <Row
                        label={
                          t("WS_SEWER_TREATMENT_PLANT_ADEQUACY_CERTIFICATE") &&
                          t("WS_SEWER_TREATMENT_PLANT_ADEQUACY_CERTIFICATE") !== "WS_SEWER_TREATMENT_PLANT_ADEQUACY_CERTIFICATE"
                            ? t("WS_SEWER_TREATMENT_PLANT_ADEQUACY_CERTIFICATE")
                            : "Having STP certificate issued by DPCC?"
                        }
                        text={`${
                          connectionDetails?.hasSewerTreatmentPlantAdequacyCertificate ||
                          connectionDetails?.hasStpAdequacyCertificate ||
                          connectionDetails?.applyForStpAdequacyCertificate
                            ? t("CORE_COMMON_YES")
                            : t("CORE_COMMON_NO")
                        }`}
                      />
                    )}
                    {(connectionDetails?.hasSewerTreatmentPlant || connectionDetails?.isSewerTreatmentPlant || connectionDetails?.hasStp) &&
                      (connectionDetails?.hasSewerTreatmentPlantAdequacyCertificate ||
                        connectionDetails?.hasStpAdequacyCertificate ||
                        connectionDetails?.applyForStpAdequacyCertificate) &&
                      (connectionDetails?.stpValidityDate ||
                        connectionDetails?.sewerTreatmentPlantValidityDate ||
                        connectionDetails?.stpValidityUpTo) && (
                        <Row
                          label={
                            t("WS_SEWER_TREATMENT_PLANT_VALIDITY_DATE") &&
                            t("WS_SEWER_TREATMENT_PLANT_VALIDITY_DATE") !== "WS_SEWER_TREATMENT_PLANT_VALIDITY_DATE"
                              ? t("WS_SEWER_TREATMENT_PLANT_VALIDITY_DATE")
                              : "Validity up to date"
                          }
                          text={
                            connectionDetails?.stpValidityDate ||
                            connectionDetails?.sewerTreatmentPlantValidityDate ||
                            connectionDetails?.stpValidityUpTo ||
                            "NA"
                          }
                        />
                      )}
                    {(() => {
                      const allDocs = [...(data?.WaterConnection?.[0]?.documents || []), ...(data?.SewerageConnections?.[0]?.documents || [])];
                      const stpDoc = allDocs.find((doc) => {
                        const dt = (doc?.documentType || "").toUpperCase();
                        return dt.includes("SEWER") || dt.includes("STP");
                      });
                      if (!stpDoc) return null;
                      const docSubType = stpDoc?.documentType
                        ? stpDoc.documentType.split(".").pop().replace(/_/g, " ").toUpperCase()
                        : "SEWER TREATMENT PLANT";
                      const docUid = getCleanDocNumber(
                        [
                          stpDoc?.documentNumber,
                          stpDoc?.additionalDetails?.documentNumber,
                          stpDoc?.documentUid,
                          stpDoc?.additionalDetails?.documentUid,
                          connectionDetails?.sewerTreatmentPlantDocumentNumber,
                          connectionDetails?.otherDocumentNumber,
                        ],
                        stpDoc,
                      );
                      const isStpUnmasked = !!unmaskedDocNums["stp"];
                      return (
                        <React.Fragment>
                          <Row label={t("Sewer Treatment Plant (STP) Certificate*")} text={docSubType} />
                          <Row
                            label={t("Document Number")}
                            text={
                              docUid !== "NA" ? (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                                  <span>{isStpUnmasked ? docUid : maskDocNumber(docUid)}</span>
                                  <span
                                    onClick={() => setUnmaskedDocNums((prev) => ({ ...prev, stp: !prev.stp }))}
                                    title={isStpUnmasked ? "Hide" : "Show"}
                                    style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", color: "#505A5F" }}
                                  >
                                    {isStpUnmasked ? (
                                      <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                        <circle cx="12" cy="12" r="3"></circle>
                                      </svg>
                                    ) : (
                                      <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                        <line x1="1" y1="1" x2="23" y2="23"></line>
                                      </svg>
                                    )}
                                  </span>
                                </span>
                              ) : (
                                "NA"
                              )
                            }
                          />
                          {stpDoc?.fileStoreId && (
                            <Row
                              label={t("Uploaded Document*")}
                              text={
                                <span
                                  style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#1f5fa8" }}
                                  onClick={() => handleViewEmployeeDoc(stpDoc.fileStoreId)}
                                >
                                  <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                                </span>
                              }
                            />
                          )}
                        </React.Fragment>
                      );
                    })()}
                  </StatusTable>

                  {applicationData?.dueVerification?.length > 0 && (
                    <React.Fragment>
                      <CardHeader styles={{ fontSize: "28px" }}>{t("WS_DUE_VERIFICATION_DETAILS")}</CardHeader>
                      <div style={{ overflowX: "auto", marginTop: "10px", marginBottom: "30px" }}>
                        <table style={{ width: "100%", textAlign: "left", borderCollapse: "collapse", border: "1px solid #e0e0e0" }}>
                          <thead>
                            <tr style={{ backgroundColor: "#f4f7fb", borderBottom: "2px solid #e0e0e0" }}>
                              <th style={{ padding: "12px 8px", borderBottom: "1px solid #e0e0e0" }}>{t("K No.")}</th>
                              <th style={{ padding: "12px 8px", borderBottom: "1px solid #e0e0e0" }}>{t("Full Name")}</th>
                              <th style={{ padding: "12px 8px", borderBottom: "1px solid #e0e0e0" }}>{t("Full Address")}</th>
                              <th style={{ padding: "12px 8px", borderBottom: "1px solid #e0e0e0" }}>{t("Due Amount")}</th>
                              <th style={{ padding: "12px 8px", borderBottom: "1px solid #e0e0e0" }}>{t("Total Amount")}</th>
                              <th style={{ padding: "12px 8px", borderBottom: "1px solid #e0e0e0" }}>{t("Remarks")}</th>
                              <th style={{ padding: "12px 8px", borderBottom: "1px solid #e0e0e0" }}>{t("ABG_COMMON_TABLE_COL_ACTION")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {applicationData.dueVerification.map((dueItem, index) => (
                              <tr key={`due-${index}`} style={{ borderBottom: "1px solid #e0e0e0" }}>
                                <td style={{ padding: "12px 8px" }}>{checkForNA(dueItem?.kno)}</td>
                                <td style={{ padding: "12px 8px" }}>{checkForNA(dueItem?.fullName)}</td>
                                <td style={{ padding: "12px 8px" }}>{checkForNA(dueItem?.fullAddress)}</td>
                                <td style={{ padding: "12px 8px" }}>{checkForNA(dueItem?.dueAmount)}</td>
                                <td style={{ padding: "12px 8px" }}>{checkForNA(dueItem?.totalAmount)}</td>
                                <td style={{ padding: "12px 8px" }}>{checkForNA(dueItem?.remarks)}</td>
                                <td style={{ padding: "12px 8px" }}>
                                  {Number(dueItem?.dueAmount) > 0 ||
                                  Number(dueItem?.totalAmount) > 0 ? //       pathname: `/digit-ui/citizen/payment/collect/${ //     to={{ //   <Link // <span className="link">
                                  //         applicationData?.serviceType === "WATER" || applicationData?.applicationType?.includes("WATER") ? "WS" : "SW"
                                  //       }/${dueItem?.kno?.replaceAll("/", "+")}`,
                                  //       search: `?workflow=WNS&tenantId=${applicationData?.tenantId}&ConsumerName=${dueItem?.fullName}&consumerCode=${dueItem?.kno}`,
                                  //       state: { fromApplicationDetails: true },
                                  //     }}
                                  //   >
                                  //     {t("MAKE_PAYMENT")}
                                  //   </Link>
                                  // </span>
                                  null : (
                                    <span style={{ color: "green", fontWeight: "bold" }}>{t("BILL_ALREADY_PAID")}</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </React.Fragment>
                  )}

                  {!isMutation && (
                    <React.Fragment>
                      <CardHeader styles={{ fontSize: "28px" }}>{t("WS_BANK_DETAILS")}</CardHeader>
                      <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                        <Row label={t("WS_NAME_OF_BANK")} text={`${t(checkForNA(bankDetails?.bankName))}`} />
                        <Row label={t("WS_NAME_OF_BRANCH")} text={`${t(checkForNA(bankDetails?.bankBranchName || bankDetails?.branchName))}`} />
                        <Row label={t("WS_IFSC_CODE")} text={`${t(checkForNA(bankDetails?.ifscCode))}`} />
                        <Row
                          label={t("WS_BANK_ACCOUNT_NO")}
                          text={`${t(checkForNA(bankDetails?.bankAccountNumber || bankDetails?.accountNumber))}`}
                        />
                      </StatusTable>
                    </React.Fragment>
                  )}
                  {(connData?.applicationStatus === "PENDING_FOR_CONNECTION_ACTIVATION" ||
                    connData?.applicationStatus === "CONNECTION_ACTIVATED" ||
                    meterPhotoDoc?.fileStoreId ||
                    meterWarrantyDoc?.fileStoreId ||
                    connData?.meterId ||
                    connData?.additionalDetails?.meterId ||
                    connData?.meterInstallationDate ||
                    connData?.additionalDetails?.meterInstallationDate ||
                    connData?.connectionExecutionDate ||
                    connData?.additionalDetails?.connectionExecutionDate) && (
                    <React.Fragment>
                      <CardHeader styles={{ fontSize: "28px", marginTop: "24px" }}>
                        {t("WS_ACTIVATION_DETAILS") && t("WS_ACTIVATION_DETAILS") !== "WS_ACTIVATION_DETAILS"
                          ? t("WS_ACTIVATION_DETAILS")
                          : "Activate Connection Details"}
                      </CardHeader>
                      <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                        {/* <Row
                          label={t("WS_SERV_DETAIL_CONN_TYPE")}
                          text={
                            connData?.connectionType
                              ? t(`WS_CONNECTIONTYPE_${connData?.connectionType?.toUpperCase()}`) &&
                                t(`WS_CONNECTIONTYPE_${connData?.connectionType?.toUpperCase()}`) !==
                                  `WS_CONNECTIONTYPE_${connData?.connectionType?.toUpperCase()}`
                                ? t(`WS_CONNECTIONTYPE_${connData?.connectionType?.toUpperCase()}`)
                                : connData?.connectionType
                              : "Metered"
                          }
                        /> */}
                        {/* <Row
                      label={t("WS_ADDN_DETAILS_PLUMBER_PROVIDED_BY")}
                      text={
                        (() => {
                          const pPref = connData?.additionalDetails?.detailsProvidedBy || connData?.additionalDetails?.plumberProvidedBy;
                          const isUlb =
                            pPref?.toUpperCase() === "ULB" ||
                            pPref?.toUpperCase() === "DJB" ||
                            pPref === "Delhi Jal Board" ||
                            (typeof pPref === "string" && pPref.toLowerCase().includes("jal board"));
                          return isUlb
                            ? (t("WS_PLUMBER_DJB") && t("WS_PLUMBER_DJB") !== "WS_PLUMBER_DJB" ? t("WS_PLUMBER_DJB") : "Delhi Jal Board")
                            : (t("WS_PLUMBER_SELF") && t("WS_PLUMBER_SELF") !== "WS_PLUMBER_SELF" ? t("WS_PLUMBER_SELF") : "Self");
                        })()
                      }
                    /> */}
                        {(() => {
                          const pPref = connData?.additionalDetails?.detailsProvidedBy || connData?.additionalDetails?.plumberProvidedBy;
                          const isUlb =
                            pPref?.toUpperCase() === "ULB" ||
                            pPref?.toUpperCase() === "DJB" ||
                            pPref === "Delhi Jal Board" ||
                            (typeof pPref === "string" && pPref.toLowerCase().includes("jal board"));
                          if (!isUlb) {
                            return (
                              <React.Fragment>
                                <Row
                                  label={t("WS_ADDN_DETAILS_PLUMBER_NAME_LABEL")}
                                  text={connData?.additionalDetails?.plumberName || connData?.plumberInfo?.[0]?.name || t("NA")}
                                />
                                <Row
                                  label={t("WS_ADDN_DETAILS_PLUMBER_LICENCE_NO_LABEL")}
                                  text={connData?.additionalDetails?.plumberLicenseNo || connData?.plumberInfo?.[0]?.licenseNo || t("NA")}
                                />
                                <Row
                                  label={t("WS_PLUMBER_MOBILE_NO_LABEL")}
                                  text={connData?.additionalDetails?.plumberMobileNo || connData?.plumberInfo?.[0]?.mobileNumber || t("NA")}
                                />
                              </React.Fragment>
                            );
                          } else {
                            return (
                              <Row
                                label={t("WS_NAME_OF_JE_OR_FIRM")}
                                text={
                                  connData?.additionalDetails?.nameOfJEOrFirm ||
                                  connData?.additionalDetails?.jeOrFirmName ||
                                  connData?.nameOfJEOrFirm ||
                                  connData?.plumberInfo?.[0]?.name ||
                                  t("NA")
                                }
                              />
                            );
                          }
                        })()}
                        {(() => {
                          const isMetered =
                            !connData?.connectionType ||
                            connData?.connectionType?.toUpperCase() === "METERED" ||
                            connData?.additionalDetails?.connectionType?.toUpperCase() === "METERED";
                          if (isMetered) {
                            return (
                              <React.Fragment>
                                <Row
                                  label={t("WS_METER_MAKE_LABEL")}
                                  text={connData?.additionalDetails?.meterMake || connData?.meterMake || t("NA")}
                                />
                                <Row
                                  label={t("WS_METER_NO_LABEL")}
                                  text={
                                    connData?.meterId ||
                                    connData?.meterNo ||
                                    connData?.additionalDetails?.meterId ||
                                    connData?.additionalDetails?.meterNo ||
                                    t("NA")
                                  }
                                />
                                <Row
                                  label={t("WS_METER_SIZE_LABEL")}
                                  text={connData?.additionalDetails?.meterSize || connData?.meterSize || t("NA")}
                                />
                                <Row
                                  label={t("WS_FERRULE_SIZE_LABEL")}
                                  text={connData?.additionalDetails?.ferruleSize || connData?.ferruleSize || t("NA")}
                                />
                                <Row
                                  label={t("WS_INSTALLATION_DATE_LABEL")}
                                  text={
                                    connData?.meterInstallationDate
                                      ? convertEpochToDate(connData?.meterInstallationDate)
                                      : connData?.additionalDetails?.meterInstallationDate
                                        ? convertEpochToDate(connData?.additionalDetails?.meterInstallationDate)
                                        : t("NA")
                                  }
                                />
                                <Row
                                  label={t("WS_INITIAL_METER_READING_LABEL")}
                                  text={
                                    connData?.additionalDetails?.initialMeterReading !== undefined &&
                                    connData?.additionalDetails?.initialMeterReading !== null &&
                                    connData?.additionalDetails?.initialMeterReading !== "" &&
                                    connData?.additionalDetails?.initialMeterReading !== "null"
                                      ? String(connData?.additionalDetails?.initialMeterReading)
                                      : connData?.initialMeterReading !== undefined &&
                                          connData?.initialMeterReading !== null &&
                                          connData?.initialMeterReading !== "" &&
                                          connData?.initialMeterReading !== "null"
                                        ? String(connData?.initialMeterReading)
                                        : "0"
                                  }
                                />
                              </React.Fragment>
                            );
                          }
                          return null;
                        })()}
                        {/* <Row
                          label={t("WS_SERV_DETAIL_CONN_EXECUTION_DATE")}
                          text={
                            connData?.connectionExecutionDate
                              ? convertEpochToDate(connData?.connectionExecutionDate)
                              : connData?.additionalDetails?.connectionExecutionDate
                                ? convertEpochToDate(connData?.additionalDetails?.connectionExecutionDate)
                                : t("NA")
                          }
                        /> */}
                        {(connData?.comment || connData?.comments || connData?.additionalDetails?.comments) && (
                          <Row
                            label={t("WS_COMMON_COMMENTS")}
                            text={connData?.comment || connData?.comments || connData?.additionalDetails?.comments || t("NA")}
                          />
                        )}
                        {meterPhotoDoc && (
                          <Row
                            label={t("WS_METER_PHOTO_UPLOAD_LABEL")}
                            text={
                              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "4px" }}>
                                {meterPhotoUrl ? (
                                  <a href={meterPhotoUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block" }}>
                                    <img
                                      src={meterPhotoUrl}
                                      alt={t("WS_METER_PHOTO_UPLOAD_LABEL")}
                                      style={{
                                        width: "100px",
                                        height: "100px",
                                        objectFit: "cover",
                                        borderRadius: "6px",
                                        border: "1px solid #d6d5d4",
                                        boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
                                        cursor: "pointer",
                                      }}
                                    />
                                  </a>
                                ) : (
                                  <WSDocument value={[meterPhotoDoc]} Code="METER_PHOTO" index={0} />
                                )}
                              </div>
                            }
                          />
                        )}
                        {meterWarrantyDoc && (
                          <Row
                            label={t("WS_METER_WARRANTY_REPORT_INVOICE_LABEL")}
                            text={
                              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "4px" }}>
                                {meterWarrantyUrl ? (
                                  <a
                                    href={meterWarrantyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      color: "#a82227",
                                      textDecoration: "none",
                                      fontWeight: "600",
                                      cursor: "pointer",
                                    }}
                                  >
                                    <PDFSvg style={{ width: "24px", height: "24px", marginRight: "8px" }} />
                                    <span>{t("CS_COMMON_VIEW") || "View"}</span>
                                  </a>
                                ) : (
                                  <WSDocument value={[meterWarrantyDoc]} Code="METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" index={1} />
                                )}
                              </div>
                            }
                          />
                        )}
                      </StatusTable>
                    </React.Fragment>
                  )}
                </React.Fragment>
              ) : (
                <React.Fragment>
                  {/* Existing Consumer / Connection Details */}
                  <CardHeader styles={{ fontSize: "28px" }}>
                    {t("WS_EXISTING_CONSUMER_DETAILS_HEADER", "Existing Consumer / Connection Details")}
                  </CardHeader>
                  <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                    <Row label={t("WS_ACK_COMMON_CONNECTION_NO", "Consumer Number")} text={applicationData?.connectionNo || t("NA")} />
                    <Row
                      label={t("WS_REGISTERED_CONSUMER_NAME", "Registered Consumer Name")}
                      text={getMaskedName(
                        additionalDetails?.existingUser ||
                          additionalDetails?.ownerName ||
                          PTData?.Properties?.[0]?.owners?.[0]?.name ||
                          applicationData?.connectionHolders?.find((h) => h?.isPrimaryOwner)?.name ||
                          applicationData?.connectionHolders?.[0]?.name,
                      )}
                    />
                    <Row
                      label={t("WS_REGISTERED_MOBILE_NUMBER", "Registered Mobile Number")}
                      text={getMaskedPhone(
                        additionalDetails?.ownerContactNumber ||
                          PTData?.Properties?.[0]?.owners?.[0]?.mobileNumber ||
                          additionalDetails?.ownerMobileNumber ||
                          applicationData?.mobileNumber,
                      )}
                    />
                    <Row
                      label={t("WS_SERV_DETAIL_METER_NO", "Meter Number")}
                      text={getMaskedMeterNumber(applicationData?.meterId || additionalDetails?.meterNo || additionalDetails?.meterId)}
                    />
                    <Row
                      label={t("WS_PROPERTY_ADDRESS_LABEL", "Property Address")}
                      text={
                        additionalDetails?.completeAddress ||
                        additionalDetails?.addressType ||
                        (PTData?.Properties?.[0]?.address
                          ? [
                              PTData.Properties[0].address.doorNo,
                              PTData.Properties[0].address.buildingName,
                              PTData.Properties[0].address.street,
                              PTData.Properties[0].address.locality?.name,
                              PTData.Properties[0].address.city,
                              PTData.Properties[0].address.pincode,
                            ]
                              .filter(Boolean)
                              .join(", ")
                          : t("NA"))
                      }
                      textStyle={{ wordBreak: "break-word" }}
                    />
                  </StatusTable>

                  {/* Transferee (New Owner) Details */}
                  <CardHeader styles={{ fontSize: "28px" }}>
                    {t("WS_MUTATION_NEW_CONSUMER_DETAILS_HEADER", "Transferee (New Owner) Details")}
                  </CardHeader>
                  <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                    <Row
                      label={t("WS_NEW_CONSUMER_NAME", "New Consumer Name")}
                      text={
                        [
                          applicationData?.connectionHolders?.[0]?.name,
                          applicationData?.connectionHolders?.[0]?.middleName,
                          applicationData?.connectionHolders?.[0]?.lastName,
                        ]
                          .filter(Boolean)
                          .join(" ") ||
                        additionalDetails?.proposedNewConsumerName ||
                        t("NA")
                      }
                    />
                    <Row
                      label={t("CORE_COMMON_MOBILE_NUMBER", "Mobile Number")}
                      text={applicationData?.connectionHolders?.[0]?.mobileNumber || additionalDetails?.newOwnerMobileNumber || t("NA")}
                    />
                    <Row
                      label={t("WS_EMAIL_ID", "Email ID")}
                      text={applicationData?.connectionHolders?.[0]?.emailId || additionalDetails?.emailId || t("NA")}
                    />
                    <Row
                      label={t("WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL", "Gender")}
                      text={
                        applicationData?.connectionHolders?.[0]?.gender
                          ? t(`GENDER_${applicationData?.connectionHolders?.[0]?.gender}`, applicationData?.connectionHolders?.[0]?.gender)
                          : t("NA")
                      }
                    />
                    {/* <Row
                      label={t("WS_REASON_FOR_TRANSFER", "Reason for Name Change / Mutation")}
                      text={getReasonName(additionalDetails?.reasonForNameChange || additionalDetails?.reason)}
                    /> */}
                  </StatusTable>
                </React.Fragment>
              )}

              {!isDisconnectionExecuted && !isDisconnectionPaymentPending && (
                <React.Fragment>
                  <CardHeader styles={{ fontSize: "28px" }}>{t("WS_COMMON_DOCUMENT_DETAILS")}</CardHeader>
                  {data?.WaterConnection?.[0]?.documents &&
                    getEnrichedDocuments(data?.WaterConnection?.[0]?.documents)
                      .filter((doc) => {
                        const dt = (doc?.documentType || "").toUpperCase();
                        if (isMutation) {
                          return (
                            !dt.includes("METER") &&
                            !dt.includes("SIGN") &&
                            !dt.includes("EMPLOYEE") &&
                            !dt.includes("SEWER") &&
                            !dt.includes("STP") &&
                            !dt.includes("RAIN") &&
                            !dt.includes("HARVEST")
                          );
                        }
                        return (
                          dt !== "METER_PHOTO" &&
                          dt !== "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" &&
                          !dt.includes("DJB_EMPLOYEE") &&
                          !dt.includes("EMPLOYEE_ID") &&
                          !dt.includes("SEWER") &&
                          !dt.includes("STP") &&
                          !dt.includes("RAIN") &&
                          !dt.includes("HARVEST")
                        );
                      })
                      .reduce((acc, current) => {
                        const x = acc.find((item) => item.documentType === current.documentType);
                        if (!x) {
                          return acc.concat([current]);
                        } else {
                          return acc;
                        }
                      }, [])
                      .sort((a, b) => getDocSortWeight(a) - getDocSortWeight(b))
                      .map((doc, index, array) => (
                        <div key={`doc-${index}`}>
                          {
                            <div>
                              <CardSectionHeader>{getDocumentSectionHeader(doc?.documentType)}</CardSectionHeader>
                              <StatusTable>
                                {
                                  <WSDocument
                                    value={getEnrichedDocuments(data?.WaterConnection?.[0]?.documents)}
                                    Code={doc?.documentType}
                                    index={index}
                                  />
                                }
                                {array.length != index + 1 ? (
                                  <hr
                                    style={{ color: "#cccccc", backgroundColor: "#cccccc", height: "2px", marginTop: "20px", marginBottom: "20px" }}
                                  />
                                ) : null}
                              </StatusTable>
                            </div>
                          }
                        </div>
                      ))}
                  {data?.SewerageConnections?.[0]?.documents &&
                    getEnrichedDocuments(data?.SewerageConnections?.[0]?.documents)
                      .filter((doc) => {
                        const dt = (doc?.documentType || "").toUpperCase();
                        if (isMutation) {
                          return (
                            !dt.includes("METER") &&
                            !dt.includes("SIGN") &&
                            !dt.includes("EMPLOYEE") &&
                            !dt.includes("SEWER") &&
                            !dt.includes("STP") &&
                            !dt.includes("RAIN") &&
                            !dt.includes("HARVEST")
                          );
                        }
                        return (
                          dt !== "METER_PHOTO" &&
                          dt !== "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" &&
                          !dt.includes("DJB_EMPLOYEE") &&
                          !dt.includes("EMPLOYEE_ID") &&
                          !dt.includes("SEWER") &&
                          !dt.includes("STP") &&
                          !dt.includes("RAIN") &&
                          !dt.includes("HARVEST")
                        );
                      })
                      .reduce((acc, current) => {
                        const x = acc.find((item) => item.documentType === current.documentType);
                        if (!x) {
                          return acc.concat([current]);
                        } else {
                          return acc;
                        }
                      }, [])
                      .sort((a, b) => getDocSortWeight(a) - getDocSortWeight(b))
                      .map((doc, index, array) => (
                        <div key={`doc-${index}`}>
                          {
                            <div>
                              <CardSectionHeader>{getDocumentSectionHeader(doc?.documentType)}</CardSectionHeader>
                              <StatusTable>
                                {
                                  <WSDocument
                                    value={getEnrichedDocuments(data?.SewerageConnections?.[0]?.documents)}
                                    Code={doc?.documentType}
                                    index={index}
                                  />
                                }
                                {array.length != index + 1 ? (
                                  <hr style={{ color: "white", backgroundColor: "white", height: "2px", marginTop: "20px", marginBottom: "20px" }} />
                                ) : null}
                              </StatusTable>
                            </div>
                          }
                        </div>
                      ))}
                </React.Fragment>
              )}

              {citizenWorkflowRemarks.length > 0 && (
                <div
                  style={{
                    marginTop: "24px",
                    marginBottom: "16px",
                    border: "1px solid #cbd5e1",
                    borderLeft: "4px solid #1f5fa8",
                    borderRadius: "6px",
                    backgroundColor: "#f8fafc",
                    overflow: "hidden",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowWorkflowRemarks((prev) => !prev)}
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
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "14px", fontWeight: "700", color: "#1f5fa8", textTransform: "uppercase", letterSpacing: "0.02em" }}>
                        {t("Workflow Remarks Summary")}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: "999px",
                          fontSize: "11px",
                          fontWeight: "700",
                          backgroundColor: "#e0f2fe",
                          color: "#0369a1",
                          border: "1px solid #bae6fd",
                        }}
                      >
                        {citizenWorkflowRemarks.length}
                      </span>
                    </div>
                    <span style={{ fontSize: "13px", fontWeight: "600", color: "#1f5fa8", whiteSpace: "nowrap" }}>
                      {showWorkflowRemarks ? `${t("Hide")} ▲` : `${t("View Remarks")} ▼`}
                    </span>
                  </button>
                  {showWorkflowRemarks && (
                    <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: "10px", borderTop: "1px solid #cbd5e1" }}>
                      {citizenWorkflowRemarks.map((item) => (
                        <div
                          key={item.key}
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
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "13px", fontWeight: "700", color: "#1f5fa8" }}>{item.stateLabel}</span>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "12px", color: "#64748b" }}>
                              {item.actorName && (
                                <span>
                                  <strong style={{ color: "#475569" }}>{t("By")}:</strong> {item.actorName}
                                </span>
                              )}
                              {item.dateStr && <span>{item.dateStr}</span>}
                            </div>
                          </div>
                          <div style={{ fontSize: "13px", color: "#0B0C0C" }}>
                            <strong style={{ color: "#475569" }}>{t("Remark")}:</strong> {item.commentText}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {citizenApprovalChecklist.length > 0 && (
                <div
                  style={{
                    marginTop: "12px",
                    marginBottom: "16px",
                    border: "1px solid #cbd5e1",
                    borderLeft: "4px solid #1f5fa8",
                    borderRadius: "6px",
                    backgroundColor: "#f8fafc",
                    overflow: "hidden",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowApprovalChecklist((prev) => !prev)}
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
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "14px", fontWeight: "700", color: "#1f5fa8", textTransform: "uppercase", letterSpacing: "0.02em" }}>
                        {t("Approval Checklist (JE Verification)")}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: "999px",
                          fontSize: "11px",
                          fontWeight: "700",
                          backgroundColor: "#e0f2fe",
                          color: "#0369a1",
                          border: "1px solid #bae6fd",
                        }}
                      >
                        {`${citizenApprovalChecklist.length} ${t("Answered")}`}
                      </span>
                    </div>
                    <span style={{ fontSize: "13px", fontWeight: "600", color: "#1f5fa8", whiteSpace: "nowrap" }}>
                      {showApprovalChecklist ? `${t("Hide")} ▲` : `${t("View Checklist")} ▼`}
                    </span>
                  </button>
                  {showApprovalChecklist && (
                    <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: "10px", borderTop: "1px solid #cbd5e1" }}>
                      {citizenApprovalChecklist.map((item) => {
                        const isYes = item.value === true;
                        return (
                          <div
                            key={item.key}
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
                                {item.label}
                              </span>
                              <span
                                style={{
                                  padding: "2px 10px",
                                  borderRadius: "999px",
                                  fontSize: "11px",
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
                            {item.remark && String(item.remark).trim() && (
                              <div style={{ fontSize: "12px", color: "#505a5f" }}>
                                <strong style={{ color: "#0B0C0C" }}>{t("Remarks")}:</strong> {item.remark}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {data?.WaterConnection?.[0]?.applicationStatus === "PENDING_FOR_PAYMENT" ||
              data?.WaterConnection?.[0]?.applicationStatus === "PENDING_FOR_FINAL_PAYMENT" ||
              data?.WaterConnection?.[0]?.applicationStatus === "PENDING_FOR_ADDITIONAL_PAYMENT" ||
              data?.WaterConnection?.[0]?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_ZRO" ||
              data?.WaterConnection?.[0]?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_EE" ||
              data?.WaterConnection?.[0]?.applicationStatus?.includes?.("PENDING_FOR_INFRA_PAYMENT") ||
              data?.SewerageConnections?.[0]?.applicationStatus === "PENDING_FOR_PAYMENT" ||
              data?.SewerageConnections?.[0]?.applicationStatus === "PENDING_FOR_FINAL_PAYMENT" ||
              data?.SewerageConnections?.[0]?.applicationStatus === "PENDING_FOR_ADDITIONAL_PAYMENT" ||
              data?.SewerageConnections?.[0]?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_ZRO" ||
              data?.SewerageConnections?.[0]?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_EE" ||
              data?.SewerageConnections?.[0]?.applicationStatus?.includes?.("PENDING_FOR_INFRA_PAYMENT") ? (
                <div style={{ marginTop: "10px" }}>
                  <SubmitBar
                    label={t("MAKE_PAYMENT")}
                    onSubmit={() => {
                      const bService =
                        paymentDetails?.data?.Bill?.[0]?.businessService ||
                        (applicationNobyData?.includes("SW") ? "SW.ONE_TIME_FEE" : "WS.ONE_TIME_FEE");
                      const cCode = paymentDetails?.data?.Bill?.[0]?.consumerCode || applicationNobyData;
                      navigate(
                        {
                          pathname: `/digit-ui/citizen/payment/collect/${bService}/${stringReplaceAll(cCode, "/", "+")}`,
                          search: `?workflow=WNS&tenantId=${
                            data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId
                          }&ConsumerName=${
                            data?.WaterConnection?.[0]?.connectionHolders?.map((owner) => owner.name).join(",") ||
                            data?.SewerageConnections?.[0]?.connectionHolders?.map((owner) => owner.name).join(",") ||
                            PTData?.Properties?.[0]?.owners?.map((owner) => owner.name).join(",")
                          }&isDisoconnectFlow=${applicationNobyData?.includes("DC") ? true : false}&consumerCode=${cCode}`,
                        },
                        { state: { fromApplicationDetails: true } },
                      );
                    }}
                  />
                </div>
              ) : null}
              {(!data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") &&
                data?.WaterConnection?.[0]?.applicationStatus.includes("PENDING_FOR_CITIZEN_ACTION")) ||
              (!data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT") &&
                data?.SewerageConnections?.[0]?.applicationStatus.includes("PENDING_FOR_CITIZEN_ACTION")) ? (
                <Link
                  to={{
                    pathname: isMutation
                      ? `/digit-ui/citizen/ws/mutation-application`
                      : `/digit-ui/citizen/ws/edit-application/${data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId}`,
                    search: isMutation
                      ? `?applicationNumber=${data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo}&tenantId=${
                          data?.WaterConnection?.[0]?.tenantId || data?.SewerageConnections?.[0]?.tenantId
                        }&service=${data?.WaterConnection?.[0] ? "WATER" : "SEWERAGE"}&propertyId=${
                          data?.WaterConnection?.[0]?.propertyId || data?.SewerageConnections?.[0]?.propertyId
                        }`
                      : "",
                    state: { id: `${data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo}` },
                  }}
                >
                  <SubmitBar label={t("COMMON_EDIT")} />
                </Link>
              ) : null}
              {(data?.WaterConnection?.[0]?.applicationType?.includes("DISCONNECT") &&
                data?.WaterConnection?.[0]?.applicationStatus.includes("PENDING_FOR_CITIZEN_ACTION")) ||
              (data?.SewerageConnections?.[0]?.applicationType?.includes("DISCONNECT") &&
                data?.SewerageConnections?.[0]?.applicationStatus.includes("PENDING_FOR_CITIZEN_ACTION")) ? (
                <Link
                  to={{
                    pathname: `/digit-ui/citizen/ws/resubmit-disconnect-application`,
                    state: { id: `${data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo}` },
                  }}
                >
                  <SubmitBar
                    label={t("RESUBMIT_APPLICATION")}
                    onSubmit={Digit.SessionStorage.set(
                      "WS_DISCONNECTION",
                      applicationNobyData?.includes("SW")
                        ? {
                            applicationData: data?.SewerageConnections?.[0],
                            serviceType: "SEWERAGE",
                            WSDisconnectionForm: {
                              type: data?.SewerageConnections?.[0]?.isDisconnectionTemporary
                                ? {
                                    code: "type",
                                    value: {
                                      name: "Temporary",
                                      i18nKey: "WS_DISCONNECTIONTYPE_TEMPORARY",
                                      active: true,
                                      code: "Temporary",
                                    },
                                  }
                                : {
                                    code: "type",
                                    value: {
                                      name: "Permanent",
                                      i18nKey: "WS_DISCONNECTIONTYPE_PERMANENT",
                                      active: true,
                                      code: "Permanent",
                                    },
                                  },
                              date: convertEpochToDateDMY(data?.SewerageConnections?.[0]?.dateEffectiveFrom, true),
                              reason: {
                                code: "reason",
                                value: data?.SewerageConnections?.[0]?.disconnectionReason,
                              },
                              documents: data?.SewerageConnections?.[0]?.documents,
                            },
                          }
                        : {
                            applicationData: data?.WaterConnection?.[0],
                            serviceType: "WATER",
                            WSDisconnectionForm: {
                              type: data?.WaterConnection?.[0]?.isDisconnectionTemporary
                                ? {
                                    code: "type",
                                    value: {
                                      name: "Temporary",
                                      i18nKey: "WS_DISCONNECTIONTYPE_TEMPORARY",
                                      active: true,
                                      code: "Temporary",
                                    },
                                  }
                                : {
                                    code: "type",
                                    value: {
                                      name: "Permanent",
                                      i18nKey: "WS_DISCONNECTIONTYPE_PERMANENT",
                                      active: true,
                                      code: "Permanent",
                                    },
                                  },
                              date: convertEpochToDateDMY(data?.WaterConnection?.[0]?.dateEffectiveFrom, true),
                              reason: {
                                code: "reason",
                                value: data?.WaterConnection?.[0]?.disconnectionReason,
                              },
                              documents: data?.WaterConnection?.[0]?.documents,
                            },
                          },
                    )}
                  />
                </Link>
              ) : null}
              {(() => {
                const targetApp = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
                const isDisconnectionApp = targetApp?.applicationType?.includes("DISCONNECT") || targetApp?.applicationNo?.includes("DC");
                const appt = isDisconnectionApp
                  ? targetApp?.additionalDetails?.disconnectionAppointment || localAppointment
                  : isBulkConnection(targetApp)
                    ? targetApp?.additionalDetails?.connectionAppointment || localConnectionAppointment
                    : null;
                if (!appt || (appt.status !== "SCHEDULED" && !appt.isConfirmed)) return null;

                const fmt = (ep) =>
                  new Date(ep).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                  });
                const slotText = appt.slotStartEpoch && appt.slotEndEpoch ? `${fmt(appt.slotStartEpoch)} – ${fmt(appt.slotEndEpoch)}` : t("NA");
                const dateText = appt.slotStartEpoch ? convertEpochToDate(appt.slotStartEpoch) : t("NA");

                return (
                  <div
                    style={{
                      backgroundColor: "#ECFDF5",
                      border: "1px solid #6EE7B7",
                      borderLeft: "4px solid #059669",
                      borderRadius: "6px",
                      padding: "12px 16px",
                      marginTop: "12px",
                      marginBottom: "16px",
                      width: "fit-content",
                      maxWidth: "100%",
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                    }}
                  >
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#065F46" }}>
                      {t(isDisconnectionApp ? "Disconnection Appointment Scheduled" : "Connection Appointment Scheduled")}
                    </div>
                    <div style={{ fontSize: "13px", color: "#047857" }}>
                      <strong>{t("Date")}:</strong> {dateText} &nbsp;|&nbsp; <strong>{t("Time Slot")}:</strong> {slotText}
                    </div>
                    {(appt.zroName || appt.zone) && (
                      <div style={{ fontSize: "12px", color: "#065F46" }}>
                        {appt.zroName && (
                          <span>
                            <strong>{t("ZRO")}:</strong> {appt.zroName}
                            {appt.zroMobileNumber ? ` (${appt.zroMobileNumber})` : ""}
                          </span>
                        )}
                        {appt.zroName && appt.zone ? " | " : ""}
                        {appt.zone && (
                          <span>
                            <strong>{t("Zone")}:</strong> {appt.zone}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
              {(() => {
                const disconnectionApp = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
                const isDisconnectionPending =
                  disconnectionApp?.applicationType?.includes("DISCONNECT") &&
                  disconnectionApp?.applicationStatus?.includes("PENDING_FOR_DISCONNECTION_EXECUTION");
                if (!isDisconnectionPending) return null;

                const appointment = disconnectionApp?.additionalDetails?.disconnectionAppointment || localAppointment;
                const isAppointmentScheduled = Boolean(appointment?.status === "SCHEDULED" || appointment?.isConfirmed);

                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
                      <SubmitBar
                        label={isAppointmentScheduled ? t("Reschedule Disconnection") : t("Schedule Disconnection")}
                        onSubmit={() => setShowDisconnectionModal(true)}
                      />
                      {isAppointmentScheduled ? (
                        <Link
                          to={{
                            pathname: `/digit-ui/citizen/ws/execute-disconnection`,
                            state: {
                              applicationData: disconnectionApp,
                              action: { action: "EXECUTE_DISCONNECTION" },
                              serviceType: data?.WaterConnection?.[0] ? "WATER" : "SEWERAGE",
                            },
                          }}
                        >
                          <SubmitBar label={t("WS_EXECUTE_DISCONNECTION")} />
                        </Link>
                      ) : (
                        <SubmitBar label={t("WS_EXECUTE_DISCONNECTION")} disabled={true} />
                      )}
                    </div>
                    {!isAppointmentScheduled && (
                      <span style={{ fontSize: "13px", color: "#B45309", fontWeight: "500" }}>
                        {t("Please schedule a disconnection appointment first to enable Execute Disconnection.")}
                      </span>
                    )}
                  </div>
                );
              })()}
              {data?.WaterConnection?.[0]?.applicationStatus?.includes("PENDING_FOR_METER_INSTALLATION") ||
              data?.SewerageConnections?.[0]?.applicationStatus?.includes("PENDING_FOR_METER_INSTALLATION") ||
              data?.WaterConnection?.[0]?.applicationStatus?.includes("PENDING_FOR_RECONNECTION_EXECUTION") ||
              data?.SewerageConnections?.[0]?.applicationStatus?.includes("PENDING_FOR_RECONNECTION_EXECUTION")
                ? (() => {
                    const isPendingMeter =
                      data?.WaterConnection?.[0]?.applicationStatus?.includes("PENDING_FOR_METER_INSTALLATION") ||
                      data?.SewerageConnections?.[0]?.applicationStatus?.includes("PENDING_FOR_METER_INSTALLATION");
                    const targetApp = data?.WaterConnection?.[0] || data?.SewerageConnections?.[0];
                    const isBulkMeterPending = isPendingMeter && isBulkConnection(targetApp);
                    const connAppt = targetApp?.additionalDetails?.connectionAppointment || localConnectionAppointment;
                    const isConnAppointmentScheduled = Boolean(connAppt?.status === "SCHEDULED" || connAppt?.isConfirmed);
                    const isMeterDisabled = isBulkMeterPending && !isConnAppointmentScheduled;

                    return (
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
                          {isBulkMeterPending && (
                            <SubmitBar
                              label={isConnAppointmentScheduled ? t("Reschedule Connection") : t("Schedule Connection")}
                              onSubmit={() => setShowConnectionModal(true)}
                            />
                          )}
                          <button
                            type="button"
                            disabled={isMeterDisabled}
                            style={{
                              padding: "12px 24px",
                              background: isMeterDisabled ? "#9CA3AF" : "#1f5fa8",
                              color: "#ffffff",
                              border: "none",
                              borderRadius: "4px",
                              fontWeight: 700,
                              fontSize: "14px",
                              letterSpacing: "0.04em",
                              cursor: isMeterDisabled ? "not-allowed" : "pointer",
                              display: "inline-block",
                            }}
                            onClick={() => {
                              if (isMeterDisabled) return;
                              const currentAction = isPendingMeter ? "ENTER_METER_DETAILS" : "ACTIVATE_CONNECTION";
                              navigate(
                                {
                                  pathname: `/digit-ui/citizen/ws/activate-connection`,
                                  search: `?applicationNumber=${data?.WaterConnection?.[0]?.applicationNo || data?.SewerageConnections?.[0]?.applicationNo}&service=${data?.WaterConnection?.[0] ? "WATER" : "SEWERAGE"}&action=${currentAction}`,
                                },
                                {
                                  state: {
                                    applicationData: data?.WaterConnection?.[0] || data?.SewerageConnections?.[0],
                                    action: currentAction,
                                  },
                                },
                              );
                            }}
                          >
                            {isPendingMeter ? t("CS_PENDING_FOR_METER_INSTALLATION") : t("WS_ACTIVATE_CONNECTION")}
                          </button>
                        </div>
                        {isMeterDisabled && (
                          <span style={{ fontSize: "13px", color: "#B45309", fontWeight: "500" }}>
                            {t("Please schedule a connection appointment first to enable Meter Installation.")}
                          </span>
                        )}
                      </div>
                    );
                  })()
                : null}
            </div>
          </Card>
        </div>
      </div>
      {showDocModal && (
        <Modal
          open={showDocModal}
          headerBarMain={t("WS_VIEW_DOCUMENT") || "View Document"}
          headerBarEnd={
            <div onClick={() => setShowDocModal(false)} style={{ cursor: "pointer", padding: "5px" }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#505A5F" width="24" height="24">
                <path d="M0 0h24v24H0V0z" fill="none" />
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
              </svg>
            </div>
          }
          actionCancelOnSubmit={() => setShowDocModal(false)}
          actionCancelLabel={t("CS_COMMON_CLOSE") || "Close"}
          actionSaveOnSubmit={() => window.open(docFileUrl, "_blank")}
          actionSaveLabel={t("CS_COMMON_OPEN_IN_NEW_TAB") || "Open Full"}
          hideSubmit={!docFileUrl}
          width="800px"
        >
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", minHeight: "300px" }}>
            {docFileType === "pdf" ? (
              <iframe src={docFileUrl} title="Document Preview" width="100%" height="500px" style={{ border: "none" }} />
            ) : (
              <img
                src={docFileUrl}
                alt="Document Preview"
                style={{ maxWidth: "100%", maxHeight: "500px", objectFit: "contain", borderRadius: "4px" }}
              />
            )}
          </div>
        </Modal>
      )}
      {showDisconnectionModal && (data?.WaterConnection?.[0] || data?.SewerageConnections?.[0]) && (
        <DisconnectionAppointmentModal
          application={data?.WaterConnection?.[0] || data?.SewerageConnections?.[0]}
          t={t}
          onClose={() => setShowDisconnectionModal(false)}
          onSuccess={(successMsg, savedAppointment) => {
            setShowDisconnectionModal(false);
            setLocalAppointment(savedAppointment);
            setAppointmentToast({ key: "success", message: successMsg });
            if (typeof revalidate === "function") revalidate();
          }}
        />
      )}
      {showConnectionModal && (data?.WaterConnection?.[0] || data?.SewerageConnections?.[0]) && (
        <ConnectionAppointmentModal
          application={data?.WaterConnection?.[0] || data?.SewerageConnections?.[0]}
          t={t}
          onClose={() => setShowConnectionModal(false)}
          onSuccess={(successMsg, savedAppointment) => {
            setShowConnectionModal(false);
            setLocalConnectionAppointment(savedAppointment);
            setAppointmentToast({ key: "success", message: successMsg });
            if (typeof revalidate === "function") revalidate();
          }}
        />
      )}
      {appointmentToast && (
        <Toast
          error={appointmentToast.key === "error"}
          warning={appointmentToast.key === "warning"}
          success={appointmentToast.key === "success"}
          label={appointmentToast.message}
          onClose={() => setAppointmentToast(null)}
          isDleteBtn={true}
        />
      )}
    </React.Fragment>
  );
};

export default WSApplicationDetails;
