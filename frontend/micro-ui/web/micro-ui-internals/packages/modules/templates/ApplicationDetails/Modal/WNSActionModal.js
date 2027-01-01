import React, { useState, useEffect } from "react";
import { Loader, Modal, FormComposer, CardLabelError } from "@djb25/digit-ui-react-components";
import { configWSApproverApplication, configWSDisConnectApplication } from "../config";
// import * as predefinedConfig from "../config";
import cloneDeep from "lodash/cloneDeep";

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

const convertDateToEpochNew = (dateString, dayStartOrEnd = "dayend") => {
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

const ActionModal = ({
  t,
  action,
  tenantId,
  state,
  id,
  closeModal,
  submitAction,
  actionData,
  applicationData,
  businessService,
  moduleCode,
  approvalChecklist,
  showApprovalChecklist,
  cardClassName,
  cardFormWrapperClassName,
  cardFormClassName,
  formClassName,
}) => {
  const { data: approverData, isLoading: PTALoading } = Digit.Hooks.useEmployeeSearch(
    tenantId,
    {
      roles: action?.assigneeRoles?.map?.((e) => ({ code: e })),
      isActive: true,
    },
    { enabled: !action?.isTerminateState }
  );

  const [config, setConfig] = useState({});
  const [defaultValues, setDefaultValues] = useState({});
  const [approvers, setApprovers] = useState([]);
  const [selectedApprover, setSelectedApprover] = useState({});
  const [file, setFile] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [error, setError] = useState(null);
  const [selectedReason, setSelectedReason] = useState(null);
  const [otherReasonText, setOtherReasonText] = useState("");
  const [showModalDaSummary, setShowModalDaSummary] = useState(false);
  const [showModalChecklist, setShowModalChecklist] = useState(false);

  const isMutationApp =
    applicationData?.applicationType?.includes("MUTATION") ||
    applicationData?.businessService?.includes("MUTATION") ||
    businessService?.includes("MUTATION") ||
    applicationData?.applicationNo?.includes("MUT");

  const isReasonRequiredAction =
    action?.action?.includes("SEND_BACK") || action?.action?.includes("REJECT");

  const modalStatus =
    applicationData?.applicationStatus ||
    applicationData?.processInstance?.state?.state ||
    applicationData?.status ||
    "";
  const isNewConnectionApp =
    !isMutationApp &&
    (applicationData?.applicationType?.includes("NEW_") ||
      applicationData?.applicationType === "NEW_WATER_CONNECTION" ||
      applicationData?.applicationType === "NEW_SEWERAGE_CONNECTION" ||
      businessService?.toUpperCase() === "NEWWS1" ||
      applicationData?.businessService?.toUpperCase() === "NEWWS1" ||
      businessService?.toUpperCase() === "NEWSW1" ||
      applicationData?.businessService?.toUpperCase() === "NEWSW1");
  const isZROStatusModal =
    modalStatus === "PENDING_APPROVAL_FOR_MUTATION" ||
    modalStatus === "PENDING_FOR_ZRO_APPROVAL" ||
    modalStatus === "WF_PENDING_FOR_ZRO_APPROVAL" ||
    String(modalStatus).toUpperCase().includes("ZRO_APPROVAL");
  const isMutationZROModal =
    (applicationData?.applicationType === "MUTATION_WATER_CONNECTION" || isNewConnectionApp) &&
    (isZROStatusModal || (typeof window !== "undefined" && Boolean(window.zroVerificationPayload)));
  const modalRecommendationLabel = isNewConnectionApp
    ? t("I hereby agree with and approve the recommendation for new connection.")
    : t("I hereby agree with and approve the recommendation for mutation.");
  const isMutationDAModal =
    applicationData?.applicationType === "MUTATION_WATER_CONNECTION" &&
    (modalStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      modalStatus === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION");
  const isCommentMandatory = isMutationDAModal || isMutationZROModal || isMutationApp || isNewConnectionApp;

  const isMobile = window.Digit.Utils.browser.isMobile();
  const isEmployee = window.location.href.includes("/employee");

  useEffect(() => {
    setApprovers(approverData?.Employees?.map((employee) => ({ uuid: employee?.uuid, name: employee?.user?.name })));
  }, [approverData]);

  function selectFile(e) {
    setFile(e.target.files[0]);
  }

  useEffect(() => {
    (async () => {
      setError(null);
      if (file) {
        const allowedFileTypesRegex = /(.*?)(jpg|jpeg|png|image|pdf)$/i;
        if (file.size >= 5242880) {
          setError(t("CS_MAXIMUM_UPLOAD_SIZE_EXCEEDED"));
        } else if (file?.type && !allowedFileTypesRegex.test(file?.type)) {
          setError(t(`NOT_SUPPORTED_FILE_TYPE`));
        } else {
          try {
            const response = await Digit.UploadServices.Filestorage("WS", file, Digit.ULBService.getCurrentTenantId());
            if (response?.data?.files?.length > 0) {
              setUploadedFile(response?.data?.files[0]?.fileStoreId);
            } else {
              setError(t("CS_FILE_UPLOAD_ERROR"));
            }
          } catch (err) {
            console.error("Modal -> err ", err);
            setError(t("CS_FILE_UPLOAD_ERROR"));
          }
        }
      }
    })();
  }, [file]);

  function submit(data) {
    let commentValue = data?.comments || "";

    if (isCommentMandatory && !String(commentValue || "").trim()) {
      setError(t("PLEASE_ENTER_COMMENTS") || "Please enter comments before proceeding.");
      return;
    }

    if (isReasonRequiredAction) {
      if (isMutationZROModal) {
        const zroPayload = typeof window !== "undefined" ? window.zroVerificationPayload : null;
        const zroReason = zroPayload?.zroRecommendationReason || null;
        const zroRemark = String(zroPayload?.zroRecommendationRemark || "").trim();
        if (zroPayload?.zroRecommendationApproved === false && (!zroReason || !zroRemark)) {
          setError(t("PLEASE_SELECT_REASON_AND_REMARK") || "Please select a reason and enter a rejection remark.");
          return;
        }
        if (zroReason) {
          const reasonValue = zroReason?.name || (zroReason?.i18nKey ? t(zroReason?.i18nKey) : zroReason?.code);
          commentValue = commentValue ? `${reasonValue}\n${commentValue}` : reasonValue;
        }
      } else {
        if (!selectedReason && !commentValue?.trim()) {
          setError(t("PLEASE_PROVIDE_REASON_OR_COMMENT") || "Please provide a reason or comment");
          return;
        }
        if (selectedReason) {
          const reasonValue = selectedReason?.name || (selectedReason?.i18nKey ? t(selectedReason?.i18nKey) : selectedReason?.code);
          commentValue = commentValue ? `${reasonValue}\n${commentValue}` : reasonValue;
        }
      }
    }

    if (applicationData?.isBillAmend) {
      const comments = commentValue || (data?.comments ? data.comments : null);

      const additionalDetails = { ...applicationData?.billAmendmentDetails?.additionalDetails, comments };
      const amendment = {
        ...applicationData?.billAmendmentDetails,
        workflow: {
          businessId: applicationData?.billAmendmentDetails?.amendmentId,
          action: action?.action,
          tenantId: tenantId,
          businessService: applicationData?.applicationType?.includes("WATER") ? "WS.AMENDMENT" : "SW.AMENDMENT",
          moduleName: applicationData?.applicationType?.includes("WATER") ? "WS" : "SW",
          assignes: !selectedApprover?.uuid ? [] : [{ uuid: selectedApprover?.uuid }],
          comment: commentValue || data?.comments || "",
          documents: uploadedFile
            ? [
                {
                  documentType: action?.action + " DOC",
                  fileName: file?.name,
                  fileStoreId: uploadedFile,
                },
              ]
            : [],
        },
        additionalDetails,
        comment: commentValue || data?.comments || "",
        wfDocuments: uploadedFile
          ? [
              {
                documentType: action?.action + " DOC",
                fileName: file?.name,
                fileStoreId: uploadedFile,
              },
            ]
          : null,
        processInstance: {
          action: action?.action,
          assignes: !selectedApprover?.uuid ? [] : [{ uuid: selectedApprover?.uuid }],
          comment: commentValue || data?.comments || "",
          documents: uploadedFile
            ? [
                {
                  documentType: action?.action + " DOC",
                  fileName: file?.name,
                  fileStoreId: uploadedFile,
                },
              ]
            : [],
        },
      };
      //amendment?.additionalDetails?.comments = comments
      submitAction({ AmendmentUpdate: amendment });
      return;
    }
    let workflow = { action: action?.action, comments: commentValue, businessService, moduleName: moduleCode };
    applicationData = {
      ...applicationData,
      action: action?.action,
      oldApplication: isMutationApp ? (action?.action === "REJECT") : false,
      comment: commentValue,
      assignee: !selectedApprover?.uuid ? [] : [selectedApprover?.uuid],
      assignes: !selectedApprover?.uuid ? [] : [{ uuid: selectedApprover?.uuid }],
      wfDocuments: uploadedFile
        ? [
            {
              documentType: action?.action + " DOC",
              fileName: file?.name,
              fileStoreId: uploadedFile,
            },
          ]
        : null,
      processInstance: {
        ...applicationData?.processInstance,
        action: action?.action,
        assignes: !selectedApprover?.uuid ? [] : [{ uuid: selectedApprover?.uuid }],
        comment: commentValue,
        documents: uploadedFile
          ? [
              {
                documentType: action?.action + " DOC",
                fileName: file?.name,
                fileStoreId: uploadedFile,
              },
            ]
          : [],
      },
    };
    if (showApprovalChecklist || action?.action === "SEND_BACK_TO_CITIZEN_DIRECT" || action?.action === "SEND_BACK_TO_CITIZEN") {
      const isDirect = action?.action === "SEND_BACK_TO_CITIZEN_DIRECT";
      const isSendBack = action?.action === "SEND_BACK_TO_CITIZEN";
      const resolvedCompletelySatisfied = isDirect
        ? true
        : isSendBack
        ? false
        : approvalChecklist?.isFullySatisfied !== undefined
        ? approvalChecklist.isFullySatisfied
        : applicationData?.additionalDetails?.CompletelySatisfied;

      const satisfactionRemark =
        approvalChecklist?.notCompletelySatisfiedRemarks ||
        approvalChecklist?.completelySatisfiedRemarks ||
        "";

      const remarksPayload = {};
      Object.keys(approvalChecklist || {}).forEach((key) => {
        if (key.endsWith("Remarks")) {
          remarksPayload[key] = approvalChecklist[key];
        }
      });

      applicationData.additionalDetails = {
        ...applicationData?.additionalDetails,
        ...(showApprovalChecklist
          ? {
              waterPipelineFacility:
                approvalChecklist?.waterPipelineFacility !== undefined
                  ? approvalChecklist.waterPipelineFacility === true
                  : applicationData?.additionalDetails?.waterPipelineFacility,
              waterPipelineFacilityRemarks:
                approvalChecklist?.waterPipelineFacilityRemarks !== undefined
                  ? approvalChecklist.waterPipelineFacilityRemarks
                  : applicationData?.additionalDetails?.waterPipelineFacilityRemarks || "",
              sewerageFacility:
                approvalChecklist?.sewerageFacility !== undefined
                  ? approvalChecklist.sewerageFacility === true
                  : applicationData?.additionalDetails?.sewerageFacility,
              sewerageFacilityRemarks:
                approvalChecklist?.sewerageFacilityRemarks !== undefined
                  ? approvalChecklist.sewerageFacilityRemarks
                  : applicationData?.additionalDetails?.sewerageFacilityRemarks || "",
              infrastructureChargesApplicable:
                approvalChecklist?.infrastructureChargesApplicable !== undefined
                  ? approvalChecklist.infrastructureChargesApplicable === true
                  : applicationData?.additionalDetails?.infrastructureChargesApplicable,
              infrastructureChargesApplicableRemarks:
                approvalChecklist?.infrastructureChargesApplicableRemarks !== undefined
                  ? approvalChecklist.infrastructureChargesApplicableRemarks
                  : applicationData?.additionalDetails?.infrastructureChargesApplicableRemarks || "",
              rainWaterHarvesting:
                approvalChecklist?.rainWaterHarvesting !== undefined
                  ? approvalChecklist.rainWaterHarvesting === true
                  : applicationData?.additionalDetails?.rainWaterHarvesting !== undefined
                  ? applicationData?.additionalDetails?.rainWaterHarvesting
                  : undefined,
              rainWaterHarvestingRemarks:
                approvalChecklist?.rainWaterHarvestingRemarks !== undefined
                  ? approvalChecklist.rainWaterHarvestingRemarks
                  : applicationData?.additionalDetails?.rainWaterHarvestingRemarks || "",
              bulkConnectionVerification:
                approvalChecklist?.bulkConnectionVerification !== undefined
                  ? approvalChecklist.bulkConnectionVerification === true
                  : applicationData?.additionalDetails?.bulkConnectionVerification,
              bulkConnectionVerificationRemarks:
                approvalChecklist?.bulkConnectionVerificationRemarks !== undefined
                  ? approvalChecklist.bulkConnectionVerificationRemarks
                  : applicationData?.additionalDetails?.bulkConnectionVerificationRemarks || "",
            }
          : {}),
        CompletelySatisfied: resolvedCompletelySatisfied,
        ...remarksPayload,
      };

      if (resolvedCompletelySatisfied === true) {
        delete applicationData.additionalDetails.notCompletelySatisfiedRemarks;
        delete applicationData.additionalDetails.completelySatisfiedRemarks;
      } else if (satisfactionRemark) {
        applicationData.additionalDetails.notCompletelySatisfiedRemarks = satisfactionRemark;
        applicationData.additionalDetails.completelySatisfiedRemarks = satisfactionRemark;
      }

      if (!commentValue && resolvedCompletelySatisfied === false && satisfactionRemark) {
        commentValue = satisfactionRemark;
        workflow.comments = satisfactionRemark;
        applicationData.comment = satisfactionRemark;
        if (applicationData.processInstance) {
          applicationData.processInstance.comment = satisfactionRemark;
        }
      }
    }
    if (data?.date && applicationData?.applicationType?.includes("DISCONNECT")) {
      const disconnectionExecutionDate = cloneDeep(data?.date);
      applicationData.disconnectionExecutionDate = convertDateToEpochNew(disconnectionExecutionDate);
    } else if (data?.date) {
      const connectionExecutionDate = cloneDeep(data?.date);
      applicationData.connectionExecutionDate = convertDateToEpochNew(connectionExecutionDate);
    }
    if (
      applicationData?.processInstance?.businessService == "DisconnectWSConnection" ||
      applicationData?.processInstance?.businessService == "DisconnectSWConnection" ||
      window.location.href.includes("disconnection")
    ) {
      applicationData?.serviceType?.toUpperCase() == "WATER" || applicationData?.applicationType?.includes("WATER")
        ? submitAction({ WaterConnection: applicationData, disconnectRequest: true })
        : submitAction({ SewerageConnection: applicationData, disconnectRequest: true });
    } else if (applicationData?.applicationType == "SEWERAGE_RECONNECTION") {
      submitAction({ SewerageConnection: applicationData, disconnectRequest: false, reconnectRequest: true });
    } else if (applicationData?.applicationType == "WATER_RECONNECTION") {
      submitAction({ WaterConnection: applicationData, disconnectRequest: false, reconnectRequest: true });
    } else {
      if (!applicationData?.additionalDetails) {
        applicationData.additionalDetails = {};
      }
      if (typeof window !== "undefined" && window.daVerificationPayload && typeof window.daVerificationPayload === "object") {
        applicationData.additionalDetails = {
          ...applicationData.additionalDetails,
          ...window.daVerificationPayload,
        };
      }
      if (typeof window !== "undefined" && window.zroVerificationPayload && typeof window.zroVerificationPayload === "object") {
        applicationData.additionalDetails = {
          ...applicationData.additionalDetails,
          ...window.zroVerificationPayload,
        };
      }
      const currentDues = window.dueVerificationData !== undefined ? window.dueVerificationData : applicationData?.dueVerification;
      if (currentDues !== undefined) {
        applicationData.dueVerification = currentDues;
        applicationData.additionalDetails.dueVerification = currentDues;
        applicationData.additionalDetails.hasDueVerification =
          Array.isArray(currentDues) && currentDues.length > 0;
        applicationData.additionalDetails.isDueVerificationRemoved =
          Array.isArray(currentDues) && currentDues.length === 0;
      }
      const adhocRebateData = sessionStorage.getItem("Digit.ADHOC_ADD_REBATE_DATA");
      const parsedAdhocRebateData = adhocRebateData ? JSON.parse(adhocRebateData) : "";
      if (parsedAdhocRebateData?.value?.adhocPenalty)
        applicationData.additionalDetails.adhocPenalty = parseInt(parsedAdhocRebateData?.value?.adhocPenalty) || "";
      if (parsedAdhocRebateData?.value?.adhocPenaltyComment)
        applicationData.additionalDetails.adhocPenaltyComment = parsedAdhocRebateData?.value?.adhocPenaltyComment || "";
      if (parsedAdhocRebateData?.value?.adhocPenaltyReason)
        applicationData.additionalDetails.adhocPenaltyReason = parsedAdhocRebateData?.value?.adhocPenaltyReason || "";
      if (parsedAdhocRebateData?.value?.adhocRebate)
        applicationData.additionalDetails.adhocRebate = parseInt(parsedAdhocRebateData?.value?.adhocRebate) || "";
      if (parsedAdhocRebateData?.value?.adhocRebateComment)
        applicationData.additionalDetails.adhocRebateComment = parsedAdhocRebateData?.value?.adhocRebateComment || "";
      if (parsedAdhocRebateData?.value?.adhocRebateReason)
        applicationData.additionalDetails.adhocRebateReason = parsedAdhocRebateData?.value?.adhocRebateReason || "";

      applicationData?.serviceType?.toUpperCase() == "WATER" || applicationData?.applicationType?.includes("WATER")
        ? submitAction({ WaterConnection: applicationData, disconnectRequest: false, reconnectRequest: false })
        : submitAction({ SewerageConnection: applicationData, disconnectRequest: false, reconnectRequest: false });
    }
  }

  useEffect(() => {
    if (
      applicationData?.processInstance?.businessService == "DisconnectWSConnection" ||
      applicationData?.processInstance?.businessService == "DisconnectSWConnection"
    ) {
      if (action) {
        setConfig(
          configWSDisConnectApplication({
            t,
            action,
            approvers,
            selectedApprover,
            setSelectedApprover,
            selectFile,
            uploadedFile,
            setUploadedFile,
            businessService,
            error,
          })
        );
      }
    } else {
      if (action) {
        setConfig(
          configWSApproverApplication({
            t,
            action,
            approvers,
            selectedApprover,
            setSelectedApprover,
            selectFile,
            uploadedFile,
            setUploadedFile,
            businessService,
            error,
            isReasonRequiredAction: isMutationZROModal ? false : isReasonRequiredAction,
            isCommentMandatory,
            selectedReason,
            setSelectedReason,
            otherReasonText,
            setOtherReasonText,
            applicationData,
          })
        );
      }
    }
  }, [
    action,
    approvers,
    uploadedFile,
    error,
    isReasonRequiredAction,
    isMutationZROModal,
    isMutationDAModal,
    isCommentMandatory,
    selectedReason,
    otherReasonText,
    showApprovalChecklist,
    approvalChecklist,
    applicationData,
  ]);

  const daPayload =
    typeof window !== "undefined" && window.daVerificationPayload && typeof window.daVerificationPayload === "object"
      ? window.daVerificationPayload
      : null;
  const daStatus =
    applicationData?.applicationStatus ||
    applicationData?.processInstance?.state?.state ||
    applicationData?.status ||
    "";
  const zroPayload =
    typeof window !== "undefined" && window.zroVerificationPayload && typeof window.zroVerificationPayload === "object"
      ? window.zroVerificationPayload
      : null;
  const zroDaSummary =
    typeof window !== "undefined" && window.zroDaSummary && typeof window.zroDaSummary === "object"
      ? window.zroDaSummary
      : null;
  const zroDaDocs = isMutationZROModal && Array.isArray(zroDaSummary?.daDocumentVerification) ? zroDaSummary.daDocumentVerification : [];
  const zroDaHasDecl =
    isMutationZROModal &&
    (zroDaSummary?.mutationRecommendationApproved === true || zroDaSummary?.mutationRecommendationApproved === false);
  const zroDaVerifiedCount = zroDaDocs.filter((d) => d?.isVerified === true).length;
  const zroDaUnverifiedCount = zroDaDocs.filter((d) => d?.isVerified === false).length;
  const hasZroDeclarationValue =
    isMutationZROModal &&
    (zroPayload?.zroRecommendationApproved === true || zroPayload?.zroRecommendationApproved === false);
  const zroReasonDisplay =
    zroPayload?.zroRecommendationReason?.name ||
    (zroPayload?.zroRecommendationReason?.i18nKey ? t(zroPayload.zroRecommendationReason.i18nKey) : "") ||
    (typeof zroPayload?.zroRecommendationReason === "string" ? zroPayload.zroRecommendationReason : "");

  const isMutationDAPreview =
    Boolean(daPayload) &&
    !isMutationZROModal &&
    (applicationData?.applicationType === "MUTATION_WATER_CONNECTION" || isNewConnectionApp);

  const approvalChecklistItems = React.useMemo(() => {
    if (!isNewConnectionApp || !approvalChecklist || typeof approvalChecklist !== "object") return [];
    const items = [
      {
        key: "waterPipelineFacility",
        label: t("I hereby confirm the availability of a water pipeline facility at the premises."),
        value: approvalChecklist.waterPipelineFacility,
        remark: approvalChecklist.waterPipelineFacilityRemarks,
      },
      {
        key: "sewerageFacility",
        label: t("I hereby confirm the availability of a sewerage facility at the premises."),
        value: approvalChecklist.sewerageFacility,
        remark: approvalChecklist.sewerageFacilityRemarks,
      },
      {
        key: "infrastructureChargesApplicable",
        label: t("I hereby confirm whether infrastructure charges are applicable to the premises."),
        value: approvalChecklist.infrastructureChargesApplicable,
        remark: approvalChecklist.infrastructureChargesApplicableRemarks,
      },
      {
        key: "rainWaterHarvesting",
        label: t("I hereby confirm the availability of a functional Rainwater Harvesting Structure at the premises."),
        value: approvalChecklist.rainWaterHarvesting,
        remark: approvalChecklist.rainWaterHarvestingRemarks,
      },
      {
        key: "bulkConnectionVerification",
        label: t("I hereby confirm that the bulk water connection has been duly verified."),
        value: approvalChecklist.bulkConnectionVerification,
        remark: approvalChecklist.bulkConnectionVerificationRemarks,
      },
      {
        key: "isFullySatisfied",
        label: t("I am fully satisfied with the information and documents provided and confirm that they have been duly verified to the best of my knowledge and satisfaction."),
        value: approvalChecklist.isFullySatisfied,
        remark:
          approvalChecklist.isFullySatisfied === false
            ? approvalChecklist.notCompletelySatisfiedRemarks
            : approvalChecklist.completelySatisfiedRemarks,
      },
    ];
    return items.filter((item) => item.value === true || item.value === false);
  }, [isNewConnectionApp, approvalChecklist, t]);
  const workflowRemarksList = React.useMemo(() => {
    if (!isNewConnectionApp || !Array.isArray(actionData)) return [];
    const wfBusinessService =
      applicationData?.processInstancesDetails?.[0]?.businessService ||
      applicationData?.businessService ||
      businessService ||
      "NEWWS1";
    const wfPrefix = `WF_${String(wfBusinessService).toUpperCase()}_`;

    return actionData
      .map((cp, idx) => {
        if (idx === 0) return null;
        const previousCheckpoint = actionData[idx - 1];
        const rawComment = Array.isArray(previousCheckpoint?.wfComment)
          ? previousCheckpoint.wfComment.filter(Boolean).join(", ")
          : typeof previousCheckpoint?.wfComment === "string"
          ? previousCheckpoint.wfComment
          : previousCheckpoint?.comment || "";
        const commentText = String(rawComment || "").trim();
        if (!commentText) return null;
        const rawState = String(cp?.state || cp?.status || "").trim();
        const prevState = String(previousCheckpoint?.state || "");
        const postfix =
          prevState.includes("BACK_FROM") || prevState.includes("SEND_TO_CITIZEN")
            ? "_NOT_DONE"
            : cp?.performedAction === "SEND_TO_ARCHITECT"
            ? "_BY_ARCHITECT_DONE"
            : "_DONE";
        const keyWithPostfix = `${wfPrefix}${rawState}${postfix}`;
        const keyBase = `${wfPrefix}${rawState}`;
        const translatedPostfix = rawState ? t(keyWithPostfix) : "";
        const translatedBase = rawState ? t(keyBase) : "";
        const stateLabel =
          translatedPostfix && translatedPostfix !== keyWithPostfix
            ? translatedPostfix
            : translatedBase && translatedBase !== keyBase
            ? translatedBase
            : rawState
            ? `${rawState
                .replace(/^WF_/, "")
                .replace(/^PENDING_APPROVAL_FOR_/, "")
                .replace(/^PENDING_FOR_/, "")
                .replace(/_/g, " ")
                .toLowerCase()
                .replace(/\b\w/g, (c) => c.toUpperCase())} Completed`
            : t("Status");
        const actorName = cp?.assignes?.[0]?.name || cp?.assigner?.name || previousCheckpoint?.assigner?.name || cp?.auditDetails?.lastModifiedBy || "";
        return {
          key: cp?.id || `${rawState}-${idx}`,
          stateLabel,
          actorName,
          commentText,
        };
      })
      .filter(Boolean);
  }, [isNewConnectionApp, actionData, applicationData, businessService, t]);
  const daDocRows = isMutationDAPreview && Array.isArray(daPayload?.daDocumentVerification) ? daPayload.daDocumentVerification : [];
  const hasMutationDeclarationValue =
    isMutationDAPreview &&
    (daPayload?.mutationRecommendationApproved === true || daPayload?.mutationRecommendationApproved === false);

  const formatDaDocLabel = (doc) => {
    if (doc?.documentType) {
      return String(doc.documentType)
        .split(".")
        .pop()
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return doc?.title ? t(doc.title) : t("Document");
  };

  return action && config.form ? (
    <Modal
      headerBarMain={<Heading label={t(config.label.heading)} />}
      headerBarEnd={<CloseBtn onClick={closeModal} />}
      actionCancelLabel={t(config.label.cancel)}
      actionCancelOnSubmit={closeModal}
      actionSaveLabel={t(config.label.submit)}
      actionSaveOnSubmit={() => {}}
      formId="modal-action"
      popupStyles={(isMutationDAPreview || isMutationZROModal || workflowRemarksList.length > 0 || approvalChecklistItems.length > 0) && !isMobile ? { width: "680px", maxWidth: "92vw" } : {}}
      style={isMobile && isEmployee ? { width: "100%", height: "auto" } : {}}
    >
      {PTALoading ? (
        <Loader />
      ) : (
        <React.Fragment>
          {error && <CardLabelError style={{ marginBottom: "12px", marginLeft: "12px", marginRight: "12px" }}>{error}</CardLabelError>}
          {isMutationZROModal && (zroDaDocs.length > 0 || zroDaHasDecl || hasZroDeclarationValue) && (
            <div style={{ margin: "0 12px 16px 12px", display: "flex", flexDirection: "column", gap: "12px" }}>
              {/* Collapsible Dealing Assistant Verification Summary */}
              {(zroDaDocs.length > 0 || zroDaHasDecl) && (
                <div
                  style={{
                    border: "1px solid #cbd5e1",
                    borderLeft: "4px solid #00497e",
                    borderRadius: "6px",
                    backgroundColor: "#f8fafc",
                    overflow: "hidden",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowModalDaSummary((prev) => !prev)}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      backgroundColor: "#f1f5f9",
                      border: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      flexWrap: "wrap",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "13px", fontWeight: "700", color: "#00497e" }}>
                        {t("Dealing Assistant Verification & Remarks")}
                      </span>
                      {zroDaDocs.length > 0 && (
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: "700",
                            backgroundColor: zroDaUnverifiedCount > 0 ? "#fee2e2" : "#dcfce7",
                            color: zroDaUnverifiedCount > 0 ? "#991b1b" : "#166534",
                            border: zroDaUnverifiedCount > 0 ? "1px solid #fca5a5" : "1px solid #86efac",
                          }}
                        >
                          {`${zroDaVerifiedCount}/${zroDaDocs.length} Verified`}
                        </span>
                      )}
                      {zroDaHasDecl && (
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: "700",
                            backgroundColor: zroDaSummary.mutationRecommendationApproved ? "#dcfce7" : "#fee2e2",
                            color: zroDaSummary.mutationRecommendationApproved ? "#166534" : "#991b1b",
                            border: zroDaSummary.mutationRecommendationApproved ? "1px solid #86efac" : "1px solid #fca5a5",
                          }}
                        >
                          {zroDaSummary.mutationRecommendationApproved ? t("Recommended") : t("Not Recommended")}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: "12px", fontWeight: "600", color: "#00497e", whiteSpace: "nowrap" }}>
                      {showModalDaSummary ? `${t("Hide")} ▲` : `${t("View Remarks")} ▼`}
                    </span>
                  </button>

                  {showModalDaSummary && (
                    <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px", borderTop: "1px solid #cbd5e1" }}>
                      {zroDaDocs.map((doc, idx) => {
                        const isYes = doc?.isVerified === true;
                        return (
                          <div
                            key={doc?.fileStoreId || idx}
                            style={{
                              padding: "8px 10px",
                              backgroundColor: "#ffffff",
                              border: "1px solid #e2e8f0",
                              borderRadius: "4px",
                              display: "flex",
                              flexDirection: "column",
                              gap: "4px",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                              <span style={{ fontSize: "12px", fontWeight: "600", color: "#0B0C0C", flex: "1", minWidth: "200px" }}>
                                {t(`The ${formatDaDocLabel(doc)} submitted by the consumer have been duly verified and matched`)}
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
                            {!isYes && doc?.remark && (
                              <div style={{ fontSize: "12px", color: "#505a5f" }}>
                                <strong style={{ color: "#0B0C0C" }}>{t("Remark")}:</strong> {doc.remark}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {zroDaHasDecl && (
                        <div
                          style={{
                            padding: "8px 10px",
                            backgroundColor: "#ffffff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "4px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "12px", fontWeight: "600", color: "#0B0C0C", flex: "1", minWidth: "200px" }}>
                              {modalRecommendationLabel}
                            </span>
                            <span
                              style={{
                                padding: "2px 10px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: "700",
                                backgroundColor: zroDaSummary.mutationRecommendationApproved ? "#dcfce7" : "#fee2e2",
                                color: zroDaSummary.mutationRecommendationApproved ? "#166534" : "#991b1b",
                                border: zroDaSummary.mutationRecommendationApproved ? "1px solid #86efac" : "1px solid #fca5a5",
                                flexShrink: 0,
                              }}
                            >
                              {zroDaSummary.mutationRecommendationApproved ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                            </span>
                          </div>
                          {zroDaSummary.mutationRecommendationApproved === false && zroDaSummary?.mutationRecommendationRemark && (
                            <div style={{ fontSize: "12px", color: "#505a5f" }}>
                              <strong style={{ color: "#0B0C0C" }}>{t("Rejection Remark")}:</strong> {zroDaSummary.mutationRecommendationRemark}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ZRO Declaration, Reason & Remark Summary */}
              {hasZroDeclarationValue && (
                <div
                  style={{
                    padding: "10px 14px",
                    backgroundColor: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <div style={{ fontSize: "12px", fontWeight: "700", color: "#00497e", textTransform: "uppercase", letterSpacing: "0.02em" }}>
                    {t("ZRO Declaration")}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "13px", fontWeight: "600", color: "#0B0C0C", flex: "1", minWidth: "200px" }}>
                      {modalRecommendationLabel}
                    </span>
                    <span
                      style={{
                        padding: "2px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: "700",
                        backgroundColor: zroPayload.zroRecommendationApproved ? "#dcfce7" : "#fee2e2",
                        color: zroPayload.zroRecommendationApproved ? "#166534" : "#991b1b",
                        border: zroPayload.zroRecommendationApproved ? "1px solid #86efac" : "1px solid #fca5a5",
                        flexShrink: 0,
                      }}
                    >
                      {zroPayload.zroRecommendationApproved ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                    </span>
                  </div>
                  {zroPayload.zroRecommendationApproved === false && zroReasonDisplay && (
                    <div style={{ fontSize: "12px", color: "#505a5f" }}>
                      <strong style={{ color: "#0B0C0C" }}>{t("Reason")}:</strong> {zroReasonDisplay}
                    </div>
                  )}
                  {zroPayload.zroRecommendationApproved === false && zroPayload?.zroRecommendationRemark && (
                    <div style={{ fontSize: "12px", color: "#505a5f" }}>
                      <strong style={{ color: "#0B0C0C" }}>{t("Rejection Remark")}:</strong> {zroPayload.zroRecommendationRemark}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {isMutationDAPreview && (daDocRows.length > 0 || hasMutationDeclarationValue) && (
            <div
              style={{
                margin: "0 12px 16px 12px",
                padding: "12px 14px",
                backgroundColor: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: "700", color: "#00497e", textTransform: "uppercase", letterSpacing: "0.02em" }}>
                {t("Verification Summary")}
              </div>

              {daDocRows.map((doc, idx) => {
                const isYes = doc?.isVerified === true;
                return (
                  <div
                    key={doc?.fileStoreId || idx}
                    style={{
                      padding: "8px 10px",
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
                        {t(`The ${formatDaDocLabel(doc)} submitted by the consumer have been duly verified and matched`)}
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

              {hasMutationDeclarationValue && (
                <div
                  style={{
                    padding: "8px 10px",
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
                      {modalRecommendationLabel}
                    </span>
                    <span
                      style={{
                        padding: "2px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: "700",
                        backgroundColor: daPayload.mutationRecommendationApproved ? "#dcfce7" : "#fee2e2",
                        color: daPayload.mutationRecommendationApproved ? "#166534" : "#991b1b",
                        border: daPayload.mutationRecommendationApproved ? "1px solid #86efac" : "1px solid #fca5a5",
                        flexShrink: 0,
                      }}
                    >
                      {daPayload.mutationRecommendationApproved ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                    </span>
                  </div>
                  {daPayload.mutationRecommendationApproved === false && daPayload?.mutationRecommendationRemark && (
                    <div style={{ fontSize: "12px", color: "#505a5f" }}>
                      <strong style={{ color: "#0B0C0C" }}>{t("Rejection Remark")}:</strong> {daPayload.mutationRecommendationRemark}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {workflowRemarksList.length > 0 && (
            <div
              style={{
                margin: "0 12px 16px 12px",
                padding: "12px 14px",
                backgroundColor: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderLeft: "4px solid #00497e",
                borderRadius: "6px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ fontSize: "12px", fontWeight: "700", color: "#00497e", textTransform: "uppercase", letterSpacing: "0.02em" }}>
                {t("Workflow Remarks Summary")}
              </div>
              {workflowRemarksList.map((item) => (
                <div
                  key={item.key}
                  style={{
                    padding: "8px 10px",
                    backgroundColor: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "4px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "3px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "12px", fontWeight: "700", color: "#00497e" }}>{item.stateLabel}</span>
                    {item.actorName && <span style={{ fontSize: "11px", color: "#64748b" }}>{item.actorName}</span>}
                  </div>
                  <div style={{ fontSize: "12px", color: "#0B0C0C" }}>
                    <strong style={{ color: "#475569" }}>{t("Remark")}:</strong> {item.commentText}
                  </div>
                </div>
              ))}
            </div>
          )}
          {approvalChecklistItems.length > 0 && (
            <div
              style={{
                margin: "0 12px 16px 12px",
                border: "1px solid #cbd5e1",
                borderLeft: "4px solid #00497e",
                borderRadius: "6px",
                backgroundColor: "#f8fafc",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                onClick={() => setShowModalChecklist((prev) => !prev)}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  backgroundColor: "#f1f5f9",
                  border: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  flexWrap: "wrap",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "13px", fontWeight: "700", color: "#00497e" }}>
                    {t("Approval Checklist")}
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
                    {`${approvalChecklistItems.length} ${t("Answered")}`}
                  </span>
                </div>
                <span style={{ fontSize: "12px", fontWeight: "600", color: "#00497e", whiteSpace: "nowrap" }}>
                  {showModalChecklist ? `${t("Hide")} ▲` : `${t("View Checklist")} ▼`}
                </span>
              </button>

              {showModalChecklist && (
                <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px", borderTop: "1px solid #cbd5e1" }}>
                  {approvalChecklistItems.map((item) => {
                    const isYes = item.value === true;
                    return (
                      <div
                        key={item.key}
                        style={{
                          padding: "8px 10px",
                          backgroundColor: "#ffffff",
                          border: "1px solid #e2e8f0",
                          borderRadius: "4px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "4px",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "12px", fontWeight: "600", color: "#0B0C0C", flex: "1", minWidth: "200px" }}>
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
          <FormComposer
            config={config.form}
            noBoxShadow
            inline
            childrenAtTheBottom
            onSubmit={submit}
            defaultValues={defaultValues}
            formId="modal-action"
            cardFormClassName={cardFormClassName}
            cardFormWrapperClassName={cardFormWrapperClassName}
            cardClassName={cardClassName}
            formClassName={formClassName}
          />
        </React.Fragment>
      )}
    </Modal>
  ) : (
    <Loader />
  );
};

export default ActionModal;