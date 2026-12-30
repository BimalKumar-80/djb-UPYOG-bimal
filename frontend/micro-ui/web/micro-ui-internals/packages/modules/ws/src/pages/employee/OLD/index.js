import { FormComposer, Loader, Toast, VerticalTimeline } from "@djb25/digit-ui-react-components";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import _ from "lodash";
import cloneDeep from "lodash/cloneDeep";
import { createPayloadOfWS, updatePayloadOfWS, getNormalizedBankDetails } from "../../../utils";
import CheckPage from "./CheckPage";
import { newConfig as newConfigLocal } from "../../../config/wsCreateConfig";

const isRwhDoc = (doc) => {
  if (!doc) return false;
  const str = (
    (typeof doc === "string" ? doc : "") +
    " " +
    (doc?.documentType || "") +
    " " +
    (doc?.code || "") +
    " " +
    (doc?.i18nKey || "") +
    " " +
    (doc?.name || "") +
    " " +
    (doc?.documentName || "")
  ).toUpperCase();
  return str.includes("RAIN") || str.includes("HARVEST");
};

const isStpDoc = (doc) => {
  if (!doc) return false;
  const str = (
    (typeof doc === "string" ? doc : "") +
    " " +
    (doc?.documentType || "") +
    " " +
    (doc?.code || "") +
    " " +
    (doc?.i18nKey || "") +
    " " +
    (doc?.name || "") +
    " " +
    (doc?.documentName || "")
  ).toUpperCase();
  return str.includes("SEWER") || str.includes("SEWAGE") || str.includes("STP") || str.includes("TREATMENT");
};

const OLDApplication = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [canSubmit, setSubmitValve] = useState(false);
  const [isEnableLoader, setIsEnableLoader] = useState(false);
  const [showToast, setShowToast] = useState(null);
  // const [appDetails, setAppDetails] = useState({});
  // const [waterAndSewerageBoth, setWaterAndSewerageBoth] = useState(null);
  // const [currentStep, setCurrentStep] = useState(1);
  const [showCheckPage, setShowCheckPage] = useState(false);

  const isCitizen = Digit.UserService.getType()?.toUpperCase() === "CITIZEN";

  // FIX 1: Properly assign tenantId fallback (was a no-op before)
  let tenantId = Digit.ULBService.getCurrentTenantId();
  if (!tenantId) {
    tenantId = Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code;
  }

  const stateId = Digit.ULBService.getStateId();
  const mdmsOptions = useMemo(() => ({}), []);
  let { data: newConfig, isLoading } = Digit.Hooks.ws.useWSConfigMDMS.WSCreateConfig(stateId, mdmsOptions);

  const searchPropertyId = new URLSearchParams(location.search).get("propertyId");
  const verifiedPropertyId = useRef(sessionStorage.getItem("WS_OTP_VERIFIED_PROPERTY_ID"));
  const requestedPropertyId = location?.state?.propertyId || searchPropertyId || verifiedPropertyId.current;
  const [propertyId, setPropertyId] = useState(requestedPropertyId);
  const initialPropertyId = useRef(requestedPropertyId);

  const [sessionFormData, setSessionFormData, clearSessionFormData] = Digit.Hooks.useSessionStorage("PT_CREATE_EMP_WS_NEW_FORM", {});
  const formDataRef = useRef(sessionFormData || {});
  const sessionSaveTimeoutRef = useRef(null);

  const checkIsAuthRep = (type) => {
    if (!type) return false;
    const candidates = [typeof type === "string" ? type : "", type?.code, type?.name, type?.i18nKey, type?.i18nKey ? t(type.i18nKey) : ""].filter(
      Boolean,
    );
    return candidates.some((cand) => {
      const s = String(cand).toLowerCase();
      return s.includes("authorized") || s.includes("representative");
    });
  };

  const [isAuthorizedRep, setIsAuthorizedRep] = useState(() =>
    checkIsAuthRep(sessionFormData?.ConnectionDetails?.[0]?.applicantType || sessionFormData?.ConnectionDetails?.applicantType),
  );

  const timelineConfig = useMemo(() => {
    const holderLabel = isAuthorizedRep ? t("WS_APPLICANT_DETAILS_AUTHORIZED_REPRESENTATIVE") : t("WS_CONNECTION_HOLDER_DETAILS");

    return [
      { label: "WS_COMMON_PROPERTY_DETAILS" },
      { label: "WS_COMMON_CONNECTION_DETAIL" },
      { label: holderLabel },
      ...(isAuthorizedRep ? [] : [{ label: "Divyangjan Information" }, { label: "DJB Employee Information" }]),
      { label: "Rain Water Harvesting Information" },
      { label: "PT_LOCATION_DETAILS" },
      { label: "WS_PROPERTY_AND_WATER_CONNECTION_USE_DETAILS" },
      { label: "WS_BANK_DETAILS" },
      { label: "WS_DOCUMENTS" },
      { label: "WS_DECLARATION" },
    ].map((step, index) => ({
      route: `step-${index + 1}`,
      timeLine: [{ actions: step.label, currentStep: index + 1 }],
    }));
  }, [isAuthorizedRep, t]);

  const defaultValues = useMemo(() => {
    const fromStorage = Digit.SessionStorage.get("PT_CREATE_EMP_WS_NEW_FORM");
    if (fromStorage && Object.keys(fromStorage).length > 0) return fromStorage;
    if (sessionFormData && Object.keys(sessionFormData).length > 0) return sessionFormData;
    if (formDataRef.current && Object.keys(formDataRef.current).length > 0) return formDataRef.current;
    return {};
  }, [sessionFormData, showCheckPage]);

  const { data: propertyDetails } = Digit.Hooks.pt.usePropertySearch(
    { filters: { propertyIds: propertyId }, tenantId: tenantId },
    {
      filters: { propertyIds: propertyId },
      tenantId: tenantId,
      enabled: propertyId && propertyId === requestedPropertyId && propertyId === verifiedPropertyId.current,
    },
  );

  useEffect(() => {
    if (searchPropertyId) {
      const nextParams = new URLSearchParams(location.search);
      nextParams.delete("propertyId");
      const nextSearch = nextParams.toString();
      navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ""}`, {
        replace: true,
        state: {
          ...location.state,
          propertyId: requestedPropertyId,
        },
      });
      return;
    }

    if (requestedPropertyId !== initialPropertyId.current || (requestedPropertyId && requestedPropertyId !== verifiedPropertyId.current)) {
      clearSessionFormData();
      sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
      navigate(window.location.href.includes("/employee") ? "/digit-ui/employee/ws/info" : "/digit-ui/citizen/ws/info", { replace: true });
    }
  }, [clearSessionFormData, location.pathname, location.search, location.state, navigate, requestedPropertyId, searchPropertyId]);

  // FIX 2: Clear stale FORMSTATE_ERRORS from sessionStorage on component mount
  useEffect(() => {
    sessionStorage.removeItem("FORMSTATE_ERRORS");
  }, []);

  const config = useMemo(() => {
    const rawConfigs = newConfig && Array.isArray(newConfig) && newConfig.length > 0 ? newConfig : newConfigLocal;
    const foundConfig = rawConfigs?.find((conf) => conf.hideInCitizen && conf.isCreate);
    if (!foundConfig) return { body: [] };
    const configCopy = cloneDeep(foundConfig);
    const allCreateSections = configCopy?.body?.filter((section) => section?.isCreateConnection) || [];

    const desiredComponentOrder = [
      "CPTPropertySearchNSummary",
      "WSConnectionDetails",
      "WSConnectionHolderDetails",
      "WSDivyangjan",
      "WSDjbEmployee",
      "WSRainWaterHarvesting",
      "WSSewerTreatmentPlant",
      "WSPropertyLocationDetails",
      "PropertyWaterConnection",
      "WSActivationPlumberDetails",
      "WSRoadCuttingDetails",
      "WSBankDetails",
      "WSDocumentsEmployee",
    ];

    const reorderedBody = [];
    desiredComponentOrder.forEach((compName) => {
      const section = allCreateSections.find((s) => {
        const bodyComp = s.body?.[0]?.component;
        return bodyComp === compName || (compName === "WSConnectionDetails" && bodyComp === "WSConnectionDetails");
      });
      if (section) {
        reorderedBody.push(section);
      } else if (compName === "WSPropertyLocationDetails") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "propertyAddress",
              component: "WSPropertyLocationDetails",
              withoutLabel: true,
              isAutomaticFill: true,
              texts: {
                header: `${t("PT_LOCATION_DETAILS_AUTOMATIC_FILL_BY_PROPERTY")}`,
              },
              defaultOpen: false,
            },
          ],
        });
      } else if (compName === "PropertyWaterConnection") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "useDetails",
              component: "PropertyWaterConnection",
              withoutLabel: true,
              isAutomaticFill: true,
            },
          ],
        });
      } else if (compName === "WSDeclaration") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "declarationData",
              component: "WSDeclaration",
              withoutLabel: true,
            },
          ],
        });
      } else if (compName === "WSDjbEmployee") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "djbEmployee",
              component: "WSDjbEmployee",
              withoutLabel: true,
            },
          ],
        });
      } else if (compName === "WSDivyangjan") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "disability",
              component: "WSDivyangjan",
              withoutLabel: true,
              texts: {
                header: "Divyangjan Information",
              },
            },
          ],
        });
      } else if (compName === "WSRainWaterHarvesting") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "rainWaterHarvesting",
              component: "WSRainWaterHarvesting",
              withoutLabel: true,
              texts: {
                header: "Rain Water Harvesting Information",
              },
            },
          ],
        });
      } else if (compName === "WSSewerTreatmentPlant") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "sewerTreatmentPlant",
              component: "WSSewerTreatmentPlant",
              withoutLabel: true,
              texts: {
                header: "Sewer Treatment Plant (STP) Information",
              },
            },
          ],
        });
      } else if (compName === "WSBankDetails") {
        reorderedBody.push({
          isCreateConnection: true,
          body: [
            {
              type: "component",
              key: "bankDetails",
              component: "WSBankDetails",
              withoutLabel: true,
              texts: {
                header: "Bank Details",
              },
            },
          ],
        });
      }
    });

    allCreateSections.forEach((section) => {
      const bodyComp = section.body?.[0]?.component;
      if (bodyComp !== "CPTPropertySearchNSummary" && !reorderedBody.find((r) => r.body?.[0]?.component === bodyComp)) {
        reorderedBody.push(section);
      }
    });

    configCopy.body = reorderedBody;
    return configCopy;
  }, [newConfig, t]);

  useEffect(() => {
    const cptId = sessionFormData?.cpt?.details?.propertyId || Digit.SessionStorage.get("PT_CREATE_EMP_WS_NEW_FORM")?.cpt?.details?.propertyId;
    if (!propertyId && cptId) {
      setPropertyId(cptId);
    }
  }, [sessionFormData?.cpt, propertyId]);

  useEffect(() => {
    const hasProp =
      formDataRef.current?.cpt?.details?.propertyId ||
      sessionStorage.getItem("WS_OTP_VERIFIED_PROPERTY_ID") ||
      propertyId ||
      propertyDetails?.Properties?.[0]?.propertyId;

    if (hasProp && !canSubmit) {
      setSubmitValve(true);
    }
  }, [propertyId, propertyDetails]);

  useEffect(() => {
    if (showCheckPage) {
      window.history.pushState({ step: "check" }, "");
      const handlePopState = () => {
        setShowCheckPage(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      window.addEventListener("popstate", handlePopState);
      return () => window.removeEventListener("popstate", handlePopState);
    }
  }, [showCheckPage]);

  const {
    isLoading: creatingWaterApplicationLoading,

    mutate: waterMutation,
  } = Digit.Hooks.ws.useWaterCreateAPI("WATER");

  const {
    isLoading: updatingWaterApplicationLoading,

    mutate: waterUpdateMutation,
  } = Digit.Hooks.ws.useWSApplicationActions("WATER");

  const {
    isLoading: creatingSewerageApplicationLoading,

    mutate: sewerageMutation,
  } = Digit.Hooks.ws.useWaterCreateAPI("SEWERAGE");

  const {
    isLoading: updatingSewerageApplicationLoading,

    mutate: sewerageUpdateMutation,
  } = Digit.Hooks.ws.useWSApplicationActions("SEWERAGE");

  const onFormValueChange = (setValue, formData, formState) => {
    formDataRef.current = { ...formDataRef.current, ...formData };

    const authRepNow = checkIsAuthRep(
      formDataRef.current?.ConnectionDetails?.[0]?.applicantType || formDataRef.current?.ConnectionDetails?.applicantType,
    );
    if (authRepNow !== isAuthorizedRep) {
      setIsAuthorizedRep(authRepNow);
    }

    if (sessionSaveTimeoutRef.current) {
      clearTimeout(sessionSaveTimeoutRef.current);
    }
    sessionSaveTimeoutRef.current = setTimeout(() => {
      Digit.SessionStorage.set("PT_CREATE_EMP_WS_NEW_FORM", formDataRef.current);
      setSessionFormData(formDataRef.current);
    }, 300);

    // Always update errors to ensure validation state is in sync
    sessionStorage.setItem("FORMSTATE_ERRORS", JSON.stringify(formState?.errors || {}));

    const cptPropId = formData?.cpt?.details?.propertyId;
    if (!propertyId && cptPropId) {
      setPropertyId(cptPropId);
    }

    const findDjbDoc = (docs) => {
      if (!Array.isArray(docs)) return null;
      const found = docs.find(
        (d) =>
          (d?.documentType === "OWNER.DJB_EMPLOYEE_ID" || d?.documentType?.includes("DJB_EMPLOYEE_ID")) &&
          (d?.fileStoreId || d?.file || d?.filestoreId),
      );
      return found ? found.fileStoreId || found.file || found.filestoreId : null;
    };

    const djbData = formDataRef.current?.djbEmployee || formDataRef.current?.additionalDetails;
    const isDjbEmp = djbData?.isDjbEmployee === true || String(djbData?.isDjbEmployee) === "true";
    const djbDoc =
      djbData?.document?.fileStoreId ||
      (typeof djbData?.document === "string" && djbData?.document.trim()) ||
      djbData?.document ||
      findDjbDoc(formDataRef.current?.DocumentsRequired?.documents) ||
      findDjbDoc(formData?.DocumentsRequired?.documents) ||
      findDjbDoc(formDataRef.current?.documents?.documents) ||
      findDjbDoc(formData?.documents?.documents) ||
      findDjbDoc(formDataRef.current?.documents) ||
      findDjbDoc(formData?.documents);

    if (djbDoc) {
      if (!formDataRef.current.djbEmployee) formDataRef.current.djbEmployee = {};
      formDataRef.current.djbEmployee.document = djbDoc;
    }

    const isDjbEmpInvalid =
      isDjbEmp &&
      (!djbData?.employeeId || !String(djbData?.employeeId).trim() || !djbData?.designation || !String(djbData?.designation).trim() || !djbDoc);

    const rwhData = formDataRef.current?.rainWaterHarvesting || formDataRef.current?.additionalDetails;
    const isRwhRequired =
      rwhData?.hasCertificate === true ||
      String(rwhData?.hasCertificate) === "true" ||
      rwhData?.isRainwaterHarvesting === true ||
      String(rwhData?.isRainwaterHarvesting) === "true";

    const allCurrentDocs =
      formDataRef.current?.DocumentsRequired?.documents ||
      formData?.DocumentsRequired?.documents ||
      formDataRef.current?.documents?.documents ||
      formData?.documents?.documents ||
      formDataRef.current?.documents ||
      formData?.documents ||
      [];
    const isRwhDocUploaded = Array.isArray(allCurrentDocs) && allCurrentDocs.some((d) => isRwhDoc(d) && (d?.fileStoreId || d?.file));
    const isRwhInvalid = isRwhRequired && !isRwhDocUploaded;

    const hasProperty =
      formDataRef.current?.cpt?.details?.propertyId ||
      sessionStorage.getItem("WS_OTP_VERIFIED_PROPERTY_ID") ||
      propertyId ||
      propertyDetails?.Properties?.[0]?.propertyId;

    // Enable submit if property is selected
    const canSubmitNow = !!hasProperty;
    setSubmitValve((prev) => (prev !== canSubmitNow ? canSubmitNow : prev));
  };

  const onFormSubmit = (data) => {
    const combinedData = { ...formDataRef.current, ...data };
    formDataRef.current = combinedData;
    Digit.SessionStorage.set("PT_CREATE_EMP_WS_NEW_FORM", combinedData);
    setSessionFormData(combinedData);

    const hasProperty =
      combinedData?.cpt?.details?.propertyId ||
      sessionStorage.getItem("WS_OTP_VERIFIED_PROPERTY_ID") ||
      propertyId ||
      propertyDetails?.Properties?.[0]?.propertyId;

    if (!hasProperty) {
      console.warn("[WS] onSubmit EXIT: invalid property", { cpt: combinedData?.cpt, propertyDetails });
      setShowToast({ key: "error", message: "ERR_INVALID_PROPERTY_ID" });
      return;
    }

    // FIX 3: Proper property validation with clear logging
    if (!combinedData?.cpt?.id && !propertyDetails?.Properties?.[0]) {
      if (!combinedData?.cpt?.details || !propertyDetails) {
        console.warn("[WS] onSubmit EXIT: invalid property", { cpt: combinedData?.cpt, propertyDetails });
        setShowToast({ key: "error", message: "ERR_INVALID_PROPERTY_ID" });
        return;
      }
    }

    const docsFromStorage = (() => {
      try {
        const stored = sessionStorage.getItem("DISCONNECTION_EDIT_DOCS");
        return stored ? JSON.parse(stored) : [];
      } catch (e) {
        return [];
      }
    })();

    const allSubmitDocs = [
      ...(Array.isArray(combinedData?.DocumentsRequired?.documents) ? combinedData.DocumentsRequired.documents : []),
      ...(Array.isArray(combinedData?.documents?.documents) ? combinedData.documents.documents : []),
      ...(Array.isArray(combinedData?.documents) ? combinedData.documents : []),
      ...(Array.isArray(formDataRef.current?.DocumentsRequired?.documents) ? formDataRef.current.DocumentsRequired.documents : []),
      ...(Array.isArray(formDataRef.current?.documents?.documents) ? formDataRef.current.documents.documents : []),
      ...(Array.isArray(formDataRef.current?.documents) ? formDataRef.current.documents : []),
      ...docsFromStorage,
    ];

    const findDjbDocInSubmit = (docs) => {
      if (!Array.isArray(docs)) return null;
      const found = docs.find(
        (d) =>
          (d?.documentType === "OWNER.DJB_EMPLOYEE_ID" || d?.documentType?.includes("DJB_EMPLOYEE_ID")) &&
          (d?.fileStoreId || d?.file || d?.filestoreId),
      );
      return found ? found.fileStoreId || found.file || found.filestoreId : null;
    };

    const djbData = combinedData?.djbEmployee || combinedData?.additionalDetails;
    const isDjbEmp = djbData?.isDjbEmployee === true || String(djbData?.isDjbEmployee) === "true";

    const djbDoc =
      djbData?.document?.fileStoreId ||
      (typeof djbData?.document === "string" && djbData?.document.trim()) ||
      djbData?.document ||
      findDjbDocInSubmit(allSubmitDocs);

    const isDjbEmpInvalid =
      isDjbEmp &&
      (!djbData?.employeeId || !String(djbData?.employeeId).trim() || !djbData?.designation || !String(djbData?.designation).trim() || !djbDoc);

    if (isDjbEmpInvalid) {
      setShowToast({ key: "error", message: "ERR_FILL_ALL_MANDATORY_FIELDS" });
      return;
    }

    const rwhSubmitData = combinedData?.rainWaterHarvesting || combinedData?.additionalDetails;
    const isRwhYes =
      rwhSubmitData?.hasCertificate === true ||
      String(rwhSubmitData?.hasCertificate) === "true" ||
      rwhSubmitData?.isRainwaterHarvesting === true ||
      String(rwhSubmitData?.isRainwaterHarvesting) === "true";
    const isRwhAdequacyYes =
      rwhSubmitData?.hasAdequacyCertificate === true ||
      String(rwhSubmitData?.hasAdequacyCertificate) === "true" ||
      rwhSubmitData?.hasRainWaterHarvestingAdequacyCertificate === true ||
      String(rwhSubmitData?.hasRainWaterHarvestingAdequacyCertificate) === "true" ||
      rwhSubmitData?.applyForAdequacyCertificate === true ||
      String(rwhSubmitData?.applyForAdequacyCertificate) === "true";

    const isRwhSubmitRequired = isRwhYes && isRwhAdequacyYes;

    const rwhSubmitDoc = Array.isArray(allSubmitDocs) ? allSubmitDocs.find((d) => isRwhDoc(d) && (d?.fileStoreId || d?.file)) : null;
    const rwhSubmitDocNum =
      rwhSubmitDoc?.documentUid ||
      rwhSubmitDoc?.documentNumber ||
      combinedData?.additionalDetails?.rainWaterHarvestingDocumentNumber ||
      combinedData?.additionalDetails?.otherDocumentNumber;

    if (isRwhSubmitRequired) {
      if (!rwhSubmitDoc) {
        setShowToast({
          key: "error",
          message: t("ERR_RWH_CERTIFICATE_MANDATORY") || "Rain Water Harvesting Certificate is mandatory to upload",
        });
        return;
      }
      if (!rwhSubmitDocNum || !String(rwhSubmitDocNum).trim()) {
        setShowToast({
          key: "error",
          message: t("ERR_RWH_DOC_NUMBER_MANDATORY") || "Rain Water Harvesting Certificate Document Number is mandatory",
        });
        return;
      }
    }

    const stpSubmitData = combinedData?.sewerTreatmentPlant || combinedData?.additionalDetails;
    const isStpYes =
      stpSubmitData?.hasCertificate === true ||
      String(stpSubmitData?.hasCertificate) === "true" ||
      stpSubmitData?.hasStp === true ||
      String(stpSubmitData?.hasStp) === "true" ||
      stpSubmitData?.isSewerTreatmentPlant === true ||
      String(stpSubmitData?.isSewerTreatmentPlant) === "true";
    const isStpAdequacyYes =
      stpSubmitData?.hasAdequacyCertificate === true ||
      String(stpSubmitData?.hasAdequacyCertificate) === "true" ||
      stpSubmitData?.hasStpAdequacyCertificate === true ||
      String(stpSubmitData?.hasStpAdequacyCertificate) === "true" ||
      stpSubmitData?.hasSewerTreatmentPlantAdequacyCertificate === true ||
      String(stpSubmitData?.hasSewerTreatmentPlantAdequacyCertificate) === "true" ||
      stpSubmitData?.applyForAdequacyCertificate === true ||
      String(stpSubmitData?.applyForAdequacyCertificate) === "true" ||
      stpSubmitData?.applyForStpAdequacyCertificate === true ||
      String(stpSubmitData?.applyForStpAdequacyCertificate) === "true";

    const isStpSubmitRequired = isStpYes && isStpAdequacyYes;
    const stpDoc = Array.isArray(allSubmitDocs) ? allSubmitDocs.find((d) => isStpDoc(d) && (d?.fileStoreId || d?.file)) : null;

    if (isStpSubmitRequired) {
      if (!stpDoc) {
        setShowToast({
          key: "error",
          message: t("ERR_STP_CERTIFICATE_MANDATORY") || "Sewer Treatment Plant (STP) Certificate is mandatory to upload",
        });
        return;
      }
      if (!stpDoc?.validityDate && !stpDoc?.validityUpTo && !stpDoc?.additionalDetails?.validityDate) {
        setShowToast({
          key: "error",
          message: t("ERR_STP_VALIDITY_DATE_MANDATORY") || "Validity up to date is mandatory for Sewer Treatment Plant (STP) Certificate",
        });
        return;
      }
    }

    if (djbDoc) {
      if (!combinedData.djbEmployee) combinedData.djbEmployee = {};
      combinedData.djbEmployee.document = djbDoc;
      if (!formDataRef.current.djbEmployee) formDataRef.current.djbEmployee = {};
      formDataRef.current.djbEmployee.document = djbDoc;
    }

    const hasBankDetailsStep = config?.body?.some((s) => s.body?.[0]?.component === "WSBankDetails");
    if (hasBankDetailsStep) {
      const bankData =
        combinedData?.bankDetails?.bankDetails ||
        combinedData?.bankDetails ||
        formDataRef.current?.bankDetails?.bankDetails ||
        formDataRef.current?.bankDetails;

      const isBankInvalid =
        !bankData?.bankName ||
        !String(bankData?.bankName).trim() ||
        !(bankData?.bankBranchName || bankData?.branchName) ||
        !String(bankData?.bankBranchName || bankData?.branchName).trim() ||
        !bankData?.ifscCode ||
        !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(bankData?.ifscCode).trim().toUpperCase()) ||
        !(bankData?.bankAccountNumber || bankData?.accountNumber) ||
        !/^[0-9]{1,18}$/.test(String(bankData?.bankAccountNumber || bankData?.accountNumber).trim());

      if (isBankInvalid) {
        setShowToast({
          key: "error",
          message: t("ERR_BANK_DETAILS_MANDATORY") || "All Bank Details fields are mandatory",
        });
        return;
      }
    }

    // const hasPhoto = allSubmitDocs.some(
    //   (d) =>
    //     (d?.documentType === "OWNER.PHOTO" || d?.documentType?.includes("PHOTO") || d?.documentType === "OWNER.APPLICANTPHOTO") &&
    //     (d?.fileStoreId || d?.file)
    // );
    // if (!hasPhoto) {
    //   setShowToast({ key: "error", message: t("WS_PHOTO_MANDATORY") || "Applicant Photo is mandatory" });
    //   return;
    // }

    const hasIdentity = allSubmitDocs.some(
      (d) => (d?.documentType?.includes("IDENTITYPROOF") || d?.documentType?.includes("IDENTITY")) && (d?.fileStoreId || d?.file),
    );
    if (!hasIdentity) {
      setShowToast({ key: "error", message: t("WS_IDENTITY_PROOF_MANDATORY") || "Identity Proof Document is mandatory" });
      return;
    }

    const hasOwnership = allSubmitDocs.some(
      (d) => (d?.documentType?.includes("ADDRESSPROOF") || d?.documentType?.includes("OWNERSHIP")) && (d?.fileStoreId || d?.file),
    );
    if (!hasOwnership) {
      setShowToast({ key: "error", message: t("WS_OWNERSHIP_PROOF_MANDATORY") || "Ownership Proof Document is mandatory" });
      return;
    }

    const propAddDet = combinedData?.cpt?.details?.additionalDetails || combinedData?.additionalDetails || {};
    if (propAddDet?.isInfraChargesPaid === "YES") {
      const hasInfraReceipt = allSubmitDocs.some(
        (d) => (d?.documentType === "INFRA_CHARGES_RECEIPT" || d?.documentType?.includes("PRE_EXISTING_CONSTRUCTION")) && (d?.fileStoreId || d?.file),
      );
      if (!hasInfraReceipt) {
        setShowToast({ key: "error", message: t("WS_INFRA_RECEIPT_MANDATORY") || "Please upload Receipt for Infra Document" });
        return;
      }
    } else if (propAddDet?.isInfraChargesPaid === "NO" && propAddDet?.isPreviousWaterConnectionExist === "YES") {
      const prevProofTypes = ["PREV_WATER_CONN_BILL", "PROPERTY_TAX_RECEIPT", "ELECTRICITY_BILL", "SALE_DEED_REGISTRY", "OTHER_PREEXISTENCE_PROOF"];
      const hasPrevProof = allSubmitDocs.some(
        (d) => (d?.documentType?.includes("PRE_EXISTING_CONSTRUCTION") || prevProofTypes.includes(d?.documentType)) && (d?.fileStoreId || d?.file),
      );
      if (!hasPrevProof) {
        setShowToast({
          key: "error",
          message: t("WS_PREEXISTENCE_PROOF_MANDATORY") || "Please upload proof of property pre-existence",
        });
        return;
      }
    }

    if (combinedData?.bankDetails) {
      combinedData.bankDetails = {
        ...combinedData.bankDetails,
        branchName: combinedData.bankDetails.branchName || combinedData.bankDetails.bankBranchName,
        bankBranchName: combinedData.bankDetails.bankBranchName || combinedData.bankDetails.branchName,
        bankAccountNumber: combinedData.bankDetails.bankAccountNumber || combinedData.bankDetails.accountNumber,
        accountNumber: combinedData.bankDetails.accountNumber || combinedData.bankDetails.bankAccountNumber,
      };
      if (formDataRef.current) {
        formDataRef.current.bankDetails = combinedData.bankDetails;
      }
    }

    // Validation passed, show CheckPage
    setShowCheckPage(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const processSubmission = async (data) => {
    // DEBUG: Remove these logs once issue is confirmed fixed
    const basePath = window.location.href.includes("/employee") ? "/digit-ui/employee/ws" : "/digit-ui/citizen/ws";

    if (data?.useDetails?.useDetails) {
      data.useDetails = { ...data.useDetails, ...data.useDetails.useDetails };
      delete data.useDetails.useDetails;
    }

    if (data?.ConnectionDetails?.[0]) {
      const srv = data.ConnectionDetails[0].serviceType;
      const srvCode = (typeof srv === "object" ? srv?.code : srv) || "WATER";
      const srvUpper = srvCode?.toUpperCase() || "";
      data.ConnectionDetails[0].water = srvUpper.includes("WATER") || srvUpper === "BOTH";
      data.ConnectionDetails[0].sewerage = srvUpper.includes("SEWERAGE") || srvUpper === "BOTH";
      data.ConnectionDetails[0].service =
        srvUpper.includes("WATER") && srvUpper.includes("SEWERAGE") ? "Water And Sewerage" : srvUpper.includes("SEWERAGE") ? "Sewerage" : "Water";
      if (typeof srv !== "object") {
        data.ConnectionDetails[0].serviceType = { code: srvCode, i18nKey: srvCode === "WATER" ? "Water Connection" : undefined };
      }
    } else {
      data.ConnectionDetails = [
        {
          serviceType: { code: "WATER", i18nKey: "Water Connection" },
          water: true,
          sewerage: false,
          service: "Water",
        },
      ];
    }

    const connDetail = data?.ConnectionDetails?.[0] || {};
    if (data?.useDetails) {
      data.useDetails = { ...connDetail, ...data.useDetails };
    }

    if (data?.DocumentsRequired?.documents) {
      const docs = data.DocumentsRequired.documents;
      const identityDoc = docs.find((d) => d?.documentType?.includes("IDENTITYPROOF"));
      const ownershipDoc = docs.find((d) => d?.documentType?.includes("ADDRESSPROOF") || d?.documentType?.includes("OWNERSHIPPROOF"));
      const otherDoc = docs.find((d) => d?.documentType?.includes("OTHERDOCUMENTS"));

      const docWithValidity = docs.find(
        (d) => d?.validityDate || d?.validityUpTo || d?.date || d?.additionalDetails?.validityDate || d?.additionalDetails?.validityUpTo,
      );
      const valDate =
        docWithValidity?.validityDate ||
        docWithValidity?.validityUpTo ||
        docWithValidity?.date ||
        docWithValidity?.additionalDetails?.validityDate ||
        docWithValidity?.additionalDetails?.validityUpTo ||
        "";
      const rwhDoc = docs.find((d) => isRwhDoc(d));
      const stpDoc = docs.find((d) => isStpDoc(d));
      const rwhValDate = rwhDoc?.validityDate || rwhDoc?.validityUpTo || rwhDoc?.date || rwhDoc?.additionalDetails?.validityDate || "";
      const stpValDate = stpDoc?.validityDate || stpDoc?.validityUpTo || stpDoc?.date || stpDoc?.additionalDetails?.validityDate || "";

      data.documents = {
        documents: docs,
        identityProofNumber: identityDoc?.documentUid || "",
        ownershipDocumentNumber: ownershipDoc?.documentUid || "",
        otherDocumentNumber: otherDoc?.documentUid || "",
        validityDate: valDate || undefined,
        validityUpTo: valDate || undefined,
        date: valDate || undefined,
        rwhValidityDate: rwhValDate || undefined,
        stpValidityDate: stpValDate || undefined,
      };
    }

    const djbDoc =
      data?.djbEmployee?.document?.fileStoreId ||
      (typeof data?.djbEmployee?.document === "string" && data?.djbEmployee?.document.trim()) ||
      data?.djbEmployee?.document ||
      data?.DocumentsRequired?.documents?.find((d) => d?.documentType === "OWNER.DJB_EMPLOYEE_ID" || d?.documentType?.includes("DJB_EMPLOYEE_ID"))
        ?.fileStoreId ||
      data?.documents?.documents?.find((d) => d?.documentType === "OWNER.DJB_EMPLOYEE_ID" || d?.documentType?.includes("DJB_EMPLOYEE_ID"))
        ?.fileStoreId;

    if (djbDoc) {
      if (!data.djbEmployee) data.djbEmployee = {};
      data.djbEmployee.document = djbDoc;
    }

    if (data?.propertyAddress) {
      data.propertyAddress = {
        ...data.propertyAddress,
        pinCode: data.propertyAddress.pincode || data.propertyAddress.pinCode,
        street: data.propertyAddress.streetName || data.propertyAddress.street,
        Latitude: data.propertyAddress.latitude || data.propertyAddress.Latitude,
        Longitude: data.propertyAddress.longitude || data.propertyAddress.Longitude,
        address: data.propertyAddress.addressLine1 || data.propertyAddress.address,
        Assembly: data.propertyAddress.assembly || data.propertyAddress.Assembly,
      };
      if (!data.zro && data.propertyAddress.zro) {
        data.zro = data.propertyAddress.zro;
      }
    }

    if (data?.bankDetails) {
      data.bankDetails = {
        ...data.bankDetails,
        branchName: data.bankDetails.branchName || data.bankDetails.bankBranchName,
        bankBranchName: data.bankDetails.bankBranchName || data.bankDetails.branchName,
        bankAccountNumber: data.bankDetails.bankAccountNumber || data.bankDetails.accountNumber,
        accountNumber: data.bankDetails.accountNumber || data.bankDetails.bankAccountNumber,
      };
    }

    if (data?.declarationData) {
      const declarations = data.declarationData?.agree ? true : false;
      const sigFsId =
        data.declarationData?.signatureFileStoreId ||
        data.declarationData?.signatureFile?.fileStoreId ||
        (typeof data.declarationData?.signatureFile === "string" ? data.declarationData?.signatureFile : null) ||
        data.declarationData?.signature ||
        null;

      // if (!sigFsId) {
      //   setShowToast({
      //     key: "error",
      //     message: t("ERR_SIGNATURE_MANDATORY") || "Signature is mandatory to submit application",
      //   });
      //   return;
      // }

      const sigFileName =
        data.declarationData?.signatureFileName ||
        data.declarationData?.signatureFile?.name ||
        data.declarationData?.signatureFile?.fileName ||
        "signature.png";

      data.declaration = {
        ...data.declarationData,
        submittedBy:
          typeof data.declarationData?.submittedBy === "object" ? data.declarationData?.submittedBy?.code : data.declarationData?.submittedBy,
        agree: declarations,
        declarations: data.declarationData?.declarations || Array(10).fill(declarations),
        signatureFileStoreId: sigFsId,
        signatureFileName: sigFileName,
        signature: sigFsId,
        signatureFile: sigFsId ? { fileStoreId: sigFsId, fileName: sigFileName } : null,
      };
      data.declarationData.submittedBy = data.declaration.submittedBy;
      data.declarationData.agree = data.declaration.agree;
      data.declarationData.declarations = data.declaration.declarations;
      if (sigFsId) {
        data.declarationData.signatureFileStoreId = sigFsId;
        data.declarationData.signatureFileName = sigFileName;
        data.declarationData.signature = sigFsId;
        data.declarationData.signatureFile = { fileStoreId: sigFsId, fileName: sigFileName };
      }
    }

    const docsList = data?.DocumentsRequired?.documents || data?.documents?.documents || data?.documents || [];
    const rwhDocFromList = Array.isArray(docsList) ? docsList.find((d) => isRwhDoc(d)) : null;
    const stpDocFromList = Array.isArray(docsList) ? docsList.find((d) => isStpDoc(d)) : null;
    const generalDocWithVal = Array.isArray(docsList)
      ? docsList.find((d) => d?.validityDate || d?.validityUpTo || d?.date || d?.additionalDetails?.validityDate)
      : null;
    const extractedValDate =
      generalDocWithVal?.validityDate ||
      generalDocWithVal?.validityUpTo ||
      generalDocWithVal?.date ||
      generalDocWithVal?.additionalDetails?.validityDate ||
      data?.documents?.validityDate ||
      "";
    const extractedRwhDate =
      rwhDocFromList?.validityDate ||
      rwhDocFromList?.validityUpTo ||
      rwhDocFromList?.date ||
      rwhDocFromList?.additionalDetails?.validityDate ||
      extractedValDate;
    const extractedStpDate =
      stpDocFromList?.validityDate ||
      stpDocFromList?.validityUpTo ||
      stpDocFromList?.date ||
      stpDocFromList?.additionalDetails?.validityDate ||
      extractedValDate;

    if (data?.rainWaterHarvesting) {
      const isRwh = !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting);
      const isAdequacy =
        isRwh &&
        !!(
          data?.rainWaterHarvesting?.hasAdequacyCertificate ||
          data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
          data?.rainWaterHarvesting?.applyForAdequacyCertificate
        );
      const rwhDocNum = rwhDocFromList?.documentUid || rwhDocFromList?.documentNumber || data?.additionalDetails?.rainWaterHarvestingDocumentNumber;
      data.additionalDetails = {
        ...data.additionalDetails,
        ...data.rainWaterHarvesting,
        hasRainWaterHarvestingCertificate: isRwh,
        isRainwaterHarvesting: isRwh,
        hasAdequacyCertificate: isAdequacy,
        hasRainWaterHarvestingAdequacyCertificate: isAdequacy,
        applyForAdequacyCertificate: isAdequacy,
        validityDate: extractedRwhDate || undefined,
        validityUpTo: extractedRwhDate || undefined,
        date: extractedRwhDate || undefined,
        rwhValidityDate: extractedRwhDate || undefined,
        ...(rwhDocNum ? { rainWaterHarvestingDocumentNumber: rwhDocNum } : {}),
      };
      if (extractedRwhDate) {
        data.rainWaterHarvesting.validityDate = extractedRwhDate;
        data.rainWaterHarvesting.validityUpTo = extractedRwhDate;
        data.rainWaterHarvesting.date = extractedRwhDate;
      }
      if (rwhDocNum) {
        data.rainWaterHarvesting.rainWaterHarvestingDocumentNumber = rwhDocNum;
        data.rainWaterHarvesting.documentNumber = rwhDocNum;
      }
    }

    if (data?.sewerTreatmentPlant) {
      const isStp = !!(
        data?.sewerTreatmentPlant?.hasCertificate ||
        data?.sewerTreatmentPlant?.hasStp ||
        data?.sewerTreatmentPlant?.isSewerTreatmentPlant
      );
      const isAdequacy =
        isStp &&
        !!(
          data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate
        );
      data.additionalDetails = {
        ...data.additionalDetails,
        ...data.sewerTreatmentPlant,
        hasSewerTreatmentPlant: isStp,
        isSewerTreatmentPlant: isStp,
        hasStp: isStp,
        hasAdequacyCertificate: isAdequacy,
        hasStpAdequacyCertificate: isAdequacy,
        hasSewerTreatmentPlantAdequacyCertificate: isAdequacy,
        applyForAdequacyCertificate: isAdequacy,
        applyForStpAdequacyCertificate: isAdequacy,
        validityDate: extractedStpDate || undefined,
        validityUpTo: extractedStpDate || undefined,
        date: extractedStpDate || undefined,
        stpValidityDate: extractedStpDate || undefined,
      };
      if (extractedStpDate) {
        data.sewerTreatmentPlant.validityDate = extractedStpDate;
        data.sewerTreatmentPlant.validityUpTo = extractedStpDate;
        data.sewerTreatmentPlant.date = extractedStpDate;
      }
    }

    if (data?.bankDetails) {
      const normalizedBank = getNormalizedBankDetails(data);
      if (normalizedBank) {
        data.additionalDetails = {
          ...data.additionalDetails,
          ...normalizedBank,
          bankDetails: normalizedBank,
        };
      }
    }

    // Ensure cpt details are set before payload creation
    if (!data?.cpt?.details) {
      data.cpt = {
        details: propertyDetails?.Properties?.[0],
      };
    }

    const infraPaidVal =
      data?.waterConnection?.useDetails?.isInfraChargesPaid ||
      data?.waterConnection?.isInfraChargesPaid ||
      data?.cpt?.details?.additionalDetails?.isInfraChargesPaid ||
      propertyDetails?.Properties?.[0]?.additionalDetails?.isInfraChargesPaid ||
      null;
    const prevWaterConnVal =
      infraPaidVal === "NO"
        ? data?.waterConnection?.useDetails?.isPreviousWaterConnectionExist ||
          data?.waterConnection?.isPreviousWaterConnectionExist ||
          data?.cpt?.details?.additionalDetails?.isPreviousWaterConnectionExist ||
          propertyDetails?.Properties?.[0]?.additionalDetails?.isPreviousWaterConnectionExist ||
          null
        : null;
    if (infraPaidVal !== null) {
      data.additionalDetails = {
        ...data.additionalDetails,
        isInfraChargesPaid: infraPaidVal,
        isPreviousWaterConnectionExist: prevWaterConnVal,
      };
    }
    data.channel = Digit.UserService.getType()?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER";

    // Ensure applicationSelection is set for createPayloadOfWS compatibility
    data.applicationSelection = {
      serviceType: connDetail?.serviceType || { code: "WATER", i18nKey: "Water Connection" },
      connectionType: connDetail?.connectionType || { code: "Metered" },
      applicantType: connDetail?.applicantType || { code: "NONPTPRESSURE" },
      categoryType: connDetail?.categoryType || {
        code:
          data?.ConnectionHolderDetails?.[0]?.ownerType?.code ||
          data?.ConnectionHolderDetails?.[0]?.ownerType ||
          propertyDetails?.Properties?.[0]?.owners?.[0]?.ownerType ||
          "NONE",
      },
      domesticType: connDetail?.domesticType,
      departmentType: connDetail?.departmentType,
      temporaryConnection: connDetail?.temporaryType,
      waterDemandType: connDetail?.waterDemandType,
      ownerContactNumber: data?.ConnectionHolderDetails?.[0]?.mobileNumber || data?.cpt?.details?.owners?.[0]?.mobileNumber,
    };

    // const allDetails = cloneDeep(data);
    const payload = await createPayloadOfWS(data);

    // DEBUG: Log payload to confirm water/sewerage fields are present

    // FIX 5: Guard against empty payload — show a meaningful error instead of silent no-op
    if (!payload?.water && !payload?.sewerage) {
      console.error("[WS] onSubmit EXIT: payload has neither water nor sewerage", payload);
      setShowToast({ key: "error", message: "ERR_CONNECTION_TYPE_MISSING" });
      return;
    }

    let waterAndSewerageLoader = false;
    // waterLoader = false,
    // sewerageLoader = false;

    if (payload?.water && payload?.sewerage) waterAndSewerageLoader = true;
    // if (payload?.water && !payload?.sewerage) waterLoader = true;
    // if (!payload?.water && payload?.sewerage) sewerageLoader = true;

    let waterConnection = { WaterConnection: payload, disconnectRequest: false, reconnectRequest: false };
    let sewerageConnection = { SewerageConnection: payload, disconnectRequest: false, reconnectRequest: false };

    if (waterAndSewerageLoader) {
      // setWaterAndSewerageBoth(true);
      sessionStorage.setItem("setWaterAndSewerageBoth", JSON.stringify(false));
    } else {
      sessionStorage.setItem("setWaterAndSewerageBoth", JSON.stringify(false));
    }

    // Case 1: Both Water and Sewerage (Sewerage API commented out - only Water runs)
    if (payload?.water && payload?.sewerage) {
      if (waterMutation) {
        setIsEnableLoader(true);
        await waterMutation(waterConnection, {
          onError: (error) => {
            setIsEnableLoader(false);
            setShowToast({
              key: "error",
              message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
            });
          },
          onSuccess: async (waterData) => {
            let response = await updatePayloadOfWS(waterData?.WaterConnection?.[0], "WATER");
            let waterConnectionUpdate = { WaterConnection: response, disconnectRequest: false, reconnectRequest: false };

            await new Promise((resolve) => setTimeout(resolve, 5000));
            waterUpdateMutation(waterConnectionUpdate, {
              onError: (error) => {
                setIsEnableLoader(false);
                setShowToast({
                  key: "error",
                  message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
                });
              },
              onSuccess: async (waterUpdateData) => {
                // setAppDetails((prev) => ({ ...prev, waterConnection: waterUpdateData?.WaterConnection?.[0] }));
                clearSessionFormData();
                sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
                navigate(`${basePath}/ws-response?applicationNumber=${waterUpdateData?.WaterConnection?.[0]?.applicationNo}`);

                /*
                // Sewerage API commented out - only Water runs
                await sewerageMutation(sewerageConnection, {
                  onError: (error) => {
                    setIsEnableLoader(false);
                    setShowToast({
                      key: "error",
                      message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
                    });
                  },
                  onSuccess: async (sewerageData) => {
                    let response = await updatePayloadOfWS(sewerageData?.SewerageConnections?.[0], "SEWERAGE");
                    let sewerageConnectionUpdate = { SewerageConnection: response, disconnectRequest: false, reconnectRequest: false };

                    await new Promise((resolve) => setTimeout(resolve, 5000));
                    await sewerageUpdateMutation(sewerageConnectionUpdate, {
                      onError: (error) => {
                        setIsEnableLoader(false);
                        setShowToast({
                          key: "error",
                          message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
                        });
                      },
                      onSuccess: async (sewerageUpdateData) => {
                        // setAppDetails((prev) => ({ ...prev, sewerageConnection: sewerageUpdateData?.SewerageConnections?.[0] }));
                        clearSessionFormData();
                        sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
                        navigate(`${basePath}/ws-response?applicationNumber=${waterUpdateData?.WaterConnection?.[0]?.applicationNo}&applicationNumber1=${sewerageUpdateData?.SewerageConnections?.[0]?.applicationNo}`);
                      },
                    });
                  },
                });
                */
              },
            });
          },
        });
      }
    }
    // Case 2: Only Water
    else if (payload?.water && !payload?.sewerage) {
      if (waterMutation) {
        setIsEnableLoader(true);
        await waterMutation(waterConnection, {
          onError: (error) => {
            setIsEnableLoader(false);
            console.error("[WS] waterMutation error", error);
            setShowToast({
              key: "error",
              message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
            });
          },
          onSuccess: async (data) => {
            let response = await updatePayloadOfWS(data?.WaterConnection?.[0], "WATER");
            let waterConnectionUpdate = { WaterConnection: response };

            await new Promise((resolve) => setTimeout(resolve, 5000));
            waterUpdateMutation(waterConnectionUpdate, {
              onError: (error) => {
                setIsEnableLoader(false);
                console.error("[WS] waterUpdateMutation error", error);
                setShowToast({
                  key: "error",
                  message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
                });
              },
              onSuccess: (data) => {
                // setAppDetails((prev) => ({ ...prev, waterConnection: data?.WaterConnection?.[0] }));
                clearSessionFormData();
                sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
                navigate(`${basePath}/ws-response?applicationNumber=${data?.WaterConnection?.[0]?.applicationNo}`);
              },
            });
          },
        });
      }
    }
    // Case 3: Only Sewerage (Commented out - Sewerage API disabled)
    /*
    else if (payload?.sewerage && !payload?.water) {
      if (sewerageMutation) {
        setIsEnableLoader(true);
        await sewerageMutation(sewerageConnection, {
          onError: (error) => {
            setIsEnableLoader(false);
            console.error("[WS] sewerageMutation error", error);
            setShowToast({
              key: "error",
              message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
            });
          },
          onSuccess: async (data) => {
            let response = await updatePayloadOfWS(data?.SewerageConnections?.[0], "SEWERAGE");
            let sewerageConnectionUpdate = { SewerageConnection: response };

            await new Promise((resolve) => setTimeout(resolve, 5000));
            await sewerageUpdateMutation(sewerageConnectionUpdate, {
              onError: (error) => {
                setIsEnableLoader(false);
                console.error("[WS] sewerageUpdateMutation error", error);
                setShowToast({
                  key: "error",
                  message: error?.response?.data?.Errors?.[0]?.message || error?.message || "ERR_UNKNOWN",
                });
              },
              onSuccess: (data) => {
                // setAppDetails((prev) => ({ ...prev, sewerageConnection: data?.SewerageConnections?.[0] }));
                clearSessionFormData();
                sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
                navigate(`${basePath}/ws-response?applicationNumber1=${data?.SewerageConnections?.[0]?.applicationNo}`);
              },
            });
          },
        });
      }
    }
    */
  };

  const closeToast = () => {
    setShowToast(null);
  };

  if (isEnableLoader || isLoading) {
    return <Loader />;
  }

  const handleEdit = () => {
    setShowCheckPage(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (showCheckPage) {
    return (
      <React.Fragment>
        <div className="employee-form-section-wrapper">
          <VerticalTimeline
            config={timelineConfig}
            currentActiveIndex={timelineConfig.length - 1}
            showFinalStep={false}
            onSelect={(route, idx) => {
              if (idx < timelineConfig.length - 1) {
                handleEdit();
              }
            }}
          />
          <CheckPage
            data={formDataRef.current || sessionFormData}
            onSubmit={(finalData) => processSubmission(finalData || formDataRef.current || sessionFormData)}
            onEdit={handleEdit}
          />
        </div>
      </React.Fragment>
    );
  }

  return (
    <React.Fragment>
      <div className="employee-form-section-wrapper">
        <VerticalTimeline config={timelineConfig} currentActiveIndex={0} showFinalStep={false} />
        <FormComposer
          config={config.body}
          userType={"employee"}
          onFormValueChange={onFormValueChange}
          isDisabled={!canSubmit}
          label={
            creatingWaterApplicationLoading ||
            creatingSewerageApplicationLoading ||
            updatingWaterApplicationLoading ||
            updatingSewerageApplicationLoading
              ? t("CS_COMMON_SUBMITTING")
              : t("CS_COMMON_NEXT")
          }
          onSubmit={onFormSubmit}
          defaultValues={defaultValues}
          noCard={true}
          noBreakLine={true}
          cardFormWrapperClassName="new-application-card"
        />
        {showToast && (
          <Toast
            isDleteBtn={true}
            duration={3000}
            error={showToast?.key === "error" ? true : false}
            warning={showToast?.warning}
            label={t(showToast?.message)}
            onClose={closeToast}
            isWarning={showToast?.isWarning}
          />
        )}
      </div>
    </React.Fragment>
  );
};

export default OLDApplication;
