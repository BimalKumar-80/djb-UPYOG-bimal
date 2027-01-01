import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { CardSubHeader, PDFSvg, StatusTable, Row, ViewsIcon, Modal } from "@djb25/digit-ui-react-components";
import { hasDAVerifiedInWorkflow, checkCameFromCitizenAction } from "./WSApprovalChecklist";

function PropertyDocuments({
  documents,
  svgStyles = {},
  isSendBackFlow = false,
  applicationStatus,
  applicationData,
  businessService,
  workflowDetails,
  docCheckedMap,
  onDocCheck,
  parentHandlesVerification = false,
  docVerificationMap,
  onDocVerifyChange,
  isPendingDAStatus: propIsPendingDAStatus,
}) {
  const { t } = useTranslation();
  const [filesArray, setFilesArray] = useState(() => []);
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const [pdfFiles, setPdfFiles] = useState({});
  const [modalFile, setModalFile] = useState(null);
  const [checkedMap, setCheckedMap] = useState({});
  const [localDocVerifyMap, setLocalDocVerifyMap] = useState({});
  const [unmaskedDocNums, setUnmaskedDocNums] = useState({});

  const isEmployeeSide = typeof window !== "undefined" && !window.location.href.includes("/citizen");
  const isPendingDAStatus =
    propIsPendingDAStatus !== undefined
      ? propIsPendingDAStatus
      : isEmployeeSide &&
        (applicationStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
          applicationStatus === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
          workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
          workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
          workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION");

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

  const isDAState =
    applicationStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    applicationStatus === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    applicationStatus === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    applicationStatus === "WF_PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    applicationStatus === "PENDING_FOR_DA_VERIFICATION" ||
    applicationStatus === "WF_PENDING_FOR_DA_VERIFICATION" ||
    String(applicationStatus).toUpperCase().includes("DEALING_ASSIST") ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_DA_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_DA_VERIFICATION" ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("DEALING_ASSIST");

  const isZROState =
    applicationStatus === "PENDING_FOR_ZRO_APPROVAL" ||
    applicationStatus === "WF_PENDING_FOR_ZRO_APPROVAL" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_ZRO_APPROVAL" ||
    workflowDetails?.data?.actionState?.state === "WF_PENDING_FOR_ZRO_APPROVAL" ||
    String(applicationStatus).toUpperCase().includes("ZRO_APPROVAL") ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("ZRO_APPROVAL");

  const hasDAVerified = hasDAVerifiedInWorkflow(applicationData, workflowDetails);
  const cameFromCitizenAction = checkCameFromCitizenAction(applicationData, workflowDetails);

  const defaultChecked =
    applicationStatus === "PENDING_FOR_CONNECTION_ACTIVATION" ||
    (!cameFromCitizenAction && isZROState && hasDAVerified);

  const isConnectionActivationState =
    applicationStatus === "PENDING_FOR_CONNECTION_ACTIVATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_CONNECTION_ACTIVATION" ||
    String(applicationStatus || "").toUpperCase().includes("CONNECTION_ACTIVATION") ||
    String(workflowDetails?.data?.actionState?.state || "").toUpperCase().includes("CONNECTION_ACTIVATION");

  const isMutationZROState =
    isMutation &&
    (applicationStatus === "PENDING_APPROVAL_FOR_MUTATION" ||
      workflowDetails?.data?.actionState?.state === "PENDING_APPROVAL_FOR_MUTATION" ||
      workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_APPROVAL_FOR_MUTATION");

  const isMeterVerificationStage =
    !isMutation &&
    (String(applicationStatus || "").toUpperCase().includes("METER_VERIFICATION") ||
      String(workflowDetails?.data?.actionState?.state || "").toUpperCase().includes("METER_VERIFICATION"));

  const isMeterInstallationStage =
    !isMutation &&
    (String(applicationStatus || "").toUpperCase().includes("METER_INSTALLATION") ||
      String(workflowDetails?.data?.actionState?.state || "").toUpperCase().includes("METER_INSTALLATION"));

  const isCheckboxDisabled =
    window.location.href.includes("citizen") ||
    isZROState ||
    isMutationZROState ||
    isConnectionActivationState ||
    isMeterVerificationStage ||
    isMeterInstallationStage;

  useEffect(() => {
    if (parentHandlesVerification) return;
    let requiredDocsCount = 0;
    let checkedCount = 0;

    documents?.forEach(document => {
      document?.values?.forEach(value => {
        const isMeter =
          value.title === "WS_METER_PHOTO_UPLOAD_LABEL" ||
          value?.documentType?.includes("METER_PHOTO") ||
          value.title === "WS_METER_WARRANTY_REPORT_INVOICE_LABEL" ||
          value?.documentType?.includes("METER_WARRANTY") ||
          value?.documentType?.includes("METER");
        const isSectionDoc =
          value.title === "WS_DJB_EMPLOYEE_ID" ||
          value?.documentType?.includes("DJB_EMPLOYEE") ||
          value?.documentType?.includes("EMPLOYEE_ID") ||
          value?.documentType?.includes("SEWER") ||
          value?.documentType?.includes("STP") ||
          value?.documentType?.includes("RAIN") ||
          value?.documentType?.includes("HARVEST");
        if (!value.isPhoto && !isMeter && !isSectionDoc) {
          requiredDocsCount++;
          const isChecked = (docCheckedMap ? docCheckedMap[value?.fileStoreId] : checkedMap[value?.fileStoreId]) ?? value?.isVerified ?? value?.originalDoc?.isVerified ?? defaultChecked;
          if (isChecked) {
            checkedCount++;
          }
        }
      });
    });

    const allChecked = requiredDocsCount === 0 || checkedCount === requiredDocsCount;
    const isDocVerifState = 
      isNewConn
        ? isDAState || (isZROState && hasDAVerified) || (isZROState && cameFromCitizenAction)
        : (!applicationStatus || 
           applicationStatus === "PENDING_FOR_DOCUMENT_VERIFICATION" || 
           applicationStatus === "PENDING_APPROVAL_FOR_MUTATION" ||
           applicationStatus === "PENDING_FOR_ZRO_APPROVAL" ||
           applicationStatus === "PENDING_FOR_CITIZEN_ACTION" ||
           applicationStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
           applicationStatus === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION");
    const finalVerified = isDocVerifState ? allChecked : true;

    window.isDocumentsVerified = finalVerified;
    window.dispatchEvent(new CustomEvent("DOCUMENTS_VERIFIED", { detail: finalVerified }));
  }, [checkedMap, docCheckedMap, documents, applicationStatus, isNewConn, isDAState, isZROState, hasDAVerified, parentHandlesVerification]);

  useEffect(() => {
    let acc = [];
    documents?.forEach((element) => {
      acc = [...acc, ...(element.values ? element.values : [])];
    });
    setFilesArray(acc?.map((value) => value?.fileStoreId));
  }, [documents]);

  useEffect(() => {
    if (filesArray?.length && documents?.[0]?.BS === "BillAmend") {
      Digit.UploadServices.Filefetch(filesArray, Digit.ULBService.getCurrentTenantId()).then((res) => {
        setPdfFiles(res?.data);
      });
    } else if (filesArray?.length) {
      Digit.UploadServices.Filefetch(filesArray, Digit.ULBService.getStateId()).then((res) => {
        setPdfFiles(res?.data);
      });
    }
  }, [filesArray]);

  const checkLocation =
    window.location.href.includes("employee/tl") || window.location.href.includes("/obps") || window.location.href.includes("employee/ws");
  const isWSLocation = window.location.href.includes("/ws/") || window.location.href.includes("employee/ws") || window.location.href.includes("citizen/ws");
  const isStakeholderApplication = window.location.href.includes("stakeholder");

  const isJEState =
    applicationStatus === "PENDING_FOR_JE_VERIFICATION" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_JE_VERIFICATION" ||
    String(applicationStatus).toUpperCase().includes("JE_VERIF") ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("JE_VERIF");

  const isEEState =
    applicationStatus === "PENDING_FOR_EE_APPROVAL" ||
    workflowDetails?.data?.actionState?.state === "PENDING_FOR_EE_APPROVAL" ||
    String(applicationStatus).toUpperCase().includes("EE_APPROVAL") ||
    String(workflowDetails?.data?.actionState?.state).toUpperCase().includes("EE_APPROVAL");

  const isZROFirstTime =
    isNewConn &&
    isZROState &&
    !hasDAVerified &&
    !cameFromCitizenAction;

  const canVerifyDocuments = !window.location.href.includes("citizen") && !isJEState && !isEEState && !isZROFirstTime;

  const getDocSubType = (documentType) => {
    if (!documentType) return "";
    const parts = documentType.split(".");
    const last = parts[parts.length - 1] || "";
    return last.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const forceDownload = async (url, fileName) => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const blob = await response.blob();
      const contentType = response.headers.get("content-type") || blob.type;

      const blobUrl = window.URL.createObjectURL(blob);
      const baseFileName = fileName.replace(/\.[^/.]+$/, "");

      let extension = "pdf";
      if (contentType) {
        if (contentType.includes("image/jpeg")) extension = "jpg";
        else if (contentType.includes("image/png")) extension = "png";
        else if (contentType.includes("image/webp")) extension = "webp";
        else if (contentType.includes("application/pdf")) extension = "pdf";
        else if (contentType.includes("text/plain")) extension = "txt";
      }

      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute("download", `${baseFileName}.${extension}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
    } catch (err) {
      console.error("Error downloading file", err);
      window.open(url, "_blank"); // Fallback
    }
  };

  /** Render the image/document preview modal */
  const renderModal = () => {
    if (!modalFile) return null;
    const isPdf = modalFile.toLowerCase().includes(".pdf") || modalFile.toLowerCase().includes("pdf");
    return (
      <Modal
        headerBarMain={<h1 className="heading-m">Document Preview</h1>}
        headerBarEnd={
          <div style={{ display: "flex", gap: "15px", alignItems: "center", paddingRight: "10px" }}>
            <div
              onClick={() => {
                forceDownload(modalFile, "Document.pdf");
              }}
              style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              title="Download Document"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            </div>
            <div onClick={() => setModalFile(null)} style={{ cursor: "pointer", display: "flex", alignItems: "center" }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#000000" width="24px" height="24px">
                <path d="M0 0h24v24H0V0z" fill="none" />
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
              </svg>
            </div>
          </div>
        }
        hideSubmit={true}
        popupStyles={{ maxWidth: "80vw", width: "100%" }}
        popupModuleMianStyles={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "0", overflowY: "hidden" }}
      >
        {isPdf ? (
          <iframe src={modalFile} title="Document Preview" style={{ width: "100%", height: "80vh", border: "none", display: "block" }} />
        ) : (
          <img src={modalFile} alt="Document Preview" style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain", display: "block" }} />
        )}
      </Modal>
    );
  };

  const isInvalidDocNum = (val, doc) => {
    if (!val || typeof val !== "string") return true;
    const trimmed = val.trim();
    if (
      !trimmed ||
      trimmed.toUpperCase() === "NA" ||
      trimmed.toUpperCase() === "NULL" ||
      trimmed.toUpperCase() === "UNDEFINED" ||
      trimmed.toUpperCase() === "NONE" ||
      trimmed === "-"
    ) {
      return true;
    }
    const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    if (uuidRegex.test(trimmed)) return true;
    if (/^[0-9a-fA-F]{32}$/.test(trimmed)) return true;
    if (doc?.fileStoreId && trimmed === String(doc.fileStoreId).trim()) return true;
    if (doc?.id && trimmed === String(doc.id).trim()) return true;
    if (doc?.documentId && trimmed === String(doc.documentId).trim()) return true;
    if (doc?.originalDoc?.fileStoreId && trimmed === String(doc.originalDoc.fileStoreId).trim()) return true;
    if (doc?.originalDoc?.id && trimmed === String(doc.originalDoc.id).trim()) return true;
    return false;
  };

  const getDocNumber = (doc) => {
    const candidates = [doc?.documentNumber, doc?.documentUid, doc?.originalDoc?.documentNumber, doc?.originalDoc?.documentUid];
    for (const c of candidates) {
      if (c && !isInvalidDocNum(c, doc)) {
        return String(c).trim();
      }
    }
    return t("NA");
  };

  const maskDocNumber = (val) => {
    if (!val || val === "NA" || val === t("NA")) return val || "";
    const str = String(val).trim();
    if (!str || str === "NA" || str === t("NA")) return str;
    if (str.length <= 4) return str;
    return "*".repeat(str.length - 4) + str.slice(-4);
  };

  /** Render a single document row in the structured format */
  const renderDocumentRow = (value, index) => {
    if (value.title === "WS_APPLICANT_PHOTO" || value?.documentType?.includes("APPLICANT_PHOTO")) {
      return null;
    }
    if (
      value.title === "WS_METER_PHOTO_UPLOAD_LABEL" ||
      value?.documentType?.includes("METER_PHOTO") ||
      value.title === "WS_METER_WARRANTY_REPORT_INVOICE_LABEL" ||
      value?.documentType?.includes("METER_WARRANTY") ||
      value?.documentType?.includes("WARRANTY") ||
      value?.documentType?.includes("TESTING_REPORT") ||
      value?.documentType?.includes("INVOICE")
    ) {
      return null;
    }

    const fileUrl = pdfFiles[value.fileStoreId]?.split(",")[0];
    const docSubType = getDocSubType(value?.documentType);
    const docUid = getDocNumber(value);
    const hasValidDocUid = Boolean(docUid && docUid !== "NA" && docUid !== t("NA"));
    const maskedDocUid = maskDocNumber(docUid);
    const isPhoto = value?.isPhoto;

    let typeLabel = "";
    let numLabel = "";
    let uploadLabel = "";

    if (value.title === "WS_IDENTITY_PROOF") {
      typeLabel = "Identity Proof*";
      numLabel = "Identity Proof Document Number";
      uploadLabel = "Uploaded Identity Proof Document*";
    } else if (value.title === "WS_OWNERSHIP_PROOF") {
      typeLabel = "Ownership Proof*";
      numLabel = "Ownership Proof Document Number";
      uploadLabel = "Uploaded Ownership Proof*";
    } else if (value.title === "WS_DJB_EMPLOYEE_ID" || value?.documentType?.includes("DJB_EMPLOYEE") || value?.documentType?.includes("EMPLOYEE_ID")) {
      typeLabel = "";
      numLabel = "";
      uploadLabel = "Uploaded Employee ID Document*";
    } else if (value.title === "WS_INFRA_RECEIPT_DOC_TYPE" || value?.documentType === "INFRA_CHARGES_RECEIPT") {
      typeLabel = `${t("WS_INFRA_RECEIPT_DOC_TYPE")}*`;
      numLabel = t("WS_INFRA_RECEIPT_DOC_NO");
      uploadLabel = `${t("WS_UPLOAD_INFRA_RECEIPT")}*`;
    } else if (value.title === "WS_PREEXISTENCE_PROOF_DOC_TYPE" || value?.documentType?.includes("PRE_EXISTING_CONSTRUCTION")) {
      typeLabel = `${t("WS_PREEXISTENCE_PROOF_DOC_TYPE")}*`;
      numLabel = t("WS_PREEXISTENCE_PROOF_DOC_NO");
      uploadLabel = `${t("WS_UPLOAD_PREEXISTENCE_PROOF")}*`;
    } else if (value.title === "WS_OTHER_DOCUMENTS") {
      typeLabel = "Other Documents*";
      numLabel = "Other Document Number";
      uploadLabel = "Uploaded Other Documents*";
    } else if (value.title === "WS_APPLICANT_PHOTO") {
      uploadLabel = "Uploaded Applicant Photo*";
    } else if (value.title === "WS_METER_PHOTO_UPLOAD_LABEL" || value?.documentType?.includes("METER_PHOTO")) {
      uploadLabel = "Uploaded Meter Photo*";
    } else if (value.title === "WS_METER_WARRANTY_REPORT_INVOICE_LABEL" || value?.documentType?.includes("METER_WARRANTY")) {
      typeLabel = "Meter Warranty Card, Testing Report, Invoice*";
      numLabel = "";
      uploadLabel = "Uploaded Document*";
    } else if (value.title === "WS_APPLICANT_SIGNATURE") {
      uploadLabel = "Uploaded Signature*";
    } else {
      typeLabel = (value?.categoryLabel || "Document") + "*";
      numLabel = "Document Number";
      uploadLabel = "Uploaded Document*";
    }

    return (
      <div key={index} style={{ marginBottom: "24px" }}>
        <StatusTable>
          {!isPhoto && value.title !== "WS_APPLICANT_SIGNATURE" && value.title !== "WS_DJB_EMPLOYEE_ID" && !value?.documentType?.includes("DJB_EMPLOYEE") && !value?.documentType?.includes("EMPLOYEE_ID") && (
            <React.Fragment>
              {typeLabel ? <Row label={typeLabel} text={docSubType || t("NA")} /> : null}
              {numLabel && (!isMutation || hasValidDocUid) ? (
                <Row
                  label={numLabel}
                  text={
                    docUid && docUid !== "NA" ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" }}>
                        <span style={{ whiteSpace: "nowrap" }}>{unmaskedDocNums[index] ? docUid : maskedDocUid}</span>
                        <span
                          onClick={() => setUnmaskedDocNums((prev) => ({ ...prev, [index]: !prev[index] }))}
                          title={unmaskedDocNums[index] ? "Hide" : "Show"}
                          style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", color: "#505A5F", flexShrink: 0 }}
                        >
                          {unmaskedDocNums[index] ? (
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
                      t("NA")
                    )
                  }
                />
              ) : null}
            </React.Fragment>
          )}
          <Row
            label={uploadLabel}
            text={
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "12px 16px" }}>
                {isPhoto ? (
                  fileUrl ? (
                    <div style={{ position: "relative" }}>
                      <img
                        src={fileUrl}
                        alt="Applicant Photo"
                        style={{ width: "100px", height: "100px", objectFit: "cover", borderRadius: "4px", border: "1px solid #ccc" }}
                      />
                    </div>
                  ) : (
                    <div style={{ fontSize: "14px", color: "#505A5F" }}>{t("NA")}</div>
                  )
                ) : (
                  <div
                    onClick={() => {
                      if (fileUrl) setModalFile(fileUrl);
                    }}
                    disabled={!fileUrl}
                    style={{ cursor: "pointer" }}
                  >
                    <ViewsIcon />
                  </div>
                )}
                {(() => {
                  const isMeterDoc =
                    value.title === "WS_METER_PHOTO_UPLOAD_LABEL" ||
                    value?.documentType?.includes("METER_PHOTO") ||
                    value.title === "WS_METER_WARRANTY_REPORT_INVOICE_LABEL" ||
                    value?.documentType?.includes("METER_WARRANTY") ||
                    value?.documentType?.includes("METER");
                  const isChecked = checkedMap[value?.fileStoreId] ?? value?.isVerified ?? value?.originalDoc?.isVerified ?? false;
                  return (
                    <React.Fragment>
                      <div
                        onClick={() => {
                          if (fileUrl) {
                            forceDownload(fileUrl, `${docSubType || "Document"}.pdf`);
                          }
                        }}
                        title="Download Document"
                        style={{
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center"
                        }}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                      </div>
                      {canVerifyDocuments ? (
                        (() => {
                          const activeVerifyMap = docVerificationMap || localDocVerifyMap;
                          const docEntry = activeVerifyMap[value?.fileStoreId] || {};
                          const fallbackChecked =
                            (docCheckedMap ? docCheckedMap[value?.fileStoreId] : checkedMap[value?.fileStoreId]) ??
                            value?.isVerified ??
                            value?.originalDoc?.isVerified ??
                            defaultChecked;
                          const isVerifiedVal =
                            isMutation && isPendingDAStatus
                              ? docEntry.isVerified
                              : docEntry.isVerified !== undefined
                                ? docEntry.isVerified
                                : fallbackChecked
                                  ? true
                                  : undefined;
                          const remarkVal = docEntry.remark || "";

                          const updateDocVerify = (nextVerified, nextRemark) => {
                            value.isVerified = nextVerified === true;
                            if (value?.originalDoc) {
                              value.originalDoc.isVerified = nextVerified === true;
                            }
                            if (onDocVerifyChange && value?.fileStoreId) {
                              onDocVerifyChange(value.fileStoreId, {
                                isVerified: nextVerified,
                                remark: nextRemark,
                                documentType: value?.documentType || "",
                                title: value?.title || "",
                              });
                            } else if (value?.fileStoreId) {
                              setLocalDocVerifyMap((prev) => ({
                                ...prev,
                                [value.fileStoreId]: {
                                  isVerified: nextVerified,
                                  remark: nextRemark,
                                  documentType: value?.documentType || "",
                                  title: value?.title || "",
                                },
                              }));
                            }
                            if (onDocCheck && value?.fileStoreId) {
                              onDocCheck(value.fileStoreId, nextVerified === true);
                            }
                          };

                          return (
                            <React.Fragment>
                              <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 16px" }}>
                                <span style={{ fontSize: "14px", color: "#0B0C0C", fontWeight: "500" }}>
                                  {t("The documents submitted by the consumer have been duly verified and matched.")}
                                  <span style={{ color: "#d32f2f", marginLeft: "4px" }}>*</span>
                                </span>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "16px", flexShrink: 0 }}>
                                  <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px", color: "#0B0C0C", cursor: isCheckboxDisabled ? "not-allowed" : "pointer", margin: 0 }}>
                                    <input
                                      type="radio"
                                      name={`doc-verify-${value?.fileStoreId}`}
                                      disabled={isCheckboxDisabled}
                                      checked={isVerifiedVal === true}
                                      onChange={() => updateDocVerify(true, "")}
                                      style={{ width: "16px", height: "16px", accentColor: "#1a67a3", cursor: isCheckboxDisabled ? "not-allowed" : "pointer", margin: 0 }}
                                    />
                                    {t("CORE_COMMON_YES")}
                                  </label>
                                  <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px", color: "#0B0C0C", cursor: isCheckboxDisabled ? "not-allowed" : "pointer", margin: 0 }}>
                                    <input
                                      type="radio"
                                      name={`doc-verify-${value?.fileStoreId}`}
                                      disabled={isCheckboxDisabled}
                                      checked={isVerifiedVal === false}
                                      onChange={() => updateDocVerify(false, remarkVal)}
                                      style={{ width: "16px", height: "16px", accentColor: "#1a67a3", cursor: isCheckboxDisabled ? "not-allowed" : "pointer", margin: 0 }}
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
                                    disabled={isCheckboxDisabled}
                                    value={remarkVal}
                                    placeholder={t("Enter remark for mismatch / unverified document")}
                                    onChange={(e) => updateDocVerify(false, e.target.value)}
                                    style={{
                                      padding: "8px 10px",
                                      fontSize: "13px",
                                      border: remarkVal.trim() ? "1px solid #cbd5e1" : "1px solid #d32f2f",
                                      borderRadius: "4px",
                                      outline: "none",
                                      width: "100%",
                                    }}
                                  />
                                </div>
                              )}
                            </React.Fragment>
                          );
                        })()
                      ) : null}
                    </React.Fragment>
                  );
                })()}
                </div>
              </div>
            }
          />
        </StatusTable>
      </div>
    );
  };

  return (
    <div style={{ marginTop: "19px" }}>
      {renderModal()}
      {!isStakeholderApplication &&
        documents?.map((document, index) => (
          <React.Fragment key={index}>
            {document?.title ? (
              <CardSubHeader
                style={
                  checkLocation
                    ? { marginTop: "32px", marginBottom: "18px", color: "#0B0C0C", fontSize: "24px", lineHeight: "30px" }
                    : { marginTop: "32px", marginBottom: "8px", color: "#505A5F", fontSize: "24px" }
                }
              >
                {document?.title === "WS_COMMON_DOCS" ? t("Uploaded Documents") : t(document?.title)}
              </CardSubHeader>
            ) : null}

            {isWSLocation ? (
              <div style={{ marginTop: "8px" }}>
                {document?.values && document?.values.length > 0
                  ? document.values
                      .filter((val) => {
                        const dt = (val?.documentType || val?.title || "").toUpperCase();
                        return (
                          !dt.includes("DJB_EMPLOYEE") &&
                          !dt.includes("EMPLOYEE_ID") &&
                          !dt.includes("SEWER") &&
                          !dt.includes("STP") &&
                          !dt.includes("RAIN") &&
                          !dt.includes("HARVEST")
                        );
                      })
                      .map((value, idx) => renderDocumentRow(value, idx))
                  : !window.location.href.includes("citizen") && (
                    <div>
                      <p>{t("BPA_NO_DOCUMENTS_UPLOADED_LABEL")}</p>
                    </div>
                  )}
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-start" }}>
                {document?.values && document?.values.length > 0
                  ? document?.values?.map((value, index) => (
                    <a
                      target="_"
                      href={pdfFiles[value.fileStoreId]?.split(",")[0]}
                      style={{ minWidth: "80px", marginRight: "10px", maxWidth: "100px", height: "auto" }}
                      key={index}
                    >
                      <div style={{ display: "flex", justifyContent: "center" }}>
                        <PDFSvg />
                      </div>
                      <p
                        style={
                          checkLocation
                            ? { marginTop: "8px", fontWeight: "bold", fontSize: "16px", lineHeight: "19px", color: "#505A5F", textAlign: "center" }
                            : { marginTop: "8px", fontWeight: "bold" }
                        }
                      >
                        {t(value?.title)}
                      </p>
                      {isSendBackFlow ? (
                        value?.documentType?.includes("NOC") ? (
                          <p style={{ textAlign: "center" }}>{t(value?.documentType.split(".")[1])}</p>
                        ) : (
                          <p style={{ textAlign: "center" }}>{t(value?.documentType)}</p>
                        )
                      ) : (
                        ""
                      )}
                    </a>
                  ))
                  : !window.location.href.includes("citizen") && (
                    <div>
                      <p>{t("BPA_NO_DOCUMENTS_UPLOADED_LABEL")}</p>
                    </div>
                  )}
              </div>
            )}
          </React.Fragment>
        ))}
      {isStakeholderApplication &&
        documents?.map((document, index) => (
          <React.Fragment key={index}>
            {document?.title ? (
              <CardSubHeader style={{ marginTop: "32px", marginBottom: "8px", color: "#505A5F", fontSize: "24px" }}>
                {t(document?.title)}
              </CardSubHeader>
            ) : null}
            <div>
              {document?.values && document?.values.length > 0
                ? document?.values?.map((value, index) => (
                  <a
                    target="_"
                    href={pdfFiles[value.fileStoreId]?.split(",")[0]}
                    style={{ minWidth: svgStyles?.minWidth ? svgStyles?.minWidth : "160px", marginRight: "20px" }}
                    key={index}
                  >
                    <div style={{ maxWidth: "940px", padding: "8px", borderRadius: "4px", border: "1px solid #D6D5D4", background: "#FAFAFA" }}>
                      <p style={{ marginTop: "8px", fontWeight: "bold", marginBottom: "10px" }}>{t(value?.title)}</p>
                      {value?.docInfo ? (
                        <div style={{ fontSize: "12px", color: "#505A5F", fontWeight: 400, lineHeight: "15px", marginBottom: "10px" }}>{`${t(
                          value?.docInfo
                        )}`}</div>
                      ) : null}
                      <PDFSvg />
                      <p style={{ marginTop: "8px", fontSize: "16px", lineHeight: "19px", color: "#505A5F", fontWeight: "400" }}>{`${t(
                        value?.title
                      )}`}</p>
                    </div>
                  </a>
                ))
                : !window.location.href.includes("citizen") && (
                  <div>
                    <p>{t("BPA_NO_DOCUMENTS_UPLOADED_LABEL")}</p>
                  </div>
                )}
            </div>
          </React.Fragment>
        ))}
    </div>
  );
}

export default PropertyDocuments;