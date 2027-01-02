import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Modal, Toast, ButtonSelector, Loader } from "@djb25/digit-ui-react-components";
import FitterSandbox from "../../../../../templates/ApplicationDetails/Modal/FitterSandbox";

const WSExecuteDisconnection = () => {
  const { t } = useTranslation();
  let { state } = useLocation();
  const applicationData = state?.applicationData;
  const action = state?.action;
  const serviceType = state?.serviceType || (applicationData?.applicationNo?.includes("WS") ? "WATER" : "SEWERAGE");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [payload, setPayload] = useState(null);
  const [isEnableLoader, setIsEnableLoader] = useState(false);
  const [showToast, setShowToast] = useState(null);

  const {
    isLoading: updatingApplication,
    isError: updateApplicationError,
    data: updateResponse,
    error: updateError,
    mutate,
  } = Digit.Hooks.ws.useWSApplicationActions(serviceType);

  const onSubmitAction = (data) => {
    setPayload(data);
    setShowConfirmation(true);
  };

  const executeAction = () => {
    setShowConfirmation(false);
    setIsEnableLoader(true);
    if (mutate) {
      mutate(payload, {
        onError: (error, variables) => {
          setIsEnableLoader(false);
          setShowToast({ key: "error", message: error?.response?.data?.Errors?.[0]?.message || "WS_DISCONNECTION_SUBMIT_FAILED" });
        },
        onSuccess: (data, variables) => {
          queryClient.invalidateQueries();
          setIsEnableLoader(false);
          setShowToast({ key: false, message: "WS_DISCONNECTION_DONE" });
          setTimeout(() => {
            const isCitizen = Digit.UserService.getUser()?.info?.type === "CITIZEN";
            if (isCitizen) {
              navigate(`/digit-ui/citizen/ws/connection/application/${applicationData?.applicationNo}`);
            } else {
              navigate(`/digit-ui/employee/ws/application-details?applicationNumber=${applicationData?.applicationNo}&service=${serviceType}`);
            }
          }, 3000);
        },
      });
    }
  };

  if (isEnableLoader || updatingApplication) {
    return <Loader />;
  }

  return (
    <div>
      <FitterSandbox t={t} action={action} applicationData={applicationData} submitAction={onSubmitAction} closeModal={() => navigate(-1)} />

      {showConfirmation && (
        <Modal
          headerBarMain={<h1 className="heading-m">{t("WS_DISCONNECTION_CLOSING_HEADER", "Confirm the disconnection")}</h1>}
          headerBarEnd={
            <div onClick={() => setShowConfirmation(false)} style={{ cursor: "pointer", fontSize: "16px", padding: "10px" }}>
              ✕
            </div>
          }
          actionCancelLabel={t("WS_DISCONNECTION_CANCEL", "Go back")}
          actionCancelOnSubmit={() => setShowConfirmation(false)}
          actionSaveLabel={t("WS_DISCONNECTION_YES", "Yes, confirm")}
          actionSaveOnSubmit={executeAction}
        >
          <div style={{ padding: "16px" }}>
            <p style={{ fontSize: "16px" }}>{t("WS_DISCONNECTION_SURE", "Is the connection disconnected and are these details correct?")}</p>
          </div>
        </Modal>
      )}

      {showToast && <Toast error={showToast.key === "error"} label={t(showToast?.message)} onClose={() => setShowToast(null)} />}
    </div>
  );
};

export default WSExecuteDisconnection;
