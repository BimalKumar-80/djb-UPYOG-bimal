import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { SubmitBar, ActionBar, Menu, CardLabel } from "@djb25/digit-ui-react-components";
import { checkCameFromCitizenAction, getWSCurrentState, hasJEVerifiedInWorkflow } from "./WSApprovalChecklist";

function ApplicationDetailsActionBar({
  workflowDetails,
  displayMenu,
  onActionSelect,
  setDisplayMenu,
  businessService,
  forcedActionPrefix,
  ActionBarStyle = {},
  MenuStyle = {},
  isAction,
  applicationDetails,
  applicationData,
  isApprovalChecklistValid = false,
  approvalChecklist = {},
  showApprovalChecklist,
}) {
  const { t } = useTranslation();
  let user = Digit.UserService.getUser();
  const menuRef = React.useRef();
  const [isDocsVerified, setIsDocsVerified] = React.useState(() => {
    if (typeof window !== "undefined" && typeof window.isDocumentsVerified !== "undefined") {
      return !!window.isDocumentsVerified;
    }
    return false;
  });
  const [zroMutationApproval, setZroMutationApproval] = React.useState(() => {
    if (typeof window !== "undefined" && typeof window.zroMutationApproval !== "undefined") {
      return window.zroMutationApproval;
    }
    return null;
  });
  const [zroMutationValid, setZroMutationValid] = React.useState(() => {
    if (typeof window !== "undefined" && typeof window.zroMutationValid !== "undefined") {
      return !!window.zroMutationValid;
    }
    return false;
  });

  React.useEffect(() => {
    // Sync immediately in case the event already fired before this component mounted
    if (typeof window !== "undefined" && typeof window.isDocumentsVerified !== "undefined") {
      setIsDocsVerified(!!window.isDocumentsVerified);
    }
    if (typeof window !== "undefined" && typeof window.zroMutationApproval !== "undefined") {
      setZroMutationApproval(window.zroMutationApproval);
    }
    if (typeof window !== "undefined" && typeof window.zroMutationValid !== "undefined") {
      setZroMutationValid(!!window.zroMutationValid);
    }
    const handleDocVerification = (e) => {
      setIsDocsVerified(!!e.detail);
    };
    const handleZroApproval = (e) => {
      if (e.detail && typeof e.detail === "object") {
        setZroMutationApproval(e.detail.approved);
        setZroMutationValid(!!e.detail.isValid);
      } else {
        setZroMutationApproval(e.detail);
        setZroMutationValid(e.detail === true);
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("DOCUMENTS_VERIFIED", handleDocVerification);
      window.addEventListener("ZRO_MUTATION_APPROVAL_CHANGED", handleZroApproval);
      return () => {
        window.removeEventListener("DOCUMENTS_VERIFIED", handleDocVerification);
        window.removeEventListener("ZRO_MUTATION_APPROVAL_CHANGED", handleZroApproval);
        // Reset so stale state doesn't carry over to other pages
        delete window.isDocumentsVerified;
        delete window.zroMutationApproval;
        delete window.zroMutationValid;
      };
    }
  }, []);
  if (window.location.href.includes("/obps") || window.location.href.includes("/noc")) {
    const userInfos = sessionStorage.getItem("Digit.citizen.userRequestObject");
    const userInfo = userInfos ? JSON.parse(userInfos) : {};
    user = userInfo?.value;
  }
  const userRoles = user?.info?.roles?.map((e) => e.code);
  let isSingleButton = false;
  let isMenuBotton = false;
  let actions =
    workflowDetails?.data?.actionState?.nextActions?.filter((e) => {
      return userRoles?.some((role) => e.roles?.includes(role)) || !e.roles;
    }) ||
    workflowDetails?.data?.nextActions?.filter((e) => {
      return userRoles?.some((role) => e.roles?.includes(role)) || !e.roles;
    });

  const isDisconnectionApp =
    applicationDetails?.applicationData?.applicationType?.includes("DISCONNECT") ||
    applicationData?.applicationType?.includes("DISCONNECT") ||
    businessService?.toUpperCase()?.includes("DISCONNECT") ||
    applicationData?.applicationNo?.includes("DC");

  if (isDisconnectionApp) {
    actions = actions?.filter((e) => String(e?.action || "").toUpperCase() !== "EDIT");
  }

  const isMutationOrReconnection =
    applicationDetails?.applicationData?.applicationType?.includes("MUTATION") ||
    applicationData?.applicationType?.includes("MUTATION") ||
    businessService?.toUpperCase()?.includes("MUTATION") ||
    applicationData?.applicationNo?.includes("MUT") ||
    applicationDetails?.applicationData?.applicationType?.includes("RECONNECT") ||
    applicationData?.applicationType?.includes("RECONNECT") ||
    businessService?.toUpperCase()?.includes("RECONNECTION") ||
    applicationData?.applicationNo?.includes("RC") ||
    applicationData?.reconnectRequest;

  const cameFromCitizenAction = React.useMemo(() => {
    return checkCameFromCitizenAction(applicationData, workflowDetails);
  }, [applicationData, workflowDetails]);

  const isWSNewConn =
    !isMutationOrReconnection &&
    !isDisconnectionApp &&
    (businessService?.toUpperCase() === "NEWWS1" ||
      businessService?.toUpperCase() === "NEWSW1" ||
      applicationData?.applicationType?.includes("NEW_") ||
      applicationData?.applicationNo?.includes("WS_AP") ||
      applicationData?.applicationNo?.includes("SW_AP"));

  const getActionTargetState = (act) => {
    if (typeof act?.state === "string") return act.state.toUpperCase();
    if (typeof act?.state?.state === "string") return act.state.state.toUpperCase();
    if (typeof act?.state?.applicationStatus === "string") return act.state.applicationStatus.toUpperCase();
    if (typeof act?.applicationStatus === "string") return act.applicationStatus.toUpperCase();
    return "";
  };

  const isDAAction = (act) => {
    const targetState = getActionTargetState(act);
    const actName = (act?.action || "").toUpperCase();

    if (
      targetState.includes("DEALING_ASSIST") ||
      targetState.includes("DA_VERIF") ||
      targetState === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      targetState === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
      targetState === "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      targetState === "WF_PENDING_FOR_DEALING_ASSISTANT_VERIFICATION"
    ) {
      return true;
    }

    if (actName.includes("DEALING_ASSIST") || actName.includes("TO_DA") || actName.includes("FORWARD_TO_DA")) {
      return true;
    }

    if ((actName === "FORWARD" || actName === "VERIFY_AND_FORWARD" || actName === "APPROVE") && !actName.includes("JE") && !actName.includes("CITIZEN")) {
      return true;
    }

    return false;
  };

  const isJEAction = (act) => {
    const targetState = getActionTargetState(act);
    const actName = (act?.action || "").toUpperCase();

    if (
      targetState.includes("JE_VERIF") ||
      targetState === "PENDING_FOR_JE_VERIFICATION" ||
      targetState === "WF_PENDING_FOR_JE_VERIFICATION"
    ) {
      return true;
    }

    if (actName.includes("TO_JE") || actName.includes("SEND_BACK_TO_JE") || actName.includes("FORWARD_TO_JE")) {
      return true;
    }

    if ((actName === "SEND_BACK" || actName === "REJECT_TO_JE") && !actName.includes("CITIZEN")) {
      return true;
    }

    return false;
  };

  const hasDirectSendBack = actions?.some((e) => e.action === "SEND_BACK_TO_CITIZEN_DIRECT");
  const hasRegularSendBack = actions?.some((e) => e.action === "SEND_BACK_TO_CITIZEN");

  const completelySatisfied =
    isMutationOrReconnection
      ? undefined
      : approvalChecklist?.isFullySatisfied !== undefined
      ? approvalChecklist?.isFullySatisfied
      : showApprovalChecklist
      ? undefined
      : applicationDetails?.applicationData?.additionalDetails?.CompletelySatisfied !== undefined
      ? applicationDetails?.applicationData?.additionalDetails?.CompletelySatisfied
      : applicationData?.additionalDetails?.CompletelySatisfied;

  if (isWSNewConn && hasDirectSendBack && hasRegularSendBack && completelySatisfied !== undefined) {
    if (completelySatisfied === true) {
      actions = actions?.filter((e) => e.action !== "SEND_BACK_TO_CITIZEN");
    } else if (completelySatisfied === false) {
      actions = actions?.filter((e) => e.action !== "SEND_BACK_TO_CITIZEN_DIRECT");
    }
  } else if (!isWSNewConn && !isMutationOrReconnection && hasDirectSendBack && completelySatisfied !== undefined) {
    if (completelySatisfied === true) {
      actions = actions?.filter((e) => e.action !== "SEND_BACK_TO_CITIZEN");
    } else if (completelySatisfied === false) {
      actions = actions?.filter((e) => e.action !== "SEND_BACK_TO_CITIZEN_DIRECT");
    }
  }

  const currentWorkflowStatus =
    workflowDetails?.data?.actionState?.state ||
    workflowDetails?.data?.processInstances?.[0]?.state?.state ||
    applicationData?.applicationStatus ||
    applicationData?.status;
  const isConnectionActivationState =
    currentWorkflowStatus === "PENDING_FOR_CONNECTION_ACTIVATION" ||
    String(currentWorkflowStatus).includes("CONNECTION_ACTIVATION");

  const currentState = getWSCurrentState(applicationData, workflowDetails);
  const normState = typeof currentState === "string" ? currentState.trim().toUpperCase() : "";

  const isFirstEEApproval =
    normState === "PENDING_FOR_EE_APPROVAL" &&
    !hasJEVerifiedInWorkflow(applicationData, workflowDetails);

  const isJEVerification = normState === "PENDING_FOR_JE_VERIFICATION";

  const isDAVerification =
    normState.includes("DEALING_ASSIST") ||
    normState === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
    normState === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
    normState === "PENDING_FOR_DA_VERIFICATION";

  let isSubmitDisabled = false;
  if (isConnectionActivationState || isDisconnectionApp) {
    isSubmitDisabled = false;
  } else if (isWSNewConn) {
    if (isFirstEEApproval || isJEVerification) {
      isSubmitDisabled = false;
    } else if (isDAVerification || normState === "PENDING_FOR_ZRO_APPROVAL") {
      isSubmitDisabled = normState === "PENDING_FOR_ZRO_APPROVAL" ? false : !isDocsVerified;
    } else if (completelySatisfied === true) {
      if (cameFromCitizenAction && normState !== "PENDING_FOR_EE_APPROVAL") {
        isSubmitDisabled = !isDocsVerified;
      } else {
        isSubmitDisabled = false;
      }
    } else if (completelySatisfied === false) {
      isSubmitDisabled = false;
    } else {
      isSubmitDisabled = true;
    }
  } else {
    isSubmitDisabled = !isDocsVerified;
  }

  actions?.forEach((action) => {
    if (isDAAction(action) && !action.forcedName) {
      const daKey = "WF_PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION";
      const transDA = t(daKey);
      const defaultKey = `WF_EMPLOYEE_${businessService?.toUpperCase()}_${action?.action}`;
      const transDefault = t(defaultKey);
      if (transDefault && transDefault !== defaultKey) {
        // default translation exists
      } else if (transDA && transDA !== daKey) {
        action.forcedName = daKey;
      }
    }
    if (isJEAction(action) && !action.forcedName) {
      const jeKey = "WF_PENDING_FOR_JE_VERIFICATION";
      const transJE = t(jeKey);
      const defaultKey = `WF_EMPLOYEE_${businessService?.toUpperCase()}_${action?.action}`;
      const transDefault = t(defaultKey);
      if (transDefault && transDefault !== defaultKey) {
        // default translation exists
      } else if (transJE && transJE !== jeKey) {
        action.forcedName = jeKey;
      }
    }
    if (action?.action === "SEND_BACK_TO_CITIZEN" && !action.forcedName) {
      const primaryKey = forcedActionPrefix ? `${forcedActionPrefix}_SEND_BACK_TO_CITIZEN` : `WF_EMPLOYEE_${businessService?.toUpperCase()}_SEND_BACK_TO_CITIZEN`;
      const translatedPrimary = t(primaryKey);
      if (translatedPrimary && translatedPrimary !== primaryKey) {
        action.forcedName = primaryKey;
      } else {
        const fallbackKeys = [
          "WF_EMPLOYEE_NEWWS1_SEND_BACK_TO_CITIZEN",
          "WF_EMPLOYEE_WS_SEND_BACK_TO_CITIZEN",
          "WF_SEND_BACK_TO_CITIZEN",
          "ES_COMMON_SEND_BACK",
          "SEND_BACK_TO_CITIZEN",
        ];
        for (const fbKey of fallbackKeys) {
          const trans = t(fbKey);
          if (trans && trans !== fbKey) {
            action.forcedName = fbKey;
            break;
          }
        }
      }
    }
  });

  const closeMenu = () => {
    setDisplayMenu(false);
  };
  Digit.Hooks.useClickOutside(menuRef, closeMenu, displayMenu);

  if (
    ((window.location.href.includes("/obps") || window.location.href.includes("/noc")) && actions?.length == 1) ||
    (actions?.[0]?.redirectionUrl?.pathname.includes("/pt/property-details/") && actions?.length == 1)
  ) {
    isMenuBotton = false;
    isSingleButton = true;
  } else if (actions?.length > 0) {
    isMenuBotton = true;
    isSingleButton = false;
  }
  const Session = Digit.SessionStorage.get("User");
  const uuid = Session?.info?.uuid;
  const modified = applicationDetails?.applicationData?.auditDetails?.lastModifiedBy;

  return (
    <React.Fragment>
      {!workflowDetails?.isLoading && isMenuBotton && !isSingleButton && !isAction && (
        <ActionBar style={{ display: "flex", flexWrap: "wrap", gap: "12px", justifyContent: "flex-end", ...ActionBarStyle }}>
          {businessService === "ewst" && !(modified === uuid || modified == null) ? (
            <CardLabel style={{ color: "red", font: "30px", fontWeight: "bold" }}>{`${t("EW_ALERT_ANOTHER_VENDOR")}`}</CardLabel>
          ) : (
            actions?.map((action, index) => {
              const keyPrefix = forcedActionPrefix || `WF_EMPLOYEE_${businessService?.toUpperCase()}`;
              const actionLabel = t(action?.forcedName || `${keyPrefix}_${action?.action}`);
              const isMutationZROApprovalState =
                (applicationData?.applicationType?.includes("MUTATION") || businessService?.toUpperCase()?.includes("MUTATION")) &&
                (normState === "PENDING_APPROVAL_FOR_MUTATION" ||
                  workflowDetails?.data?.actionState?.state === "PENDING_APPROVAL_FOR_MUTATION" ||
                  workflowDetails?.data?.processInstances?.[0]?.state?.state === "PENDING_APPROVAL_FOR_MUTATION");
              const isApproveMutationAction =
                String(action?.action || "").toUpperCase() === "APPROVE_MUTATION" ||
                String(actionLabel || "").trim().toUpperCase() === "APPROVE MUTATION";
              const isActionDisabled = isConnectionActivationState
                ? false
                : isMutationZROApprovalState
                  ? zroMutationApproval === true
                    ? !isApproveMutationAction
                    : zroMutationApproval === false
                      ? isApproveMutationAction || !zroMutationValid
                      : true
                  : isSubmitDisabled || !isApprovalChecklistValid;
              return (
                <SubmitBar
                  key={`${action?.action || "action"}-${index}`}
                  label={actionLabel}
                  onSubmit={() => onActionSelect(action)}
                  disabled={isActionDisabled}
                />
              );
            })
          )}
        </ActionBar>
      )}
      {!workflowDetails?.isLoading && !isMenuBotton && isSingleButton && !isAction && (
        <ActionBar style={{ ...ActionBarStyle }}>
          <button
            style={{ color: "#FFFFFF", fontSize: "18px" }}
            className={"submit-bar"}
            name={actions?.[0]?.action}
            value={actions?.[0]?.action}
            onClick={(e) => {
              onActionSelect(actions?.[0] || {});
            }}
          >
            {t(`${forcedActionPrefix || `WF_EMPLOYEE_${businessService?.toUpperCase()}`}_${actions?.[0]?.action}`)}
          </button>
        </ActionBar>
      )}
    </React.Fragment>
  );
}

export default ApplicationDetailsActionBar;