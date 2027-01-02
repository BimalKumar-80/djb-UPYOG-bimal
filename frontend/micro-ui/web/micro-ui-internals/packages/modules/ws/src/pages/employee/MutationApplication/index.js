import React, { useState, useEffect, Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Header, Loader, Toast } from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, Routes, Route, Navigate } from "react-router-dom";
import cloneDeep from "lodash/cloneDeep";
import * as func from "../../../utils";
import { convertApplicationData, convertModifyApplicationDetails } from "../../../utils";

import Step1_SearchConnection from "./components/Step1_SearchConnection";
import Step1_ExistingConnection from "./components/Step1_ExistingConnection";
import Step2_NewConsumerDetails from "./components/Step2_NewConsumerDetails";
import Step3_UploadDocuments from "./components/Step3_UploadDocuments";
import Step4_Preview from "./components/Step4_Preview";
import VerificationModeSelection from "./components/VerificationModeSelection";
import Step5_Submission from "./components/Step5_Submission";
import { VerticalTimeline } from "@djb25/digit-ui-react-components";

const MutationApplication = () => {
  const { t } = useTranslation();
  const { path: moduleBasePath } = Digit.Hooks.useModuleBasePath();
  const path = `${moduleBasePath}/mutation-application`;
  const location = useLocation();
  let { state } = location;
  state = state ? (typeof state === "string" ? JSON.parse(state) : state) : {};
  const navigate = useNavigate();
  let filters = func.getQueryStringParams(location.search);

  const currentStep = location.pathname.includes("/search-connection")
    ? 1
    : location.pathname.includes("/existing-connection")
      ? 2
      : location.pathname.includes("/consumer-details")
        ? 3
        : location.pathname.includes("/document")
          ? 4
          : location.pathname.includes("/preview")
            ? 5
            : location.pathname.includes("/verification")
              ? 6
              : location.pathname.includes("/submission")
                ? 7
                : 1;
  const [formData, setFormData, clearFormData] = Digit.Hooks.useSessionStorage("MUTATION_APP_FORM_DATA", {});
  const [showToast, setShowToast] = useState(null);
  const [generatedAppNo, setGeneratedAppNo] = Digit.Hooks.useSessionStorage("MUTATION_APP_GENERATED_NO", null);
  const [submittedConnectionNo, setSubmittedConnectionNo] = Digit.Hooks.useSessionStorage("MUTATION_APP_SUBMITTED_CONN_NO", "");
  const [submissionIsOtpVerified, setSubmissionIsOtpVerified] = Digit.Hooks.useSessionStorage("MUTATION_APP_IS_OTP_VERIFIED", false);
  const [submissionIsResubmitted, setSubmissionIsResubmitted] = Digit.Hooks.useSessionStorage("MUTATION_APP_IS_RESUBMITTED", false);
  const [createdMutationApp, setCreatedMutationApp, clearCreatedMutationApp] = Digit.Hooks.useSessionStorage("MUTATION_CREATED_APP", null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedSteps, setCompletedSteps, clearCompletedSteps] = Digit.Hooks.useSessionStorage("MUTATION_APP_COMPLETED_STEPS", []);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const [authKNumber, setAuthKNumber, clearAuthKNumber] = Digit.Hooks.useSessionStorage("MUTATION_APP_K_NUMBER", "");
  const [authMobileNumber, setAuthMobileNumber, clearAuthMobileNumber] = Digit.Hooks.useSessionStorage("MUTATION_APP_MOBILE", "");
  const [authServiceType, setAuthServiceType, clearAuthServiceType] = Digit.Hooks.useSessionStorage("MUTATION_APP_SERVICE", "");
  const [authActiveConnection, setAuthActiveConnection, clearAuthActiveConnection] = Digit.Hooks.useSessionStorage("MUTATION_APP_ACTIVE_CONN", null);

  const [persistedEditParams, setPersistedEditParams] = Digit.Hooks.useSessionStorage("MUTATION_EDIT_PARAMS", {});
  const user = Digit.UserService.getUser();

  const urlParams = new URLSearchParams(location.search);
  const urlAppNo = filters?.applicationNumber || urlParams.get("applicationNumber") || state?.id;
  const urlTenantId = filters?.tenantId || urlParams.get("tenantId") || state?.tenantId;
  const urlService = filters?.service || urlParams.get("service") || state?.service;

  const details = cloneDeep(state?.data);
  const mobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber;
  const hasStateData = !!details?.applicationData?.id;

  const normalizedPath = (location.pathname || "").replace(/\/+$/, "");
  const normalizedBasePath = (path || "").replace(/\/+$/, "");
  const isFreshBasePath = normalizedPath === normalizedBasePath && !urlAppNo && !hasStateData;
  const isFreshSearchPath = normalizedPath.endsWith("/search-connection") && !urlAppNo && !hasStateData;
  const isFreshNewMutationEntry = isFreshBasePath || isFreshSearchPath;

  useEffect(() => {
    // Persist edit params only when navigating inside an actual edit flow (URL/state present, not verification step).
    if (!isFreshNewMutationEntry && !normalizedPath.endsWith("/verification") && (urlAppNo || urlTenantId || urlService)) {
      setPersistedEditParams({
        applicationNumber: urlAppNo || persistedEditParams?.applicationNumber,
        tenantId: urlTenantId || persistedEditParams?.tenantId,
        service: urlService || persistedEditParams?.service,
      });
    }
  }, [isFreshNewMutationEntry, normalizedPath, urlAppNo, urlTenantId, urlService]);

  const applicationNumber = isFreshNewMutationEntry ? urlAppNo : urlAppNo || persistedEditParams?.applicationNumber;
  const serviceType = isFreshNewMutationEntry ? urlService : urlService || persistedEditParams?.service;
  let tenantId =
    urlTenantId ||
    (!isFreshNewMutationEntry ? persistedEditParams?.tenantId : null) ||
    Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code ||
    user?.info?.permanentCity ||
    Digit.ULBService.getCurrentTenantId();
  // Determine if we are editing an existing application
  const editApplicationNumber = details?.applicationNo || applicationNumber;
  const { isLoading: isWorkflowLoading, data: workflowData } = useQuery({
    queryKey: ["WORKFLOW_SEARCH", editApplicationNumber, tenantId],
    queryFn: async () => {
      const res = await Digit.WorkflowService.getByBusinessId(tenantId, editApplicationNumber);
      return res?.ProcessInstances?.[0];
    },
    enabled: !!editApplicationNumber,
  });
  const isEmployee = window.location.href.includes("/employee/");

  // Exclude newly created (INITIATED) mutation apps from edit flow so navigating to /verification?applicationNumber=... doesn't bounce back to /preview
  const isNewlyCreatedApp =
    Boolean(createdMutationApp?.applicationNo) &&
    Boolean(editApplicationNumber) &&
    createdMutationApp.applicationNo === editApplicationNumber &&
    (!createdMutationApp.applicationStatus || createdMutationApp.applicationStatus === "INITIATED");

  // FIX: Airtight check ensuring we are truly in an Edit Flow and not a Create Flow
  const isExistingApplication =
    !!editApplicationNumber &&
    !isNewlyCreatedApp &&
    (!!urlAppNo || workflowData?.businessService === "mutationWSConnection" || workflowData?.action === "SEND_BACK_TO_CITIZEN");

  // Saved but not verified yet: only the verification step is left, there is nothing to resubmit
  const isVerificationPending = isExistingApplication && workflowData?.state?.applicationStatus === "INITIATED";
  const isEditFlow = isExistingApplication && !isVerificationPending;

  // For searching details: use application number if editing, otherwise use authenticated K Number
  const querySearchParam = isEditFlow ? editApplicationNumber : authKNumber;

  const fallbackServiceType = serviceType || authServiceType;
  const businessService = fallbackServiceType?.toUpperCase() === "SEWERAGE" ? "SW" : "WS";

  const { isLoading: isDetailsLoading, data: fetchedApplicationDetails } = useQuery({
    queryKey: ["WS_MUTATION_DIRECT_SEARCH", querySearchParam, tenantId, mobileNumber, businessService, isEditFlow],
    queryFn: async () => {
      if (!querySearchParam) return null;
      const params = isEditFlow
        ? {
            applicationNumber: querySearchParam,
          }
        : {
            connectionNumber: querySearchParam,
            searchType: "CONNECTION",
          };
      // Remove undefined/null values
      Object.keys(params).forEach((k) => params[k] == null && delete params[k]);
      const rawData = await Digit.WSService.search({ tenantId, filters: params, businessService });
      // Wrap in the same shape that useWSDetailsPage / applicationDetails produces
      let wsData;
      if (businessService === "WS") {
        wsData = rawData?.WaterConnection?.find((c) => c.applicationStatus === "CONNECTION_ACTIVATED") || rawData?.WaterConnection?.[0];
      } else {
        wsData = rawData?.SewerageConnections?.find((c) => c.applicationStatus === "CONNECTION_ACTIVATED") || rawData?.SewerageConnections?.[0];
      }
      if (!wsData) return null;
      return {
        applicationData: wsData,
        WaterConnection: [wsData],
        SewerageConnections: [wsData],
        propertyDetails: null,
        processInstancesDetails: [],
      };
    },
    // Skip the fetch when employee already provided full data via router state.
    enabled: !!querySearchParam && !hasStateData,
  });

  // Prefer router state data (employee) over fetched data (citizen)
  const applicationDetails = hasStateData ? details : fetchedApplicationDetails;
  const resolvedServiceType = serviceType || authServiceType || applicationDetails?.applicationData?.serviceType || "WATER";

  const [propertyId, setPropertyId] = useState(
    new URLSearchParams(useLocation().search).get("propertyId") || applicationDetails?.applicationData?.propertyId,
  );

  const { data: propertyDetails, isLoading: isPropertyLoading } = Digit.Hooks.pt.usePropertySearch(
    { filters: { propertyIds: propertyId }, tenantId: tenantId },
    { filters: { propertyIds: propertyId }, tenantId: tenantId, enabled: !!propertyId },
  );

  const [sessionFormData, setSessionFormData, clearSessionFormData] = Digit.Hooks.useSessionStorage("PT_CREATE_EMP_WS_NEW_FORM", {});

  useEffect(() => {
    // Wipe all stale mutation session state when starting a fresh New Mutation (base path or search step without edit params/state).
    if (isFreshNewMutationEntry) {
      if (typeof clearFormData === "function") clearFormData();
      if (typeof clearSessionFormData === "function") clearSessionFormData();
      if (typeof clearCompletedSteps === "function") clearCompletedSteps();
      if (typeof clearAuthKNumber === "function") clearAuthKNumber();
      if (typeof clearAuthMobileNumber === "function") clearAuthMobileNumber();
      if (typeof clearAuthServiceType === "function") clearAuthServiceType();
      if (typeof clearAuthActiveConnection === "function") clearAuthActiveConnection();
      if (typeof clearCreatedMutationApp === "function") clearCreatedMutationApp();
      if (typeof setSubmissionIsResubmitted === "function") setSubmissionIsResubmitted(false);
      if (typeof setPersistedEditParams === "function") setPersistedEditParams({});
    }
  }, [isFreshNewMutationEntry, location.pathname, path]);

  useEffect(() => {
    const fetchAppData = async () => {
      const dataToConvert = applicationDetails || details;
      if (dataToConvert?.applicationData?.id) {
        const convertAppData = await convertApplicationData(
          dataToConvert,
          resolvedServiceType?.toUpperCase() || dataToConvert?.applicationData?.serviceType,
          true,
          undefined,
          t,
        );
        setSessionFormData((prev) => ({ ...prev, ...convertAppData }));
        sessionStorage.setItem("IsDetailsExists", JSON.stringify(true));
      }
    };

    if (applicationDetails?.applicationData?.id && !sessionFormData?.applicationData) {
      fetchAppData();
    }
  }, [applicationDetails?.applicationData?.id]);

  useEffect(() => {
    const isCitizen = window.location.href.includes("/citizen/");
    const isEmployee = window.location.href.includes("/employee/");
    if ((isCitizen || isEmployee) && isEditFlow && applicationDetails?.applicationData) {
      const data = applicationDetails.applicationData;
      const holders = data?.connectionHolders || [];
      const primaryHolder = holders.find((h) => h.isPrimaryOwner) || holders[0] || {};
      const additionalDetails = data?.additionalDetails || {};
      const documents = data?.documents || [];

      setFormData((prev) => {
        if (Object.keys(prev).length > 0) return prev;

        const activeDocuments = documents.filter((d) => d.status !== "INACTIVE");

        const identityDoc = activeDocuments.find((d) =>
          ["AADHAAR", "VOTERID", "VOTER_ID", "PAN", "DRIVING_LICENSE", "PASSPORT"].includes(d.documentType?.toUpperCase()),
        );
        const mutationDoc = activeDocuments.find((d) =>
          [
            "Purchase of Property Proof",
            "Inheritance Proof",
            "Will Proof",
            "Devolution/Other Proof",
            "Supporting Document",
            "REGISTERED_SALE_DEED",
            "SALE_DEED",
            "GIFT_DEED",
            "WILL",
          ].includes(d.documentType),
        );

        const deathCertDoc = activeDocuments.find((d) =>
          ["Death Certificate", "DEATH_CERTIFICATE"].includes(d.documentType),
        );
        const survivalDoc = activeDocuments.find((d) =>
          ["Survival Member Certificate", "SURVIVAL_MEMBER_CERTIFICATE"].includes(d.documentType),
        );

        const reasonOptions = [
          { code: "SALE_PURCHASE", i18nKey: "Purchase of Property" },
          { code: "DEVOLUTION_INHERITANCE", i18nKey: "Inheritance" },
          { code: "WILL", i18nKey: "Will" },
          { code: "OTHER", i18nKey: "Devolution/Other" },
        ];
        const relationshipOptions = [
          { code: "BLOOD_RELATION", i18nKey: "Blood Relation (Son / Daughter)" },
          { code: "LEGAL_HEIR", i18nKey: "Legal Heir" },
          { code: "OTHER", i18nKey: "Others" },
        ];

        const reasonCode = additionalDetails.reasonForNameChange;
        const reasonObj = reasonOptions.find((o) => o.code === reasonCode) || (reasonCode ? { code: reasonCode, i18nKey: reasonCode } : null);

        const relationCode = additionalDetails.relationshipWithExistingConsumer;
        const relationObj =
          relationshipOptions.find((o) => o.code === relationCode) || (relationCode ? { code: relationCode, i18nKey: relationCode } : null);

        return {
          firstName: primaryHolder.name || "",
          middleName: primaryHolder.middleName || "",
          lastName: primaryHolder.lastName || "",
          proposedNewConsumerName: [primaryHolder.name, primaryHolder.middleName, primaryHolder.lastName].filter(Boolean).join(" "),
          gender: primaryHolder.gender ? { code: primaryHolder.gender, i18nKey: primaryHolder.gender } : null,
          newOwnerMobileNumber: primaryHolder.mobileNumber || "",
          newOwnerEmailAddress: primaryHolder.emailId || "",
          reasonForNameChange: reasonObj,
          relationshipWithExistingConsumer: relationObj,

          saleDeedDocumentId: additionalDetails.saleDeedDocumentId || mutationDoc?.fileStoreId || "",
          deathCertificateDocumentId: additionalDetails.deathCertificateDocumentId || deathCertDoc?.fileStoreId || "",
          survivalMemberDocumentId: additionalDetails.survivalMemberDocumentId || survivalDoc?.fileStoreId || "",
          identityProofDocumentId: additionalDetails.identityProofDocumentId || identityDoc?.fileStoreId || "",
          identityProofType: additionalDetails.identityProofDocumentName
            ? { code: additionalDetails.identityProofDocumentName, i18nKey: additionalDetails.identityProofDocumentName }
            : identityDoc?.documentType
              ? { code: identityDoc.documentType, i18nKey: identityDoc.documentType }
              : null,
          documentNumber: additionalDetails.identityProofDocumentNumber || additionalDetails.identityProofNumber || identityDoc?.documentUid || "",
        };
      });
    }
  }, [applicationDetails, isEditFlow]);

  useEffect(() => {
    if (propertyDetails?.Properties?.[0]) {
      setSessionFormData((prev) => ({ ...prev, cpt: { details: propertyDetails?.Properties?.[0] } }));
    }
  }, [propertyDetails]);

  const { mutate: waterMutation } = Digit.Hooks.ws.useWaterCreateAPI("WATER");
  const { mutate: sewerageMutation } = Digit.Hooks.ws.useWaterCreateAPI("SEWERAGE");
  const { mutate: waterUpdateMutation } = Digit.Hooks.ws.useWSApplicationActions("WATER");
  const { mutate: sewerageUpdateMutation } = Digit.Hooks.ws.useWSApplicationActions("SEWERAGE");

  // Handled inline in Route component

  // Handled inline in Route component

  const submitApplication = async (params = {}) => {
    setIsSubmitting(true);
    try {
      let finalData = { ...sessionFormData };

      if (!finalData?.cpt?.details) {
        finalData.cpt = { details: propertyDetails?.Properties?.[0] };
      }

      finalData.MutationApplicantDetails = {
        firstName: formData.firstName,
        middleName: formData.middleName,
        lastName: formData.lastName,
        proposedNewConsumerName: formData.proposedNewConsumerName,
        newOwnerMobileNumber: formData.newOwnerMobileNumber,
        newOwnerEmailAddress: formData.newOwnerEmailAddress,
        reasonForNameChange: formData.reasonForNameChange,
        relationshipWithExistingConsumer: formData.relationshipWithExistingConsumer,
        saleDeedDocumentId: formData.saleDeedDocumentId,
        deathCertificateDocumentId: formData.deathCertificateDocumentId,
        survivalMemberDocumentId: formData.survivalMemberDocumentId,
        identityProofType: formData.identityProofType,
        identityProofDocumentId: formData.identityProofDocumentId,
        documentNumber: formData.documentNumber,
      };

      if (finalData?.MutationApplicantDetails) {
        const mutDetails = finalData.MutationApplicantDetails;
        const existingHolder = finalData?.ConnectionHolderDetails?.[0] || {};
        finalData.ConnectionHolderDetails = [
          {
            ...existingHolder,
            name: mutDetails.firstName || mutDetails.proposedNewConsumerName || existingHolder.name || "",
            middleName: mutDetails.middleName !== undefined ? mutDetails.middleName : "",
            lastName: mutDetails.lastName !== undefined ? mutDetails.lastName : "",
            mobileNumber: mutDetails.newOwnerMobileNumber || existingHolder.mobileNumber,
            emailId: mutDetails.newOwnerEmailAddress || existingHolder.emailId,
            sameAsOwnerDetails: false,
          },
        ];
      }

      const sessionDetails = sessionStorage.getItem("WS_EDIT_APPLICATION_DETAILS")
        ? JSON.parse(sessionStorage.getItem("WS_EDIT_APPLICATION_DETAILS"))
        : {};

      const existingDocs =
        applicationDetails?.applicationData?.documents ||
        applicationDetails?.WaterConnection?.[0]?.documents ||
        applicationDetails?.SewerageConnections?.[0]?.documents ||
        applicationDetails?.documents ||
        details?.applicationData?.documents ||
        details?.documents ||
        [];

      let convertAppData = await convertModifyApplicationDetails(finalData, sessionDetails, "INITIATE");

      // Ensure dateEffectiveFrom is present for mutation creation validation
      if (!convertAppData.dateEffectiveFrom) {
        convertAppData.dateEffectiveFrom = Date.now() + 86400000; // Tomorrow, to avoid "cannot be past" validation errors
      }

      if (finalData?.MutationApplicantDetails) {
        const mutDetails = finalData.MutationApplicantDetails;
        if (!convertAppData.additionalDetails) convertAppData.additionalDetails = {};
        if (mutDetails.reasonForNameChange)
          convertAppData.additionalDetails.reasonForNameChange = mutDetails.reasonForNameChange?.code || mutDetails.reasonForNameChange;
        if (mutDetails.relationshipWithExistingConsumer) {
          const relationCode = mutDetails.relationshipWithExistingConsumer?.code || mutDetails.relationshipWithExistingConsumer;
          convertAppData.additionalDetails.relationshipWithExistingConsumer = relationCode;
          convertAppData.additionalDetails.isBloodRelation = relationCode !== "OTHER";
        }
        const existingOwnerHolder =
          applicationDetails?.applicationData?.connectionHolders?.find((h) => h?.isPrimaryOwner) ||
          applicationDetails?.applicationData?.connectionHolders?.[0] ||
          {};
        const existingContact = existingOwnerHolder?.mobileNumber || applicationDetails?.applicationData?.mobileNumber || authMobileNumber || "";
        if (existingContact) {
          convertAppData.additionalDetails.ownerContactNumber = existingContact;
        }
        const fullExistingOwnerName = [existingOwnerHolder?.name, existingOwnerHolder?.middleName, existingOwnerHolder?.lastName]
          .filter(Boolean)
          .join(" ");
        if (fullExistingOwnerName) {
          convertAppData.additionalDetails.ownerName = fullExistingOwnerName;
          convertAppData.additionalDetails.existingUser = fullExistingOwnerName;
        }
        if (mutDetails.newOwnerEmailAddress) {
          convertAppData.additionalDetails.newOwnerEmailAddress = mutDetails.newOwnerEmailAddress;
        }
        if (mutDetails.newOwnerMobileNumber) {
          convertAppData.additionalDetails.newOwnerMobileNumber = mutDetails.newOwnerMobileNumber;
        }

        if (mutDetails.saleDeedDocumentId) {
          convertAppData.additionalDetails.saleDeedDocumentId = mutDetails.saleDeedDocumentId;
          if (!convertAppData.documents) convertAppData.documents = [];
          const reasonCode = mutDetails.reasonForNameChange?.code || mutDetails.reasonForNameChange;
          const reasonDocTypeMap = {
            SALE_PURCHASE: "Purchase of Property Proof",
            DEVOLUTION_INHERITANCE: "Inheritance Proof",
            WILL: "Will Proof",
            OTHER: "Devolution/Other Proof",
          };
          const mutationDocType = reasonDocTypeMap[reasonCode] || "Supporting Document";
          convertAppData.documents.push({
            documentType: mutationDocType,
            fileStoreId: mutDetails.saleDeedDocumentId,
            documentUid: mutDetails.saleDeedDocumentId,
            status: "ACTIVE",
          });
        }

        if (mutDetails.deathCertificateDocumentId) {
          convertAppData.additionalDetails.deathCertificateDocumentId = mutDetails.deathCertificateDocumentId;
          if (!convertAppData.documents) convertAppData.documents = [];
          convertAppData.documents.push({
            documentType: "Death Certificate",
            fileStoreId: mutDetails.deathCertificateDocumentId,
            documentUid: mutDetails.deathCertificateDocumentId,
            status: "ACTIVE",
          });
        }

        if (mutDetails.survivalMemberDocumentId) {
          convertAppData.additionalDetails.survivalMemberDocumentId = mutDetails.survivalMemberDocumentId;
          if (!convertAppData.documents) convertAppData.documents = [];
          convertAppData.documents.push({
            documentType: "Survival Member Certificate",
            fileStoreId: mutDetails.survivalMemberDocumentId,
            documentUid: mutDetails.survivalMemberDocumentId,
            status: "ACTIVE",
          });
        }

        if (mutDetails.identityProofDocumentId) {
          if (!convertAppData.documents) convertAppData.documents = [];
          convertAppData.documents.push({
            documentType: mutDetails.identityProofType?.code || "IDENTITY_PROOF",
            fileStoreId: mutDetails.identityProofDocumentId,
            documentUid: mutDetails.documentNumber || mutDetails.identityProofDocumentId,
            documentNumber: mutDetails.documentNumber,
            status: "ACTIVE",
          });
          if (!convertAppData.additionalDetails) convertAppData.additionalDetails = {};
          convertAppData.additionalDetails.identityProofDocumentNumber = mutDetails.documentNumber || "";
          convertAppData.additionalDetails.identityProofDocumentName = mutDetails.identityProofType?.code || "IDENTITY_PROOF";
          convertAppData.additionalDetails.identityProofDocumentId = mutDetails.identityProofDocumentId || "";
        }
      }

      if (params?.isOtpVerified) {
        if (!convertAppData.additionalDetails) convertAppData.additionalDetails = {};
        convertAppData.additionalDetails.isOtpVerified = true;
      } else if (!isEditFlow) {
        if (convertAppData?.additionalDetails && "isOtpVerified" in convertAppData.additionalDetails) {
          delete convertAppData.additionalDetails.isOtpVerified;
        }
      }

      // Replaced by custom document mapping logic below

      convertAppData.applicationType = resolvedServiceType === "WATER" ? "MUTATION_WATER_CONNECTION" : "MUTATION_SEWERAGE_CONNECTION";
      delete convertAppData.dueVerification;

      if (isEditFlow) {
        let updatePayload = {
          ...convertAppData,
          id: applicationDetails?.applicationData?.id,
          applicationNo: editApplicationNumber,
          dateEffectiveFrom: convertAppData?.dateEffectiveFrom || applicationDetails?.applicationData?.dateEffectiveFrom || Date.now(),
          action: "RESUBMIT_APPLICATION",

          processInstance: {
            ...applicationDetails?.applicationData?.processInstance,
            ...convertAppData?.processInstance,
            action: "RESUBMIT_APPLICATION",
          },
        };

        if (updatePayload?.documents?.length > 0 && existingDocs.length > 0) {
          const activePayloadDocs = updatePayload.documents;
          const activeExistingDocs = existingDocs.filter((d) => d.status !== "INACTIVE");
          let finalDocs = [];

          activePayloadDocs.forEach((newDoc) => {
            const oldDoc = activeExistingDocs.find((d) => d.documentType === newDoc.documentType);
            if (oldDoc) {
              if (oldDoc.fileStoreId === newDoc.fileStoreId) {
                finalDocs.push({ ...newDoc, id: oldDoc.id });
              } else {
                finalDocs.push(newDoc);
                finalDocs.push({ ...oldDoc, status: "INACTIVE" });
              }
            } else {
              finalDocs.push(newDoc);
            }
          });

          activeExistingDocs.forEach((oldDoc) => {
            if (!activePayloadDocs.find((d) => d.documentType === oldDoc.documentType)) {
              finalDocs.push({ ...oldDoc, status: "INACTIVE" });
            }
          });

          updatePayload.documents = finalDocs;
        }

        if (Digit?.Customizations?.WS?.customiseUpdatePayloadOfWS) {
          updatePayload = Digit.Customizations.WS.customiseUpdatePayloadOfWS(
            applicationDetails?.applicationData || updatePayload,
            updatePayload,
            resolvedServiceType
          );
        }

        const preservedOtpVerified = !!updatePayload?.additionalDetails?.isOtpVerified;
        const resolvedConnNo =
          authKNumber ||
          applicationDetails?.applicationData?.connectionNo ||
          formData?.connectionNo ||
          formData?.kNumber ||
          "";

        const reqDetailsUpdate =
          resolvedServiceType === "WATER"
            ? { WaterConnection: updatePayload, reconnectRequest: false, disconnectRequest: false }
            : { SewerageConnection: updatePayload, reconnectRequest: false, disconnectRequest: false };

        const updateMutation = resolvedServiceType === "WATER" ? waterUpdateMutation : sewerageUpdateMutation;

        await updateMutation(reqDetailsUpdate, {
          onError: (error) => {
            setIsSubmitting(false);
            setShowToast({
              key: "error",
              message: error?.response?.data?.Errors?.[0]?.message || t("WS_MUTATION_RESUBMIT_FAILED", "We could not resubmit the application. Please try again."),
            });
          },
          onSuccess: (updateData) => {
            setIsSubmitting(false);
            if (updateData instanceof Error || updateData?.isAxiosError || updateData?.response?.data?.Errors) {
              const apiErrors = updateData?.response?.data?.Errors;
              const errorMessage = apiErrors?.[0]?.message || updateData?.message || t("WS_MUTATION_RESUBMIT_FAILED", "We could not resubmit the application. Please try again.");
              setShowToast({ key: "error", message: errorMessage });
              return;
            }

            if (updateData?.Errors && updateData.Errors.length > 0) {
              setShowToast({ key: "error", message: updateData.Errors[0].message || t("WS_MUTATION_RESUBMIT_FAILED", "We could not resubmit the application. Please try again.") });
              return;
            }

            const newAppNo =
              resolvedServiceType === "WATER"
                ? updateData?.WaterConnection?.[0]?.applicationNo || editApplicationNumber
                : updateData?.SewerageConnections?.[0]?.applicationNo || editApplicationNumber;

            setSubmittedConnectionNo(resolvedConnNo);
            clearSessionFormData();
            clearFormData();
            clearCompletedSteps();
            clearAuthKNumber();
            clearAuthMobileNumber();
            clearAuthServiceType();
            clearAuthActiveConnection();
            clearCreatedMutationApp();
            setSubmissionIsOtpVerified(preservedOtpVerified);
            setSubmissionIsResubmitted(true);
            setGeneratedAppNo(newAppNo);
            navigate(`${path}/submission`);
          },
        });
        return;
      }

      const reqDetails =
        resolvedServiceType === "WATER"
          ? { WaterConnection: convertAppData, reconnectRequest: false, disconnectRequest: false }
          : { SewerageConnection: convertAppData, reconnectRequest: false, disconnectRequest: false };

      const mutation = resolvedServiceType === "WATER" ? waterMutation : sewerageMutation;

      await mutation(reqDetails, {
        onError: (error) => {
          setIsSubmitting(false);
          setShowToast({ key: "error", message: error?.response?.data?.Errors?.[0]?.message || t("WS_MUTATION_SUBMIT_FAILED", "We could not submit the application. Please try again.") });
        },
        onSuccess: async (data) => {
          // Check if the Request utility returned an Axios error object
          if (data instanceof Error || data?.isAxiosError || data?.response?.data?.Errors) {
            setIsSubmitting(false);
            const apiErrors = data?.response?.data?.Errors;
            const errorMessage = apiErrors?.[0]?.message || data?.message || t("WS_MUTATION_SUBMIT_FAILED", "We could not submit the application. Please try again.");
            setShowToast({ key: "error", message: errorMessage });
            return;
          }

          // Check if the API returned 200 OK but with an Errors array
          if (data?.Errors && data.Errors.length > 0) {
            setIsSubmitting(false);
            setShowToast({ key: "error", message: data.Errors[0].message || t("WS_MUTATION_SUBMIT_FAILED", "We could not submit the application. Please try again.") });
          } else {
            // Create succeeded; save created connection and navigate to independent Verification Mode Selection screen
            setIsSubmitting(false);
            const createdConnection = resolvedServiceType === "WATER" ? data?.WaterConnection?.[0] : data?.SewerageConnections?.[0];
            setCreatedMutationApp(createdConnection);
            setCompletedSteps((prev) => [...new Set([...prev, 5])]);
            const createdAppNo = createdConnection?.applicationNo || "";
            navigate({
              pathname: `${path}/verification`,
              search: createdAppNo
                ? `?applicationNumber=${encodeURIComponent(createdAppNo)}&tenantId=${tenantId}&service=${resolvedServiceType}`
                : "",
            });
          }
        },
      });
    } catch (e) {
      console.error(e);
      setIsSubmitting(false);
      setShowToast({ key: "error", message: t("WS_MUTATION_SUBMIT_FAILED", "We could not submit the application. Please try again.") });
    }
  };

  const handleTimelineSelect = (route, index) => {
    const targetStep = index + 1;
    if (targetStep < currentStep) {
      if (targetStep === 1) navigate(`${path}/search-connection`);
      else if (targetStep === 2) navigate(`${path}/existing-connection`);
      else if (targetStep === 3) navigate(`${path}/consumer-details`);
      else if (targetStep === 4) navigate(`${path}/document`);
      else if (targetStep === 5) navigate(`${path}/preview`);
    } else if (targetStep > currentStep) {
      setShowToast({ key: "warning", message: t("WS_MUTATION_STEP_FIRST", { defaultValue: "Please complete step {CURRENT} before you go to step {TARGET}.", current: currentStep, target: targetStep }) });
    }
  };

  const timelineConfig = [
    { sectionId: "search", route: "search-connection", actions: t("WS_MUTATION_STEP_SEARCH", "Authentication") },
    { sectionId: "application", route: "application-selection", actions: t("WS_MUTATION_STEP_CONNECTION", "Existing Connection") },
    { sectionId: "applicant", route: "applicant-details", actions: t("WS_MUTATION_NEW_CONSUMER", "New Consumer Details") },
    { sectionId: "documents", route: "documents", actions: t("WS_MUTATION_STEP_DOCUMENTS", "Documents") },
    { sectionId: "Review", route: "review", actions: t("WS_MUTATION_STEP_PREVIEW", "Preview") },
    ...(isEditFlow ? [] : [{ sectionId: "verification", route: "verification", actions: t("WS_MUTATION_VERIFICATION", "Verification") }]),
  ].map((step, index) => ({
    ...step,
    timeLine: [{ actions: step.actions, currentStep: index + 1 }],
  }));

  const editOriginalDocs = (() => {
    if (!isEditFlow || !applicationDetails?.applicationData) return null;
    const data = applicationDetails.applicationData;
    const addl = data?.additionalDetails || {};
    const activeDocs = (data?.documents || []).filter((d) => d.status !== "INACTIVE");
    const identityDoc = activeDocs.find((d) =>
      ["AADHAAR", "VOTERID", "VOTER_ID", "PAN", "DRIVING_LICENSE", "PASSPORT"].includes(d.documentType?.toUpperCase()),
    );
    const mutationDoc = activeDocs.find((d) =>
      [
        "Purchase of Property Proof",
        "Inheritance Proof",
        "Will Proof",
        "Devolution/Other Proof",
        "Supporting Document",
        "REGISTERED_SALE_DEED",
        "SALE_DEED",
        "GIFT_DEED",
        "WILL",
      ].includes(d.documentType),
    );
    const deathCertDoc = activeDocs.find((d) => ["Death Certificate", "DEATH_CERTIFICATE"].includes(d.documentType));
    const survivalDoc = activeDocs.find((d) => ["Survival Member Certificate", "SURVIVAL_MEMBER_CERTIFICATE"].includes(d.documentType));
    return {
      identityProofDocumentId: addl.identityProofDocumentId || identityDoc?.fileStoreId || "",
      saleDeedDocumentId: addl.saleDeedDocumentId || mutationDoc?.fileStoreId || "",
      deathCertificateDocumentId: addl.deathCertificateDocumentId || deathCertDoc?.fileStoreId || "",
      survivalMemberDocumentId: addl.survivalMemberDocumentId || survivalDoc?.fileStoreId || "",
    };
  })();

  if (isDetailsLoading || (propertyId && isPropertyLoading) || isWorkflowLoading) {
    return <Loader />;
  }

  if (isVerificationPending && currentStep !== 6 && currentStep !== 7) {
    return (
      <Navigate
        to={`${path}/verification?applicationNumber=${encodeURIComponent(editApplicationNumber)}&tenantId=${tenantId}&service=${resolvedServiceType}`}
        replace
      />
    );
  }

  return (
    <React.Fragment>
      <div className="employee-form-section-wrapper">
        {currentStep !== 7 && !isMobile && (
          <VerticalTimeline config={timelineConfig} currentActiveIndex={currentStep - 1} showFinalStep={false} onSelect={handleTimelineSelect} />
        )}

        {currentStep !== 7 && isMobile && (
          <div className="mutation-step-progress">
            <div className="mutation-step-progress-text">
              <span>{`${t("WS_MUTATION_STEP", "Step")} ${currentStep} / ${timelineConfig.length}`}</span>
              <strong>{t(timelineConfig[currentStep - 1]?.actions)}</strong>
            </div>
            <progress value={currentStep} max={timelineConfig.length} aria-label={t("WS_MUTATION_STEP", "Step")} />
          </div>
        )}

        <div style={{ flex: "1", minWidth: 0 }}>
          <Routes>
            <Route
              path="search-connection"
              element={
                <>
                  {isEditFlow ? (
                    <Navigate to={`../consumer-details${location.search}`} state={location.state} replace />
                  ) : (
                    <Step1_SearchConnection
                      t={t}
                      defaultKNumber={isEditFlow ? applicationDetails?.applicationData?.connectionNo : ""}
                      isEditFlow={isEditFlow}
                      onNext={({ kNumber, mobileNumber, serviceType: detectedServiceType, activeConnection }) => {
                        setAuthKNumber(kNumber);
                        setAuthMobileNumber(mobileNumber);
                        if (detectedServiceType) setAuthServiceType(detectedServiceType);
                        if (activeConnection) setAuthActiveConnection(activeConnection);
                        setCompletedSteps((prev) => [...new Set([...prev, 1])]);
                        navigate(`${path}/existing-connection`);
                      }}
                    />
                  )}
                </>
              }
            />

            <Route
              path="existing-connection"
              element={
                <>
                  {isEditFlow ? (
                    <Navigate to={`../consumer-details${location.search}`} state={location.state} replace />
                  ) : (
                    <Fragment>
                      <Step1_ExistingConnection
                        t={t}
                        applicationDetails={authActiveConnection ? { applicationData: authActiveConnection } : applicationDetails}
                        propertyId={authActiveConnection?.propertyId || applicationDetails?.applicationData?.propertyId}
                        mobileNumber={authMobileNumber}
                        onVerify={() => {
                          setCompletedSteps((prev) => [...new Set([...prev, 2])]);
                          navigate(`${path}/consumer-details`);
                        }}
                      />
                    </Fragment>
                  )}
                </>
              }
            />

            <Route
              path="consumer-details"
              element={
                <>
                  <Step2_NewConsumerDetails
                    t={t}
                    defaultValues={formData}
                    isEditFlow={isEditFlow}
                    applicationDetails={authActiveConnection ? { applicationData: authActiveConnection } : applicationDetails}
                    existingConnectionHolders={(authActiveConnection || applicationDetails?.applicationData)?.connectionHolders || []}
                    onNext={(data) => {
                      setFormData((prev) => ({ ...prev, ...data }));
                      setCompletedSteps((prev) => [...new Set([...prev, 3])]);
                      navigate(`${path}/document`);
                    }}
                    onBack={() => navigate(`${path}/existing-connection`)}
                  />
                </>
              }
            />

            <Route
              path="document"
              element={
                <>
                  <Step3_UploadDocuments
                    t={t}
                    defaultValues={formData}
                    isEditFlow={isEditFlow}
                    applicationData={applicationDetails?.applicationData}
                    workflowData={workflowData}
                    originalDocs={editOriginalDocs}
                    onDocumentChange={(updates) => setFormData((prev) => ({ ...prev, ...updates }))}
                    onNext={(data) => {
                      setFormData((prev) => ({ ...prev, ...data }));
                      setCompletedSteps((prev) => [...new Set([...prev, 4])]);
                      navigate(`${path}/preview`);
                    }}
                    onBack={() => navigate(`${path}/consumer-details`)}
                  />
                </>
              }
            />

            <Route
              path="preview"
              element={
                <>
                  <Step4_Preview
                    t={t}
                    formData={formData}
                    applicationDetails={authActiveConnection ? { applicationData: authActiveConnection } : applicationDetails}
                    resolvedServiceType={resolvedServiceType}
                    onBack={() => navigate(`${path}/document`)}
                    onSubmit={submitApplication}
                    isLoading={isSubmitting}
                    isEditFlow={isEditFlow}
                    originalDocs={editOriginalDocs}
                    authMobileNumber={authMobileNumber}
                  />
                </>
              }
            />

            <Route
              path="verification"
              element={
                isEditFlow ? (
                  <Navigate to={`../preview${location.search}`} state={location.state} replace />
                ) : (
                  <>
                    {/* A saved application carries both mobile numbers itself; details left from another search must not be used */}
                    <VerificationModeSelection
                      t={t}
                      createdConnection={createdMutationApp}
                      applicationDetails={isVerificationPending ? undefined : authActiveConnection ? { applicationData: authActiveConnection } : applicationDetails}
                      formData={isVerificationPending ? undefined : formData}
                      resolvedServiceType={resolvedServiceType}
                      authMobileNumber={isVerificationPending ? "" : authMobileNumber}
                      isEditFlow={isEditFlow}
                      onBack={isVerificationPending ? undefined : () => navigate(`${path}/preview`)}
                      onComplete={({ applicationNo: completedAppNo, isOtpVerified }) => {
                        const resolvedConnNo =
                          authKNumber ||
                          createdMutationApp?.connectionNo ||
                          applicationDetails?.applicationData?.connectionNo ||
                          formData?.connectionNo ||
                          formData?.kNumber ||
                          "";
                        setSubmittedConnectionNo(resolvedConnNo);
                        clearSessionFormData();
                        clearFormData();
                        clearCompletedSteps();
                        clearAuthKNumber();
                        clearAuthMobileNumber();
                        clearAuthServiceType();
                        clearAuthActiveConnection();
                        clearCreatedMutationApp();
                        setSubmissionIsOtpVerified(!!isOtpVerified);
                        setSubmissionIsResubmitted(false);
                        setGeneratedAppNo(completedAppNo);
                        navigate(`${path}/submission`);
                      }}
                    />
                  </>
                )
              }
            />

            <Route
              path="submission"
              element={
                <>
                  <Step5_Submission
                    t={t}
                    applicationNumber={generatedAppNo}
                    connectionNumber={submittedConnectionNo || authKNumber || applicationDetails?.applicationData?.connectionNo || formData?.connectionNo || formData?.kNumber || ""}
                    serviceType={resolvedServiceType}
                    tenantId={tenantId}
                    formData={formData}
                    isOtpVerified={submissionIsOtpVerified}
                    isResubmitted={submissionIsResubmitted}
                  />
                </>
              }
            />

            <Route
              index
              element={
                <>
                  <Navigate
                    to={isEditFlow ? `consumer-details${location.search}` : `search-connection${location.search}`}
                    state={location.state}
                    replace
                  />
                </>
              }
            />
          </Routes>

          {showToast && (
            <Toast
              error={showToast?.key === "error"}
              warning={showToast?.key === "warning"}
              label={showToast?.message}
              onClose={() => setShowToast(null)}
              isDleteBtn={true}
            />
          )}
        </div>
      </div>
    </React.Fragment>
  );
};

export default MutationApplication;
