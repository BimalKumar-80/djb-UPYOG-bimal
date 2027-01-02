import React, { useState, useEffect, useRef } from "react";
import { Card, CardHeader, CardLabel, Dropdown, UploadFile, Toast, TextInput } from "@djb25/digit-ui-react-components";
import UploadFileDigiLocker from "../../../../../../pt/src/utils/UploadFile";
import { getOptionText } from "./optionText";

const Step3_UploadDocuments = ({
  t,
  onNext,
  onBack,
  defaultValues,
  onDocumentChange,
  isEditFlow = false,
  applicationData = null,
  workflowData = null,
  originalDocs = null,
}) => {
  const [identityProofType, setIdentityProofType] = useState(defaultValues?.identityProofType || null);
  const [documentNumber, setDocumentNumber] = useState(defaultValues?.documentNumber || "");
  
  const [identityProofFile, setIdentityProofFile] = useState(defaultValues?.identityProofDocumentId || null);
  const [mutationDocFile, setMutationDocFile] = useState(defaultValues?.saleDeedDocumentId || null);
  const [deathCertDocFile, setDeathCertDocFile] = useState(defaultValues?.deathCertificateDocumentId || null);
  const [survivalDocFile, setSurvivalDocFile] = useState(defaultValues?.survivalMemberDocumentId || null);
  
  const [rawFiles, setRawFiles] = useState({ identity: null, mutation: null, deathCertificate: null, survival: null });
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingField, setUploadingField] = useState(null);
  const [showToast, setShowToast] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [digiLockerUpload, setDigilockerUpload] = useState(false);
  const [isDocumentUidLocked, setIsDocumentUidLocked] = useState(false);
  const [showDocumentNumber, setShowDocumentNumber] = useState(false);
  const [isConsenting, setIsConsenting] = useState(false);
  const hasDigiLockerToken = Boolean(sessionStorage.getItem("DigiLocker.token1"));

  const handleDigiLockerConsent = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();

    setIsConsenting(true);
    try {
      const tenantId = Digit.ULBService.getCurrentTenantId() || "dl";
      const data = await Digit.DigiLockerService.authorization({ module: "WS", tenantId });
      const redirectUrl = data?.redirectURL || data?.redirectUrl;
      const verifier = data?.dlReqRef || data?.codeverifier || data?.codeVerifier || data?.code_verifier;

      if (verifier) {
        sessionStorage.setItem("code_verfier_register", verifier);
      }

      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else {
        setShowToast({ key: "error", message: t("WS_MUTATION_DIGILOCKER_NO_LINK", "No redirect URL returned from DigiLocker API") });
      }
    } catch (err) {
      setShowToast({
        key: "error",
        message: err?.response?.data?.Errors?.[0]?.message || err?.message || t("WS_MUTATION_DIGILOCKER_FAILED", "Error fetching DigiLocker authorization URL"),
      });
    } finally {
      setIsConsenting(false);
    }
  };

  const editInputRefs = {
    identity: useRef(null),
    mutation: useRef(null),
    deathCertificate: useRef(null),
    survival: useRef(null),
  };

  // Sync late-arriving defaultValues (e.g., direct reload on /document in edit flow)
  useEffect(() => {
    if (!isEditFlow || !defaultValues) return;
    if (!identityProofType && defaultValues.identityProofType) setIdentityProofType(defaultValues.identityProofType);
    if (!documentNumber && defaultValues.documentNumber) setDocumentNumber(defaultValues.documentNumber);
    if (!identityProofFile && defaultValues.identityProofDocumentId) setIdentityProofFile(defaultValues.identityProofDocumentId);
    if (!mutationDocFile && defaultValues.saleDeedDocumentId) setMutationDocFile(defaultValues.saleDeedDocumentId);
    if (!deathCertDocFile && defaultValues.deathCertificateDocumentId) setDeathCertDocFile(defaultValues.deathCertificateDocumentId);
    if (!survivalDocFile && defaultValues.survivalMemberDocumentId) setSurvivalDocFile(defaultValues.survivalMemberDocumentId);
  }, [isEditFlow, defaultValues]);

  const daVerificationList = isEditFlow && Array.isArray(applicationData?.additionalDetails?.daDocumentVerification)
    ? applicationData.additionalDetails.daDocumentVerification
    : [];

  const getDocTypeCategory = (docType = "") => {
    const upper = String(docType || "").toUpperCase().trim();
    const leaf = upper.split(".").pop();
    const matches = (list) => list.includes(upper) || list.includes(leaf);
    if (matches(["AADHAAR", "VOTERID", "VOTER_ID", "PAN", "DRIVING_LICENSE", "PASSPORT", "IDENTITY_PROOF"])) return "identity";
    if (matches(["DEATH CERTIFICATE", "DEATH_CERTIFICATE"])) return "deathCertificate";
    if (matches(["SURVIVAL MEMBER CERTIFICATE", "SURVIVAL_MEMBER_CERTIFICATE"])) return "survival";
    if (
      matches([
        "PURCHASE OF PROPERTY PROOF",
        "INHERITANCE PROOF",
        "WILL PROOF",
        "DEVOLUTION/OTHER PROOF",
        "SUPPORTING DOCUMENT",
        "REGISTERED_SALE_DEED",
        "SALE_DEED",
        "GIFT_DEED",
        "WILL",
      ])
    ) {
      return "mutation";
    }
    return "";
  };

  const getDaStatusForDoc = (docKey, origFileStoreId) => {
    if (!isEditFlow || daVerificationList.length === 0) return { status: "none", remark: "" };
    const matched =
      (origFileStoreId ? daVerificationList.find((item) => item?.fileStoreId === origFileStoreId) : null) ||
      daVerificationList.find((item) => getDocTypeCategory(item?.documentType) === docKey);
    if (!matched) return { status: "none", remark: "" };
    if (matched.isVerified === true) return { status: "verified", remark: "" };
    if (matched.isVerified === false) return { status: "rejected", remark: String(matched.remark || "").trim() };
    return { status: "none", remark: "" };
  };

  const origIds = {
    identity: originalDocs?.identityProofDocumentId || "",
    mutation: originalDocs?.saleDeedDocumentId || "",
    deathCertificate: originalDocs?.deathCertificateDocumentId || "",
    survival: originalDocs?.survivalMemberDocumentId || "",
  };

  const daStatuses = {
    identity: getDaStatusForDoc("identity", origIds.identity),
    mutation: getDaStatusForDoc("mutation", origIds.mutation),
    deathCertificate: getDaStatusForDoc("deathCertificate", origIds.deathCertificate),
    survival: getDaStatusForDoc("survival", origIds.survival),
  };

  const zroReasonRaw = applicationData?.additionalDetails?.zroRecommendationReason;
  const zroReasonText =
    typeof zroReasonRaw === "object" && zroReasonRaw !== null
      ? zroReasonRaw.name || zroReasonRaw.i18nKey || zroReasonRaw.code || ""
      : zroReasonRaw || "";
  const zroRemarkText = String(applicationData?.additionalDetails?.zroRecommendationRemark || "").trim();
  const workflowCommentText = String(workflowData?.comment || "").trim();
  const showSendBackBanner = isEditFlow && (zroReasonText || zroRemarkText || workflowCommentText || daVerificationList.some((d) => d?.isVerified === false));

  const identityOptions = [
    { code: "AADHAAR", i18nKey: "Aadhaar Card" },
    { code: "PAN", i18nKey: "PAN Card" },
    { code: "VOTER_ID", i18nKey: "Voter ID" },
    { code: "DRIVING_LICENSE", i18nKey: "Driving Licence" },
  ];

  const getReasonDocLabel = (reasonCode) => {
    switch(reasonCode) {
      case "SALE_PURCHASE": return t("WS_MUTATION_PROOF_SALE_PURCHASE", "Purchase of property document (for example, the sale deed)");
      case "DEVOLUTION_INHERITANCE": return t("WS_MUTATION_PROOF_INHERITANCE", "Inheritance document");
      case "WILL": return t("WS_MUTATION_REASON_WILL", "Will");
      case "OTHER": return t("WS_MUTATION_PROOF_OTHER", "Other document (devolution, gift deed, will registration, etc.)");
      default: return t("WS_MUTATION_SUPPORTING_DOCUMENT", "Supporting Document");
    }
  };

  const reasonCode = defaultValues?.reasonForNameChange?.code || defaultValues?.reasonForNameChange;
  const reasonDocLabel = getReasonDocLabel(reasonCode);
  const isDeathCertReason = reasonCode === "DEVOLUTION_INHERITANCE" || reasonCode === "WILL";
  const relationCode = defaultValues?.relationshipWithExistingConsumer?.code || defaultValues?.relationshipWithExistingConsumer;
  const isBloodRelation = relationCode === "BLOOD_RELATION";

  // Document number format validation
  const validateDocumentNumber = (value, docType) => {
    if (!value || !value.trim()) return t("WS_MUTATION_DOCUMENT_NUMBER_REQUIRED", "Document number is required");
    const trimmed = value.trim();
    if (docType?.code === "AADHAAR") {
      if (!/^\d{12}$/.test(trimmed)) return t("WS_MUTATION_AADHAAR_INVALID", "Aadhaar number must be exactly 12 digits");
    } else if (docType?.code === "PAN") {
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(trimmed.toUpperCase())) return t("WS_MUTATION_PAN_INVALID", "PAN must be in format ABCDE1234F");
    } else if (docType?.code === "VOTER_ID") {
      if (!/^[A-Z]{3}\d{7}$/.test(trimmed.toUpperCase())) return t("WS_MUTATION_VOTER_ID_INVALID", "Voter ID must be in format ABC1234567");
    } else if (docType?.code === "DRIVING_LICENSE") {
      if (!/^[A-Z]{2}\d{13}$/.test(trimmed.toUpperCase())) return t("WS_MUTATION_DRIVING_LICENCE_INVALID", "Driving Licence number must be 15 characters (e.g. MH1420110012345)");
    } else {
      if (trimmed.length < 3) return t("WS_MUTATION_DOCUMENT_NUMBER_TOO_SHORT", "Document number must be at least 3 characters");
    }
    return null;
  };

  // File size validation (5MB max)
  const validateFileSize = (file) => {
    const maxSizeMB = 5;
    if (file.size > maxSizeMB * 1024 * 1024) {
      return t("WS_MUTATION_FILE_TOO_LARGE", { defaultValue: "This file is larger than {SIZE} MB. Please choose a smaller file.", size: maxSizeMB });
    }
    return null;
  };

  // File type validation
  const validateFileType = (file) => {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      return t("WS_MUTATION_FILE_TYPE_INVALID", "Only PDF, PNG and JPEG files are allowed.");
    }
    return null;
  };

  const handleFileUpload = async (file, type) => {
    // Validate file before uploading
    const sizeError = validateFileSize(file);
    if (sizeError) {
      setRawFiles((prev) => ({ ...prev, [type]: null }));
      setShowToast({ key: "error", message: sizeError });
      return;
    }
    const typeError = validateFileType(file);
    if (typeError) {
      setRawFiles((prev) => ({ ...prev, [type]: null }));
      setShowToast({ key: "error", message: typeError });
      return;
    }

    try {
      setIsUploading(true);
      setUploadingField(type);
      const response = await window.Digit.UploadServices.Filestorage("WS", file, window.Digit.ULBService.getStateId());
      if (response?.data?.files?.length > 0) {
        const fileStoreId = response.data.files[0].fileStoreId;
        if (type === "identity") {
          setIdentityProofFile(fileStoreId);
          setIdentityFileUrl("");
          setIdentityFileName(file.name || "Identity_Document");
          setFieldErrors(prev => ({ ...prev, identityFile: null }));
          onDocumentChange?.({ identityProofDocumentId: fileStoreId, identityFileName: file.name || "Identity_Document" });
        }
        if (type === "mutation") {
          setMutationDocFile(fileStoreId);
          setMutationFileUrl("");
          setMutationFileName(file.name || "Supporting_Document");
          setFieldErrors(prev => ({ ...prev, mutationFile: null }));
          onDocumentChange?.({ saleDeedDocumentId: fileStoreId, saleDeedFileName: file.name || "Supporting_Document" });
        }
        if (type === "deathCertificate") {
          setDeathCertDocFile(fileStoreId);
          setDeathCertFileUrl("");
          setDeathCertFileName(file.name || "Death_Certificate");
          setFieldErrors(prev => ({ ...prev, deathCertificateFile: null }));
          onDocumentChange?.({ deathCertificateDocumentId: fileStoreId, deathCertificateFileName: file.name || "Death_Certificate" });
        }
        if (type === "survival") {
          setSurvivalDocFile(fileStoreId);
          setSurvivalFileUrl("");
          setSurvivalFileName(file.name || "Survival_Member_Certificate");
          setFieldErrors(prev => ({ ...prev, survivalFile: null }));
          onDocumentChange?.({ survivalMemberDocumentId: fileStoreId, survivalMemberFileName: file.name || "Survival_Member_Certificate" });
        }
        setShowToast({ key: "success", message: t("WS_MUTATION_DOCUMENT_UPLOADED", "Document uploaded.") });
      } else {
        setRawFiles((prev) => ({ ...prev, [type]: null }));
        setShowToast({ key: "error", message: t("WS_MUTATION_UPLOAD_FAILED", "The file could not be uploaded. Please try again.") });
      }
    } catch (err) {
      console.error("File upload error", err);
      setRawFiles((prev) => ({ ...prev, [type]: null }));
      setShowToast({ key: "error", message: t("WS_MUTATION_UPLOAD_FAILED", "The file could not be uploaded. Please try again.") });
    } finally {
      setIsUploading(false);
      setUploadingField(null);
    }
  };

  const handleRestoreOriginal = (type) => {
    const origId = origIds[type];
    if (!origId) return;
    setRawFiles((prev) => ({ ...prev, [type]: null }));
    if (type === "identity") {
      setIdentityProofFile(origId);
      setIdentityFileUrl("");
      setIdentityFileName("");
      setFieldErrors((prev) => ({ ...prev, identityFile: null }));
      onDocumentChange?.({ identityProofDocumentId: origId, identityFileName: "" });
    } else if (type === "mutation") {
      setMutationDocFile(origId);
      setMutationFileUrl("");
      setMutationFileName("");
      setFieldErrors((prev) => ({ ...prev, mutationFile: null }));
      onDocumentChange?.({ saleDeedDocumentId: origId, saleDeedFileName: "" });
    } else if (type === "deathCertificate") {
      setDeathCertDocFile(origId);
      setDeathCertFileUrl("");
      setDeathCertFileName("");
      setFieldErrors((prev) => ({ ...prev, deathCertificateFile: null }));
      onDocumentChange?.({ deathCertificateDocumentId: origId, deathCertificateFileName: "" });
    } else if (type === "survival") {
      setSurvivalDocFile(origId);
      setSurvivalFileUrl("");
      setSurvivalFileName("");
      setFieldErrors((prev) => ({ ...prev, survivalFile: null }));
      onDocumentChange?.({ survivalMemberDocumentId: origId, survivalMemberFileName: "" });
    }
  };

  useEffect(() => {
    const DIGILOCKER_SUPPORTED_CODES = ["AADHAAR", "AADHAR", "DRIVING", "DRVLC", "PAN"];
    const upper = (identityProofType?.code || "").toUpperCase();
    const eligible = DIGILOCKER_SUPPORTED_CODES.some((keyword) => upper.includes(keyword));
    setDigilockerUpload(eligible);
  }, [identityProofType]);

  useEffect(() => {
    if (rawFiles.identity) handleFileUpload(rawFiles.identity, "identity");
  }, [rawFiles.identity]);

  useEffect(() => {
    if (rawFiles.mutation) handleFileUpload(rawFiles.mutation, "mutation");
  }, [rawFiles.mutation]);

  useEffect(() => {
    if (rawFiles.deathCertificate) handleFileUpload(rawFiles.deathCertificate, "deathCertificate");
  }, [rawFiles.deathCertificate]);

  useEffect(() => {
    if (rawFiles.survival) handleFileUpload(rawFiles.survival, "survival");
  }, [rawFiles.survival]);

  const [identityFileName, setIdentityFileName] = useState("");
  const [mutationFileName, setMutationFileName] = useState("");
  const [deathCertFileName, setDeathCertFileName] = useState("");
  const [survivalFileName, setSurvivalFileName] = useState("");
  const [identityFileUrl, setIdentityFileUrl] = useState("");
  const [mutationFileUrl, setMutationFileUrl] = useState("");
  const [deathCertFileUrl, setDeathCertFileUrl] = useState("");
  const [survivalFileUrl, setSurvivalFileUrl] = useState("");

  const extractFileName = (url, fallback) => {
    let fileName = fallback;
    try {
      const decoded = decodeURIComponent(url);
      const urlParts = decoded.split("?")[0].split("/");
      fileName = urlParts[urlParts.length - 1];
      if (fileName.includes("-")) fileName = fileName.split("-").slice(1).join("-");
    } catch (e) {}
    return fileName || fallback;
  };

  const fetchSingleFile = async (fileStoreId, fallbackName, setUrl, setName, label) => {
    const tenantId = window.Digit.ULBService.getStateId();
    try {
      const res = await window.Digit.UploadServices.Filefetch([fileStoreId], tenantId);
      if (res?.data?.[fileStoreId]) {
        const url = res.data[fileStoreId].split(",")[0];
        setUrl(url);
        setName(extractFileName(url, fallbackName));
      }
    } catch (e) {
      console.error(`Error fetching ${label}`, e);
    }
  };

  useEffect(() => {
    let isActive = true;
    if (!identityProofFile) {
      setIdentityFileUrl("");
      setIdentityFileName("");
      return;
    }
    fetchSingleFile(
      identityProofFile,
      "Identity_Document",
      (url) => isActive && setIdentityFileUrl(url),
      (name) => isActive && setIdentityFileName(name),
      "identity doc"
    );
    return () => {
      isActive = false;
    };
  }, [identityProofFile]);

  useEffect(() => {
    let isActive = true;
    if (!mutationDocFile) {
      setMutationFileUrl("");
      setMutationFileName("");
      return;
    }
    fetchSingleFile(
      mutationDocFile,
      "Supporting_Document",
      (url) => isActive && setMutationFileUrl(url),
      (name) => isActive && setMutationFileName(name),
      "mutation doc"
    );
    return () => {
      isActive = false;
    };
  }, [mutationDocFile]);

  useEffect(() => {
    let isActive = true;
    if (!deathCertDocFile) {
      setDeathCertFileUrl("");
      setDeathCertFileName("");
      return;
    }
    fetchSingleFile(
      deathCertDocFile,
      "Death_Certificate",
      (url) => isActive && setDeathCertFileUrl(url),
      (name) => isActive && setDeathCertFileName(name),
      "death certificate doc"
    );
    return () => {
      isActive = false;
    };
  }, [deathCertDocFile]);

  useEffect(() => {
    let isActive = true;
    if (!survivalDocFile) {
      setSurvivalFileUrl("");
      setSurvivalFileName("");
      return;
    }
    fetchSingleFile(
      survivalDocFile,
      "Survival_Member_Certificate",
      (url) => isActive && setSurvivalFileUrl(url),
      (name) => isActive && setSurvivalFileName(name),
      "survival doc"
    );
    return () => {
      isActive = false;
    };
  }, [survivalDocFile]);

  // Re-validate on every change if user has already attempted submit
  useEffect(() => {
    if (hasAttemptedSubmit) {
      const newErrors = {};
      if (!identityProofType) newErrors.identityType = t("WS_MUTATION_DOCUMENT_TYPE_REQUIRED", "Please select a document type");
      if (!identityProofFile) newErrors.identityFile = t("WS_MUTATION_IDENTITY_REQUIRED", "Please upload your identity proof document");
      else if (isEditFlow && daStatuses.identity.status === "rejected" && origIds.identity && identityProofFile === origIds.identity) {
        newErrors.identityFile = t("WS_MUTATION_IDENTITY_REPLACE", "Please upload a new file to replace the flagged Identity Proof document");
      }
      if (!mutationDocFile) newErrors.mutationFile = t("WS_MUTATION_PROOF_REQUIRED", "Please upload the proof for the name change");
      else if (isEditFlow && daStatuses.mutation.status === "rejected" && origIds.mutation && mutationDocFile === origIds.mutation) {
        newErrors.mutationFile = t("WS_MUTATION_PROOF_REPLACE", "Please upload a new file to replace the flagged Supporting Document");
      }
      if (isDeathCertReason && !deathCertDocFile) newErrors.deathCertificateFile = t("WS_MUTATION_DEATH_CERTIFICATE_REQUIRED", "Please upload the Death Certificate");
      else if (isEditFlow && isDeathCertReason && daStatuses.deathCertificate.status === "rejected" && origIds.deathCertificate && deathCertDocFile === origIds.deathCertificate) {
        newErrors.deathCertificateFile = t("WS_MUTATION_DEATH_CERTIFICATE_REPLACE", "Please upload a new file to replace the flagged Death Certificate");
      }
      if (isBloodRelation && !survivalDocFile) newErrors.survivalFile = t("WS_MUTATION_SURVIVING_MEMBER_REQUIRED", "Please upload the Surviving Member Certificate");
      else if (isEditFlow && isBloodRelation && daStatuses.survival.status === "rejected" && origIds.survival && survivalDocFile === origIds.survival) {
        newErrors.survivalFile = t("WS_MUTATION_SURVIVING_MEMBER_REPLACE", "Please upload a new file to replace the flagged Surviving Member Certificate");
      }
      // if (!isDeclarationChecked) newErrors.declaration = "You must accept the declaration before proceeding";
      const docError = validateDocumentNumber(documentNumber, identityProofType);
      if (docError) newErrors.documentNumber = docError;
      setFieldErrors(newErrors);
    }
  }, [identityProofType, documentNumber, identityProofFile, mutationDocFile, deathCertDocFile, survivalDocFile, isDeathCertReason, isBloodRelation, hasAttemptedSubmit]);

  const onProceed = () => {
    setHasAttemptedSubmit(true);
    const newErrors = {};

    if (!identityProofType) newErrors.identityType = t("WS_MUTATION_DOCUMENT_TYPE_REQUIRED", "Please select a document type");
    const docError = validateDocumentNumber(documentNumber, identityProofType);
    if (docError) newErrors.documentNumber = docError;
    if (!identityProofFile) newErrors.identityFile = t("WS_MUTATION_IDENTITY_REQUIRED", "Please upload your identity proof document");
    else if (isEditFlow && daStatuses.identity.status === "rejected" && origIds.identity && identityProofFile === origIds.identity) {
      newErrors.identityFile = t("WS_MUTATION_IDENTITY_REPLACE", "Please upload a new file to replace the flagged Identity Proof document");
    }
    if (!mutationDocFile) newErrors.mutationFile = t("WS_MUTATION_PROOF_REQUIRED", "Please upload the proof for the name change");
    else if (isEditFlow && daStatuses.mutation.status === "rejected" && origIds.mutation && mutationDocFile === origIds.mutation) {
      newErrors.mutationFile = t("WS_MUTATION_PROOF_REPLACE", "Please upload a new file to replace the flagged Supporting Document");
    }
    if (isDeathCertReason && !deathCertDocFile) newErrors.deathCertificateFile = t("WS_MUTATION_DEATH_CERTIFICATE_REQUIRED", "Please upload the Death Certificate");
    else if (isEditFlow && isDeathCertReason && daStatuses.deathCertificate.status === "rejected" && origIds.deathCertificate && deathCertDocFile === origIds.deathCertificate) {
      newErrors.deathCertificateFile = t("WS_MUTATION_DEATH_CERTIFICATE_REPLACE", "Please upload a new file to replace the flagged Death Certificate");
    }
    if (isBloodRelation && !survivalDocFile) newErrors.survivalFile = t("WS_MUTATION_SURVIVING_MEMBER_REQUIRED", "Please upload the Surviving Member Certificate");
    else if (isEditFlow && isBloodRelation && daStatuses.survival.status === "rejected" && origIds.survival && survivalDocFile === origIds.survival) {
      newErrors.survivalFile = t("WS_MUTATION_SURVIVING_MEMBER_REPLACE", "Please upload a new file to replace the flagged Surviving Member Certificate");
    }
    // if (!isDeclarationChecked) newErrors.declaration = "You must accept the declaration before proceeding";

    setFieldErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      const errorCount = Object.keys(newErrors).length;
      setShowToast({ key: "warning", message: t("WS_MUTATION_ITEMS_TO_CORRECT", { defaultValue: "Items to correct before you proceed: {TOTAL}", total: errorCount }) });
      return;
    }
    
    onNext({
      identityProofType,
      documentNumber: documentNumber.trim(),
      identityProofDocumentId: identityProofFile,
      saleDeedDocumentId: mutationDocFile,
      deathCertificateDocumentId: isDeathCertReason ? deathCertDocFile : null,
      survivalMemberDocumentId: isBloodRelation ? survivalDocFile : null,
      identityFileName: rawFiles.identity?.name || identityFileName || "Identity_Document",
      saleDeedFileName: rawFiles.mutation?.name || mutationFileName || "Supporting_Document",
      deathCertificateFileName: isDeathCertReason ? (rawFiles.deathCertificate?.name || deathCertFileName || "Death_Certificate") : "",
      survivalMemberFileName: isBloodRelation ? (rawFiles.survival?.name || survivalFileName || "Survival_Member_Certificate") : "",
      // isDeclarationChecked
    });
  };

  const uploadBoxStyle = (hasError, hasFile) => ({
    border: hasError ? "2px dashed #d32f2f" : hasFile ? "2px dashed #28a745" : "1px dashed #ccc",
    padding: "20px",
    borderRadius: "8px",
    backgroundColor: hasError ? "#fef2f2" : hasFile ? "#f0fff4" : "#f4f9fc",
    textAlign: "center",
    marginTop: "8px",
    transition: "all 0.2s ease"
  });

  const isMobileView = window.innerWidth <= 768;
  const errorTextStyle = { fontSize: "12px", color: "#d32f2f", marginTop: "4px" };
  const successTextStyle = { fontSize: "12px", color: "#28a745", marginTop: "4px", fontWeight: "500" };
  const mandatoryIndicator = <span style={{ color: "#d32f2f", marginLeft: "2px" }}>*</span>;

  const errorCount = Object.keys(fieldErrors).length;

  const getCardStyle = (docKey) => {
    const daStatus = daStatuses[docKey]?.status;
    const isReplaced =
      isEditFlow &&
      origIds[docKey] &&
      ((docKey === "identity" && identityProofFile && identityProofFile !== origIds.identity) ||
        (docKey === "mutation" && mutationDocFile && mutationDocFile !== origIds.mutation) ||
        (docKey === "deathCertificate" && deathCertDocFile && deathCertDocFile !== origIds.deathCertificate) ||
        (docKey === "survival" && survivalDocFile && survivalDocFile !== origIds.survival));

    let borderColor = "#e0e0e0";
    let backgroundColor = "#ffffff";
    if (isEditFlow) {
      if (daStatus === "verified") {
        borderColor = "#a3d9a5";
        backgroundColor = "#f7fcf7";
      } else if (daStatus === "rejected" && !isReplaced) {
        borderColor = "#d32f2f";
        backgroundColor = "#fffbfb";
      } else if (isReplaced) {
        borderColor = "#28a745";
        backgroundColor = "#f7fff9";
      }
    }
    return {
      border: `1px solid ${borderColor}`,
      borderLeft: isEditFlow && daStatus !== "none" ? `4px solid ${isReplaced ? "#28a745" : daStatus === "verified" ? "#28a745" : "#d32f2f"}` : `1px solid ${borderColor}`,
      borderRadius: "8px",
      padding: isMobileView ? "14px" : "20px",
      backgroundColor,
      boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
    };
  };

  const renderEditStatusBadge = (docKey, currentFileId) => {
    const daStatus = daStatuses[docKey]?.status;
    const isReplaced = isEditFlow && origIds[docKey] && currentFileId && currentFileId !== origIds[docKey];

    if (isEditFlow && isReplaced) {
      return (
        <span style={{ fontSize: "12px", fontWeight: "700", color: "#155724", backgroundColor: "#d4edda", border: "1px solid #c3e6cb", padding: "3px 10px", borderRadius: "12px" }}>
          ✓ {t("WS_MUTATION_NEW_FILE_UPLOADED", "New file uploaded")}
        </span>
      );
    }
    if (isEditFlow && daStatus === "verified") {
      return (
        <span style={{ fontSize: "12px", fontWeight: "700", color: "#155724", backgroundColor: "#d4edda", border: "1px solid #c3e6cb", padding: "3px 10px", borderRadius: "12px" }}>
          ✓ {t("WS_MUTATION_VERIFIED_LOCKED", "Verified (Locked)")}
        </span>
      );
    }
    if (isEditFlow && daStatus === "rejected") {
      return (
        <span style={{ fontSize: "12px", fontWeight: "700", color: "#991b1b", backgroundColor: "#fee2e2", border: "1px solid #fca5a5", padding: "3px 10px", borderRadius: "12px" }}>
          ! {t("WS_MUTATION_UPLOAD_AGAIN", "Upload again")}
        </span>
      );
    }
    return currentFileId ? <span style={successTextStyle}>✓ {t("WS_MUTATION_UPLOADED", "Uploaded")}</span> : null;
  };

  const renderDaRemarkNotice = (docKey, currentFileId) => {
    if (!isEditFlow) return null;
    const info = daStatuses[docKey];
    const isReplaced = origIds[docKey] && currentFileId && currentFileId !== origIds[docKey];
    if (info?.status === "rejected" && !isReplaced) {
      return (
        <div style={{ marginBottom: "14px", padding: "10px 12px", backgroundColor: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px", color: "#991b1b", fontSize: "13px" }}>
          <strong>{t("WS_MUTATION_ACTION_REQUIRED", "Action Required")}:</strong>{" "}
          {info.remark ? `${t("WS_MUTATION_REMARK_DEALING_ASSISTANT", "Remark by the Dealing Assistant")}: "${info.remark}"` : t("WS_MUTATION_DOCUMENT_INCORRECT", "This document was marked incorrect. Please upload a new file.")}
        </div>
      );
    }
    if (info?.status === "verified") {
      return (
        <div style={{ marginBottom: "14px", padding: "8px 12px", backgroundColor: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: "6px", color: "#065f46", fontSize: "13px" }}>
          ✓ {t("WS_MUTATION_DOCUMENT_VERIFIED", "The Dealing Assistant has verified this document. It cannot be changed.")}
        </div>
      );
    }
    return null;
  };

  const renderEditUploadPanel = ({ docKey, fileId, fileUrl, fileName, fallbackLabel }) => {
    const isLocked = daStatuses[docKey]?.status === "verified";
    const isReplaced = Boolean(origIds[docKey] && fileId && fileId !== origIds[docKey]);
    const isThisUploading = uploadingField === docKey;
    const hasError =
      (docKey === "identity" && !!fieldErrors.identityFile) ||
      (docKey === "mutation" && !!fieldErrors.mutationFile) ||
      (docKey === "deathCertificate" && !!fieldErrors.deathCertificateFile) ||
      (docKey === "survival" && !!fieldErrors.survivalFile);

    return (
      <div
        style={{
          border: hasError ? "1px solid #d32f2f" : isLocked ? "1px solid #c3e6cb" : "1px solid #cbd5e1",
          borderRadius: "8px",
          padding: isMobileView ? "12px" : "16px",
          backgroundColor: hasError ? "#fef2f2" : isLocked ? "#f0fff4" : "#f8fafc",
          display: "flex",
          flexDirection: isMobileView ? "column" : "row",
          justifyContent: "space-between",
          alignItems: isMobileView ? "stretch" : "center",
          gap: "12px",
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "4px", fontWeight: "600" }}>
            {isReplaced ? t("WS_MUTATION_UPDATED_DOCUMENT", "Updated Document") : fileId ? t("WS_MUTATION_UPLOADED_DOCUMENT", "Uploaded Document") : t("WS_MUTATION_NO_DOCUMENT", "No document uploaded")}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "14px", fontWeight: "600", color: "#0f172a", overflowWrap: "anywhere" }}>
              {isThisUploading ? t("WS_MUTATION_UPLOADING_FILE", "Uploading file...") : fileId ? (fileName || fallbackLabel) : t("WS_MUTATION_SELECT_FILE", "Please select a file: PDF, PNG or JPEG, up to 5 MB")}
            </span>
            {fileId && fileUrl && !isThisUploading && (
              <a
                href={fileUrl}
                target="_blank"
                rel="noreferrer"
                style={{ color: "#1f5fa8", textDecoration: "underline", fontSize: "13px", fontWeight: "700", whiteSpace: "nowrap" }}
              >
                {t("CS_COMMON_VIEW", "View")}
              </a>
            )}
          </div>
        </div>

        {!isLocked && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <input
              ref={editInputRefs[docKey]}
              type="file"
              accept="image/*, .pdf, .png, .jpeg, .jpg"
              style={{ display: "none" }}
              disabled={isUploading}
              onClick={(e) => {
                e.target.value = "";
              }}
              onChange={(e) => {
                const pickedFile = e.target.files?.[0];
                if (pickedFile) {
                  setRawFiles((prev) => ({ ...prev, [docKey]: pickedFile }));
                }
              }}
            />
            <button
              type="button"
              disabled={isUploading}
              onClick={() => editInputRefs[docKey]?.current?.click()}
              className="mutation-button"
            >
              {isThisUploading ? t("WS_COMMON_UPLOADING", "Uploading...") : fileId ? t("WS_MUTATION_REPLACE_DOCUMENT", "Replace Document") : t("WS_MUTATION_UPLOAD_DOCUMENT", "Upload Document")}
            </button>

            {isReplaced && (
              <button
                type="button"
                disabled={isUploading}
                onClick={() => handleRestoreOriginal(docKey)}
                className="mutation-button secondary"
              >
                {t("WS_MUTATION_UNDO", "Undo")}
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <Card className="mutation-step-card">
      <div style={{ display: "flex", alignItems: "center", marginBottom: "8px" }}>
        <h2 className="mutation-start-title">{t("WS_MUTATION_UPLOAD_DOCUMENTS", "Upload Documents")}</h2>
      </div>
      <p style={{ color: "#666", marginBottom: "16px", fontSize: isMobileView ? "12px" : undefined }}>{t("WS_MUTATION_UPLOAD_HINT", "Please upload clear scans or photos. PDF, PNG or JPEG, up to 5 MB each.")}</p>

      {/* DigiLocker Consent Banner */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          padding: "12px 16px",
          marginBottom: "20px",
          borderRadius: "8px",
          border: "1px solid #cce0f5",
          background: "linear-gradient(90deg, #f3f8ff 0%, #eef5fc 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: "1 1 260px" }}>
          <div
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "50%",
              background: "#e1effe",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1f5fa8" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontWeight: 700, fontSize: "14px", color: "#1f5fa8" }}>
                {t("WS_MUTATION_USE_DIGILOCKER", "Use DigiLocker")}
              </span>
              {hasDigiLockerToken && (
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    padding: "2px 8px",
                    borderRadius: "12px",
                    background: "#dcfce7",
                    color: "#166534",
                  }}
                >
                  {t("WS_MUTATION_CONNECTED", "Connected")}
                </span>
              )}
            </div>
            <div style={{ fontSize: "12px", color: "#475569", marginTop: "2px" }}>
              {t("WS_MUTATION_DIGILOCKER_TEXT", "Allow DigiLocker to fetch your verified documents.")}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDigiLockerConsent}
          disabled={isConsenting}
          className="mutation-button"
        >
          <span>{t("WS_MUTATION_CONNECT_DIGILOCKER", "Connect DigiLocker")}</span>
        </button>
      </div>

      {/* Send-Back Action Required Banner */}
      {showSendBackBanner && (
        <div
          style={{
            padding: isMobileView ? "12px" : "14px 16px",
            backgroundColor: "#fff7ed",
            border: "1px solid #fdba74",
            borderRadius: "8px",
            marginBottom: "18px",
            color: "#7c2d12",
            fontSize: isMobileView ? "12px" : "13px",
            lineHeight: "1.5",
          }}
        >
          <div style={{ fontWeight: "700", fontSize: isMobileView ? "13px" : "14px", marginBottom: "6px" }}>
            {t("WS_MUTATION_SENT_BACK", "Application sent back. Action required")}
          </div>
          {zroReasonText && (
            <div>
              <strong>{t("WS_REASON", "Reason")}:</strong> {zroReasonText}
            </div>
          )}
          {zroRemarkText && (
            <div>
              <strong>{t("WS_MUTATION_REMARK_OFFICER", "Remark by the officer")}:</strong> {zroRemarkText}
            </div>
          )}
          {workflowCommentText && workflowCommentText !== zroRemarkText && (
            <div>
              <strong>{t("CS_COMMON_COMMENTS", "Comments")}:</strong> {workflowCommentText}
            </div>
          )}
          <div style={{ marginTop: "6px", color: "#9a3412" }}>
            {t("WS_MUTATION_SENT_BACK_TEXT", "Please upload again the documents marked 'Upload again'. Verified documents cannot be changed.")}
          </div>
        </div>
      )}

      {/* Validation summary */}
      {hasAttemptedSubmit && errorCount > 0 && (
        <div style={{ padding: isMobileView ? "10px 12px" : "12px 16px", backgroundColor: "#fdecea", color: "#611a15", borderRadius: "8px", border: "1px solid #f5c6cb", marginBottom: "16px", display: "flex", alignItems: "flex-start", gap: "8px" }}>
          <span style={{ fontWeight: "500", fontSize: isMobileView ? "12px" : "14px" }}>
            {t("WS_MUTATION_ITEMS_TO_CORRECT", { defaultValue: "Items to correct before you proceed: {TOTAL}", total: errorCount })}
          </span>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "24px", width: "100%" }}>
        
        {/* Row 1: Identity Proof */}
        <div style={getCardStyle("identity")}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
            <h3 style={{ fontSize: isMobileView ? "14px" : "16px", fontWeight: "bold", color: "#1f5fa8", margin: 0 }}>
              1. {t("WS_DOC_IDENTITY_PROOF", "Identity Proof")} {mandatoryIndicator}
            </h3>
            {renderEditStatusBadge("identity", identityProofFile)}
          </div>
          {renderDaRemarkNotice("identity", identityProofFile)}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobileView ? "1fr" : "1fr 1fr",
              gap: isMobileView ? "14px" : "20px",
              marginBottom: "16px",
              width: "100%",
            }}
          >
            <div>
              <CardLabel style={{ fontWeight: "bold" }}>{t("WS_DOCUMENT_TYPE_LABEL", "Document Type")} {mandatoryIndicator}</CardLabel>
              <Dropdown
                selected={identityProofType}
                option={identityOptions}
                disable={isEditFlow && daStatuses.identity.status === "verified"}
                select={(val) => { 
                  if (isEditFlow && daStatuses.identity.status === "verified") return;
                  if (val.code !== identityProofType?.code) {
                    setIdentityProofFile(null);
                    setIdentityFileUrl("");
                    setIdentityFileName("");
                    setRawFiles(prev => ({ ...prev, identity: null }));
                    setDocumentNumber("");
                    setIsDocumentUidLocked(false);
                    onDocumentChange?.({ identityProofType: val, documentNumber: "", identityProofDocumentId: null, identityFileName: "" });
                  }
                  setIdentityProofType(val); 
                  setFieldErrors(prev => ({ ...prev, identityType: null, documentNumber: null })); 
                }}
                optionKey="i18nKey"
                t={getOptionText(t)}
                placeholder={t("WS_MUTATION_SELECT_DOCUMENT_TYPE", "Select document type")}
                style={{ marginBottom: "0px" }}
              />
              {fieldErrors.identityType && <div style={errorTextStyle}>{fieldErrors.identityType}</div>}
            </div>

            <div>
              <CardLabel style={{ fontWeight: "bold" }}>{t("WS_MUTATION_DOCUMENT_NUMBER", "Document Number")} {mandatoryIndicator}</CardLabel>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <TextInput 
                  type="text"
                  value={documentNumber} 
                  maxLength={
                    identityProofType?.code === "AADHAAR"
                      ? 12
                      : identityProofType?.code === "PAN"
                      ? 10
                      : identityProofType?.code === "VOTER_ID"
                      ? 10
                      : identityProofType?.code === "DRIVING_LICENSE"
                      ? 15
                      : undefined
                  }
                  onChange={(e) => { 
                    if (!isDocumentUidLocked) {
                      let val = e.target.value;
                      if (identityProofType?.code === "AADHAAR") {
                        val = val.replace(/\D/g, "").slice(0, 12);
                      } else if (identityProofType?.code === "PAN") {
                        val = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
                      } else if (identityProofType?.code === "VOTER_ID") {
                        val = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
                      } else if (identityProofType?.code === "DRIVING_LICENSE") {
                        val = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15);
                      }
                      setDocumentNumber(val); 
                      const err = validateDocumentNumber(val, identityProofType);
                      setFieldErrors(prev => ({ ...prev, documentNumber: err })); 
                    }
                  }}
                  onBlur={() => {
                    const err = validateDocumentNumber(documentNumber, identityProofType);
                    setFieldErrors(prev => ({ ...prev, documentNumber: err }));
                  }}
                  placeholder={
                    identityProofType?.code === "AADHAAR"
                      ? t("WS_MUTATION_ENTER_AADHAAR", "Enter 12-digit Aadhaar number")
                      : identityProofType?.code === "PAN"
                      ? t("WS_MUTATION_ENTER_PAN", "Enter PAN (e.g. ABCDE1234F)")
                      : identityProofType?.code === "VOTER_ID"
                      ? t("WS_MUTATION_ENTER_VOTER_ID", "Enter Voter ID (e.g. ABC1234567)")
                      : identityProofType?.code === "DRIVING_LICENSE"
                      ? t("WS_MUTATION_ENTER_DRIVING_LICENCE", "Enter Driving Licence number (e.g. MH1420110012345)")
                      : t("WS_MUTATION_ENTER_DOCUMENT_NUMBER", "Enter document number")
                  } 
                  disabled={isDocumentUidLocked || (isEditFlow && daStatuses.identity.status === "verified")}
                  style={{ 
                    marginBottom: "0", 
                    WebkitTextSecurity: showDocumentNumber ? "none" : "disc",
                    width: "100%",
                    paddingRight: "40px",
                    ...(fieldErrors.documentNumber ? { border: "1px solid #d32f2f" } : {}),
                    ...(isDocumentUidLocked || (isEditFlow && daStatuses.identity.status === "verified") ? { backgroundColor: "#f0f0f0", cursor: "not-allowed", color: "#555" } : {})
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowDocumentNumber((prev) => !prev)}
                  title={showDocumentNumber ? t("WS_MUTATION_HIDE_DOCUMENT_NUMBER", "Hide Document Number") : t("WS_MUTATION_SHOW_DOCUMENT_NUMBER", "Show Document Number")}
                  aria-label={showDocumentNumber ? t("WS_MUTATION_HIDE_DOCUMENT_NUMBER", "Hide Document Number") : t("WS_MUTATION_SHOW_DOCUMENT_NUMBER", "Show Document Number")}
                  style={{
                    position: "absolute",
                    right: "10px",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: "4px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#555",
                  }}
                >
                  {showDocumentNumber ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              {fieldErrors.documentNumber && <div style={errorTextStyle}>{fieldErrors.documentNumber}</div>}
              {identityProofType?.code === "AADHAAR" && !fieldErrors.documentNumber && (
                <span style={{ fontSize: "12px", color: "#64748b", marginTop: "4px", display: "block" }}>{t("WS_MUTATION_FORMAT_AADHAAR", "Format: 12 digits")}</span>
              )}
              {identityProofType?.code === "PAN" && !fieldErrors.documentNumber && (
                <span style={{ fontSize: "12px", color: "#64748b", marginTop: "4px", display: "block" }}>{t("WS_MUTATION_FORMAT_PAN", "Format: ABCDE1234F")}</span>
              )}
              {identityProofType?.code === "VOTER_ID" && !fieldErrors.documentNumber && (
                <span style={{ fontSize: "12px", color: "#64748b", marginTop: "4px", display: "block" }}>{t("WS_MUTATION_FORMAT_VOTER_ID", "Format: ABC1234567")}</span>
              )}
              {identityProofType?.code === "DRIVING_LICENSE" && !fieldErrors.documentNumber && (
                <span style={{ fontSize: "12px", color: "#64748b", marginTop: "4px", display: "block" }}>{t("WS_MUTATION_FORMAT_DRIVING_LICENCE", "Format: MH1420110012345")}</span>
              )}
            </div>
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold", marginBottom: "8px" }}>{t("ES_PT_UPLOAD_FILE", "Upload File")} {mandatoryIndicator}</CardLabel>
            {isEditFlow ? (
              <>
                {renderEditUploadPanel({
                  docKey: "identity",
                  fileId: identityProofFile,
                  fileUrl: identityFileUrl,
                  fileName: identityFileName,
                  fallbackLabel: t("WS_DOC_IDENTITY_PROOF", "Identity Proof"),
                })}
                {fieldErrors.identityFile && <div style={errorTextStyle}>{fieldErrors.identityFile}</div>}
              </>
            ) : (
              <>
                <div style={uploadBoxStyle(!!fieldErrors.identityFile, !!identityProofFile)}>
                  {digiLockerUpload ? (
                    <UploadFileDigiLocker
                      id="identity-upload"
                      onUpload={(e, newFile) => {
                        if (newFile) {
                          setRawFiles(prev => ({ ...prev, identity: newFile }));
                        } else {
                          setRawFiles(prev => ({ ...prev, identity: e.target.files[0] }));
                        }
                      }}
                      onDelete={() => { 
                        setIdentityProofFile(null); 
                        setIdentityFileUrl("");
                        setIdentityFileName("");
                        setRawFiles(prev => ({ ...prev, identity: null })); 
                        setDocumentNumber(""); 
                        setIsDocumentUidLocked(false);
                        onDocumentChange?.({ identityProofDocumentId: null, identityFileName: "", documentNumber: "" });
                      }}
                      message={identityProofFile ? t("WS_MUTATION_UPLOADED", "Uploaded") : t("WS_MUTATION_CLICK_TO_UPLOAD", "Click to Upload")}
                      accept="image/*, .pdf, .png, .jpeg, .jpg"
                      uploadedFiles={identityProofFile && !rawFiles.identity ? [["Document", { fileStoreId: identityProofFile }]] : undefined}
                      removeTargetedFile={() => { 
                        setIdentityProofFile(null); 
                        setIdentityFileUrl("");
                        setIdentityFileName("");
                        setRawFiles(prev => ({ ...prev, identity: null })); 
                        setDocumentNumber(""); 
                        setIsDocumentUidLocked(false);
                        onDocumentChange?.({ identityProofDocumentId: null, identityFileName: "", documentNumber: "" });
                      }}
                      documentType={identityProofType?.code}
                      onDocumentNumber={(num) => {
                        setDocumentNumber(num);
                        setIsDocumentUidLocked(true);
                        setFieldErrors(prev => ({ ...prev, documentNumber: null }));
                      }}
                    />
                  ) : (
                    <UploadFile
                      id="identity-upload"
                      onUpload={(e) => setRawFiles(prev => ({ ...prev, identity: e.target.files[0] }))}
                      onDelete={() => { setIdentityProofFile(null); setIdentityFileUrl(""); setIdentityFileName(""); setRawFiles(prev => ({ ...prev, identity: null })); onDocumentChange?.({ identityProofDocumentId: null, identityFileName: "" }); }}
                      message={identityProofFile ? t("WS_MUTATION_UPLOADED", "Uploaded") : t("WS_MUTATION_CLICK_TO_UPLOAD", "Click to Upload")}
                      accept="image/*, .pdf, .png, .jpeg, .jpg"
                      uploadedFiles={identityProofFile && !rawFiles.identity ? [["Document", { fileStoreId: identityProofFile }]] : undefined}
                      removeTargetedFile={() => { setIdentityProofFile(null); setIdentityFileUrl(""); setIdentityFileName(""); setRawFiles(prev => ({ ...prev, identity: null })); onDocumentChange?.({ identityProofDocumentId: null, identityFileName: "" }); }}
                    />
                  )}
                </div>
                {fieldErrors.identityFile && <div style={errorTextStyle}>{fieldErrors.identityFile}</div>}
                {identityProofFile && <div style={successTextStyle}>{t("WS_MUTATION_DOCUMENT_UPLOAD_DONE", "✓ Document uploaded successfully")}</div>}
                {identityProofFile && identityFileUrl && (
                  <div style={{ marginTop: "8px" }}>
                    <a href={identityFileUrl} target="_blank" rel="noreferrer" style={{ color: "#1f5fa8", textDecoration: "underline", fontSize: "14px", display: "inline-flex", alignItems: "center" }}>
                      {t("CS_COMMON_VIEW", "View")} {identityFileName}
                    </a>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Row 2: Reason-Based Supporting Document */}
        <div style={getCardStyle("mutation")}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
            <h3 style={{ fontSize: isMobileView ? "14px" : "16px", fontWeight: "bold", color: "#1f5fa8", margin: 0 }}>
              2. {t("WS_MUTATION_PROOF", "Proof for the Name Change")} {mandatoryIndicator}
            </h3>
            {renderEditStatusBadge("mutation", mutationDocFile)}
          </div>
          {renderDaRemarkNotice("mutation", mutationDocFile)}

          <div style={{ marginBottom: "16px" }}>
            <CardLabel style={{ fontWeight: "bold" }}>{t("WS_MUTATION_DOCUMENT_NEEDED", "Document needed")}</CardLabel>
            <div style={{ padding: "10px 14px", backgroundColor: "#e9ecef", borderRadius: "4px", color: "#495057", fontSize: "14px", minHeight: "42px", display: "flex", alignItems: "center" }}>
              {reasonDocLabel}
            </div>
            {isDeathCertReason && (
              <div style={{ marginTop: "8px", padding: "8px 12px", backgroundColor: "#fff8e1", border: "1px solid #ffe082", borderRadius: "4px", color: "#795548", fontSize: "13px", fontWeight: "500" }}>
                {reasonCode === "WILL"
                  ? t("WS_MUTATION_UPLOAD_WILL_HERE", "Upload the will here. Upload the Death Certificate in section 3 below.")
                  : t("WS_MUTATION_UPLOAD_INHERITANCE_HERE", "Upload the inheritance document here. Upload the Death Certificate in section 3 below.")}
              </div>
            )}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold", marginBottom: "8px" }}>{t("ES_PT_UPLOAD_FILE", "Upload File")} {mandatoryIndicator}</CardLabel>
            {isEditFlow ? (
              <>
                {renderEditUploadPanel({
                  docKey: "mutation",
                  fileId: mutationDocFile,
                  fileUrl: mutationFileUrl,
                  fileName: mutationFileName,
                  fallbackLabel: t("WS_MUTATION_SUPPORTING_DOCUMENT", "Supporting Document"),
                })}
                {fieldErrors.mutationFile && <div style={errorTextStyle}>{fieldErrors.mutationFile}</div>}
              </>
            ) : (
              <>
                <div style={uploadBoxStyle(!!fieldErrors.mutationFile, !!mutationDocFile)}>
                  <UploadFile
                    id="mutation-upload"
                    onUpload={(e) => setRawFiles(prev => ({ ...prev, mutation: e.target.files[0] }))}
                    onDelete={() => { setMutationDocFile(null); setMutationFileUrl(""); setMutationFileName(""); setRawFiles(prev => ({ ...prev, mutation: null })); onDocumentChange?.({ saleDeedDocumentId: null, saleDeedFileName: "" }); }}
                    message={mutationDocFile ? t("WS_MUTATION_UPLOADED", "Uploaded") : t("WS_MUTATION_CLICK_TO_UPLOAD", "Click to Upload")}
                    accept="image/*, .pdf, .png, .jpeg, .jpg"
                    uploadedFiles={mutationDocFile && !rawFiles.mutation ? [["Document", { fileStoreId: mutationDocFile }]] : undefined}
                    removeTargetedFile={() => { setMutationDocFile(null); setMutationFileUrl(""); setMutationFileName(""); setRawFiles(prev => ({ ...prev, mutation: null })); onDocumentChange?.({ saleDeedDocumentId: null, saleDeedFileName: "" }); }}
                  />
                </div>
                {fieldErrors.mutationFile && <div style={errorTextStyle}>{fieldErrors.mutationFile}</div>}
                {mutationDocFile && <div style={successTextStyle}>{t("WS_MUTATION_DOCUMENT_UPLOAD_DONE", "✓ Document uploaded successfully")}</div>}
                {mutationDocFile && mutationFileUrl && (
                  <div style={{ marginTop: "8px" }}>
                    <a href={mutationFileUrl} target="_blank" rel="noreferrer" style={{ color: "#1f5fa8", textDecoration: "underline", fontSize: "14px", display: "inline-flex", alignItems: "center" }}>
                      {t("CS_COMMON_VIEW", "View")} {mutationFileName}
                    </a>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Row 3: Death Certificate (Only when Inheritance or Will is selected) */}
        {isDeathCertReason && (
          <div style={getCardStyle("deathCertificate")}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
              <h3 style={{ fontSize: isMobileView ? "14px" : "16px", fontWeight: "bold", color: "#1f5fa8", margin: 0 }}>
                3. {t("WS_MUTATION_DEATH_CERTIFICATE", "Death Certificate")} {mandatoryIndicator}
              </h3>
              {renderEditStatusBadge("deathCertificate", deathCertDocFile)}
            </div>
            {renderDaRemarkNotice("deathCertificate", deathCertDocFile)}

            <div style={{ marginBottom: "16px", padding: "8px 12px", backgroundColor: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: "4px", color: "#0c4a6e", fontSize: "13px", fontWeight: "500" }}>
              {reasonCode === "WILL"
                ? t("WS_MUTATION_DEATH_CERTIFICATE_WILL", "The Death Certificate is mandatory for a will. Please upload a clear copy.")
                : t("WS_MUTATION_DEATH_CERTIFICATE_INHERITANCE", "The Death Certificate is mandatory for inheritance. Please upload a clear copy.")}
            </div>

            <div>
              <CardLabel style={{ fontWeight: "bold", marginBottom: "8px" }}>{t("ES_PT_UPLOAD_FILE", "Upload File")} {mandatoryIndicator}</CardLabel>
              {isEditFlow ? (
                <>
                  {renderEditUploadPanel({
                    docKey: "deathCertificate",
                    fileId: deathCertDocFile,
                    fileUrl: deathCertFileUrl,
                    fileName: deathCertFileName,
                    fallbackLabel: t("WS_MUTATION_DEATH_CERTIFICATE", "Death Certificate"),
                  })}
                  {fieldErrors.deathCertificateFile && <div style={errorTextStyle}>{fieldErrors.deathCertificateFile}</div>}
                </>
              ) : (
                <>
                  <div style={uploadBoxStyle(!!fieldErrors.deathCertificateFile, !!deathCertDocFile)}>
                    <UploadFile
                      id="death-certificate-upload"
                      onUpload={(e) => setRawFiles(prev => ({ ...prev, deathCertificate: e.target.files[0] }))}
                      onDelete={() => { setDeathCertDocFile(null); setDeathCertFileUrl(""); setDeathCertFileName(""); setRawFiles(prev => ({ ...prev, deathCertificate: null })); onDocumentChange?.({ deathCertificateDocumentId: null, deathCertificateFileName: "" }); }}
                      message={deathCertDocFile ? t("WS_MUTATION_UPLOADED", "Uploaded") : t("WS_MUTATION_CLICK_TO_UPLOAD", "Click to Upload")}
                      accept="image/*, .pdf, .png, .jpeg, .jpg"
                      uploadedFiles={deathCertDocFile && !rawFiles.deathCertificate ? [["Document", { fileStoreId: deathCertDocFile }]] : undefined}
                      removeTargetedFile={() => { setDeathCertDocFile(null); setDeathCertFileUrl(""); setDeathCertFileName(""); setRawFiles(prev => ({ ...prev, deathCertificate: null })); onDocumentChange?.({ deathCertificateDocumentId: null, deathCertificateFileName: "" }); }}
                    />
                  </div>
                  {fieldErrors.deathCertificateFile && <div style={errorTextStyle}>{fieldErrors.deathCertificateFile}</div>}
                  {deathCertDocFile && <div style={successTextStyle}>{t("WS_MUTATION_DEATH_CERTIFICATE_DONE", "✓ Death Certificate uploaded successfully")}</div>}
                  {deathCertDocFile && deathCertFileUrl && (
                    <div style={{ marginTop: "8px" }}>
                      <a href={deathCertFileUrl} target="_blank" rel="noreferrer" style={{ color: "#1f5fa8", textDecoration: "underline", fontSize: "14px", display: "inline-flex", alignItems: "center" }}>
                        {t("CS_COMMON_VIEW", "View")} {deathCertFileName}
                      </a>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Row 4 (or 3): Survival Member Certificate (Only when Blood Relation is selected) */}
        {isBloodRelation && (
          <div style={getCardStyle("survival")}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
              <h3 style={{ fontSize: isMobileView ? "14px" : "16px", fontWeight: "bold", color: "#1f5fa8", margin: 0 }}>
                {isDeathCertReason ? 4 : 3}. {t("WS_MUTATION_SURVIVING_MEMBER", "Surviving Member Certificate")} {mandatoryIndicator}
              </h3>
              {renderEditStatusBadge("survival", survivalDocFile)}
            </div>
            {renderDaRemarkNotice("survival", survivalDocFile)}

            <div>
              <CardLabel style={{ fontWeight: "bold", marginBottom: "8px" }}>{t("ES_PT_UPLOAD_FILE", "Upload File")} {mandatoryIndicator}</CardLabel>
              {isEditFlow ? (
                <>
                  {renderEditUploadPanel({
                    docKey: "survival",
                    fileId: survivalDocFile,
                    fileUrl: survivalFileUrl,
                    fileName: survivalFileName,
                    fallbackLabel: t("WS_MUTATION_SURVIVING_MEMBER", "Surviving Member Certificate"),
                  })}
                  {fieldErrors.survivalFile && <div style={errorTextStyle}>{fieldErrors.survivalFile}</div>}
                </>
              ) : (
                <>
                  <div style={uploadBoxStyle(!!fieldErrors.survivalFile, !!survivalDocFile)}>
                    <UploadFile
                      id="survival-upload"
                      onUpload={(e) => setRawFiles(prev => ({ ...prev, survival: e.target.files[0] }))}
                      onDelete={() => { setSurvivalDocFile(null); setSurvivalFileUrl(""); setSurvivalFileName(""); setRawFiles(prev => ({ ...prev, survival: null })); onDocumentChange?.({ survivalMemberDocumentId: null, survivalMemberFileName: "" }); }}
                      message={survivalDocFile ? t("WS_MUTATION_UPLOADED", "Uploaded") : t("WS_MUTATION_CLICK_TO_UPLOAD", "Click to Upload")}
                      accept="image/*, .pdf, .png, .jpeg, .jpg"
                      uploadedFiles={survivalDocFile && !rawFiles.survival ? [["Document", { fileStoreId: survivalDocFile }]] : undefined}
                      removeTargetedFile={() => { setSurvivalDocFile(null); setSurvivalFileUrl(""); setSurvivalFileName(""); setRawFiles(prev => ({ ...prev, survival: null })); onDocumentChange?.({ survivalMemberDocumentId: null, survivalMemberFileName: "" }); }}
                    />
                  </div>
                  {fieldErrors.survivalFile && <div style={errorTextStyle}>{fieldErrors.survivalFile}</div>}
                  {survivalDocFile && <div style={successTextStyle}>{t("WS_MUTATION_SURVIVING_MEMBER_DONE", "✓ Surviving Member Certificate uploaded successfully")}</div>}
                  {survivalDocFile && survivalFileUrl && (
                    <div style={{ marginTop: "8px" }}>
                      <a href={survivalFileUrl} target="_blank" rel="noreferrer" style={{ color: "#1f5fa8", textDecoration: "underline", fontSize: "14px", display: "inline-flex", alignItems: "center" }}>
                        {t("CS_COMMON_VIEW", "View")} {survivalFileName}
                      </a>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

      </div>




      <div style={{ display: "flex", flexDirection: isMobileView ? "column" : "row", justifyContent: "space-between", alignItems: isMobileView ? "stretch" : "center", marginTop: isMobileView ? "24px" : "32px", gap: "12px" }}>
        {!isMobileView && (
          <button 
            type="button" 
            onClick={onBack} 
            className="mutation-button secondary"
          >
            {t("CS_COMMON_BACK", "Back")}
          </button>
        )}
        
        <div style={{ display: "flex", flexDirection: isMobileView ? "column" : "row", alignItems: isMobileView ? "stretch" : "center", gap: "12px" }}>
          <span style={{ fontSize: "12px", color: "#64748b", textAlign: isMobileView ? "center" : undefined }}>{t("WS_MUTATION_ALL_DOCUMENTS_MANDATORY", "All documents are mandatory")}</span>
          <button 
            type="button" 
            onClick={onProceed}
            disabled={isUploading}
            className="mutation-button"
          >
            {isUploading ? t("WS_COMMON_UPLOADING", "Uploading...") : t("WS_MUTATION_PROCEED_PREVIEW", "Proceed to Preview")}
          </button>
        </div>

        {isMobileView && (
          <button 
            type="button" 
            onClick={onBack} 
            className="mutation-button secondary"
          >
            {t("CS_COMMON_BACK", "Back")}
          </button>
        )}
      </div>

      {showToast && (
        <Toast
          error={showToast.key === "error"}
          warning={showToast.key === "warning"}
          success={showToast.key === "success"}
          label={t(showToast.message)}
          onClose={() => setShowToast(null)}
          isDleteBtn={true}
        />
      )}
    </Card>
  );
};

export default Step3_UploadDocuments;