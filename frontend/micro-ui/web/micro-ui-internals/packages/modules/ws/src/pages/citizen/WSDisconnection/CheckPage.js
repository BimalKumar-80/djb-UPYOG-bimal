import {
  Card,
  CardHeader,
  CardSubHeader,
  CardText,
  CitizenInfoLabel,
  LinkButton,
  Row,
  StatusTable,
  SubmitBar,
  EditIcon,
  Header,
  Loader,
  Toast,
} from "@djb25/digit-ui-react-components";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, Link } from "react-router-dom";
import DisconnectTimeline from "../../../components/DisconnectTimeline";
import { convertDateToEpoch, convertEpochToDate, createPayloadOfWSDisconnection, updatePayloadOfWSDisconnection } from "../../../utils";

const CheckPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const value = Digit.SessionStorage.get("WS_DISCONNECTION");
  let routeLink = `/digit-ui/citizen/ws/disconnect-application`;
  if (window.location.href.includes("/edit-application")) routeLink = `/digit-ui/citizen/ws/edit-disconnect-application`;

  function routeTo(jumpTo) {
    location.href = jumpTo;
  }
  const [isEnableLoader, setIsEnableLoader] = useState(false);
  const [error, setError] = useState(null);

  const {
    isLoading: creatingWaterApplicationLoading,
    isError: createWaterApplicationError,
    data: createWaterResponse,
    error: createWaterError,
    mutate: waterMutation,
  } = Digit.Hooks.ws.useWaterCreateAPI("WATER");

  const {
    isLoading: updatingWaterApplicationLoading,
    isError: updateWaterApplicationError,
    data: updateWaterResponse,
    error: updateWaterError,
    mutate: waterUpdateMutation,
  } = Digit.Hooks.ws.useWSApplicationActions("WATER");

  const {
    isLoading: creatingSewerageApplicationLoading,
    isError: createSewerageApplicationError,
    data: createSewerageResponse,
    error: createSewerageError,
    mutate: sewerageMutation,
  } = Digit.Hooks.ws.useWaterCreateAPI("SEWERAGE");

  const {
    isLoading: updatingSewerageApplicationLoading,
    isError: updateSewerageApplicationError,
    data: updateSewerageResponse,
    error: updateSewerageError,
    mutate: sewerageUpdateMutation,
  } = Digit.Hooks.ws.useWSApplicationActions("SEWERAGE");

  const closeToastOfError = () => {
    setError(null);
  };

  const onSubmit = async (data) => {
    const appData = value?.applicationData || value || {};
    const isWater =
      appData?.water === true ||
      appData?.service?.toLowerCase() === "water" ||
      appData?.connectionNo?.includes("WS") ||
      appData?.applicationNo?.includes("WS") ||
      value?.connectionNo?.includes("WS") ||
      value?.serviceType?.toUpperCase() === "WATER" ||
      value?.serviceType?.toUpperCase() === "WS" ||
      appData?.additionalDetails?.serviceType?.code === "WATER" ||
      !appData?.connectionNo?.includes("SW");

    const serviceType = isWater ? "WATER" : "SEWERAGE";
    const payload = await createPayloadOfWSDisconnection(data, { applicationData: appData }, serviceType);
    if (payload?.WaterConnection?.water) {
      if (waterMutation) {
        setIsEnableLoader(true);
        await waterMutation(payload, {
          onError: (error, variables) => {
            setIsEnableLoader(false);
            setError({ key: "error", message: error?.response?.data?.Errors?.[0]?.message || "WS_DISCONNECTION_SUBMIT_FAILED" });
            setTimeout(closeToastOfError, 5000);
          },
          onSuccess: async (data, variables) => {
            let response = await updatePayloadOfWSDisconnection(data?.WaterConnection?.[0], "WATER");
            let waterConnectionUpdate = { WaterConnection: response };
            waterConnectionUpdate = { ...waterConnectionUpdate, disconnectRequest: true };
            await new Promise((resolve) => setTimeout(resolve, 5000));
            await waterUpdateMutation(waterConnectionUpdate, {
              onError: (error, variables) => {
                setIsEnableLoader(false);
                setError({ key: "error", message: error?.response?.data?.Errors?.[0]?.message || "WS_DISCONNECTION_SUBMIT_FAILED" });
                setTimeout(closeToastOfError, 5000);
              },
              onSuccess: (data, variables) => {
                Digit.SessionStorage.set("WS_DISCONNECTION", { ...value, DisconnectionResponse: data?.WaterConnection?.[0] });
                navigate(`/digit-ui/citizen/ws/disconnect-acknowledge`);
              },
            });
          },
        });
      }
    } else if (payload?.SewerageConnection?.sewerage) {
      if (sewerageMutation) {
        setIsEnableLoader(true);
        await sewerageMutation(payload, {
          onError: (error, variables) => {
            setIsEnableLoader(false);
            setError({ key: "error", message: error?.response?.data?.Errors?.[0]?.message || "WS_DISCONNECTION_SUBMIT_FAILED" });
            setTimeout(closeToastOfError, 5000);
          },
          onSuccess: async (data, variables) => {
            let response = await updatePayloadOfWSDisconnection(data?.SewerageConnections?.[0], "SEWERAGE");
            let sewerageConnectionUpdate = { SewerageConnection: response };
            sewerageConnectionUpdate = { ...sewerageConnectionUpdate, disconnectRequest: true };
            await new Promise((resolve) => setTimeout(resolve, 5000));
            await sewerageUpdateMutation(sewerageConnectionUpdate, {
              onError: (error, variables) => {
                setIsEnableLoader(false);
                setError({ key: "error", message: error?.response?.data?.Errors?.[0]?.message || "WS_DISCONNECTION_SUBMIT_FAILED" });
                setTimeout(closeToastOfError, 5000);
              },
              onSuccess: (data, variables) => {
                Digit.SessionStorage.set("WS_DISCONNECTION", { ...value, DisconnectionResponse: data?.SewerageConnections?.[0] });
                navigate(`/digit-ui/citizen/ws/disconnect-acknowledge`);
              },
            });
          },
        });
      }
    }
  };

  if (isEnableLoader) {
    return <Loader />;
  }

  return (
    <React.Fragment>
      <div className="employee-form-section-wrapper">
        {/* <DisconnectTimeline currentStep={3} /> */}
        <div style={{ width: "100%" }}>
          {/* <Header styles={{ fontSize: "32px" }}>{t("WS_COMMON_SUMMARY")}</Header> */}
          <Card>
            <CardHeader styles={{ fontSize: "28px" }}>{t("WS_DISCONNECTION_APPLICATION_DETAILS")}</CardHeader>
            <LinkButton
              label={<EditIcon style={{ marginTop: "-20px", float: "right", position: "relative", bottom: "32px" }} />}
              style={{ width: "100px", display: "inline" }}
              onClick={() => routeTo(`${routeLink}/application-form`)}
            />
            <StatusTable>
              <Row className="border-none" label={t("WS_DISCONNECTION_K_NUMBER", "K Number")} text={value.connectionNo} />
              <Row className="border-none" label={t("WS_DISCONNECTION_TYPE")} text={t(value.WSDisconnectionForm.type.value.i18nKey)} />
              {value.WSDisconnectionForm.type.value.code === "Temporary" ? (
                <Row className="border-none" label={t("WS_DISCONNECTION_PERIOD", "Requested period (in months)")} text={value.WSDisconnectionForm.requestedPeriodMonths} />
              ) : (
                <Row
                  className="border-none"
                  label={t("WS_DISCONNECTION_PROPOSED_DATE")}
                  text={convertEpochToDate(convertDateToEpoch(value.WSDisconnectionForm.date))}
                />
              )}
              <Row className="border-none" label={t("WS_DISCONNECTION_REASON")} text={t(value.WSDisconnectionForm.reason.value.i18nKey)} />
            </StatusTable>

            <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", gridColumn: "1 / -1" }}>
              <SubmitBar label={t("CS_COMMON_SUBMIT")} onSubmit={() => onSubmit(value?.WSDisconnectionForm)} />
            </div>
            {error && <Toast error={error?.key === "error"} label={t(error?.message)} onClose={closeToastOfError} />}
          </Card>
        </div>
      </div>
    </React.Fragment>
  );
};
export default CheckPage;
