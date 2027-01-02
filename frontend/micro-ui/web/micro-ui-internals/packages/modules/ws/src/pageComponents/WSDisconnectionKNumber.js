import React, { useRef, useState } from "react";
import { Card, CardHeader, CardLabel, CardText, SubmitBar, TextInput, Toast } from "@djb25/digit-ui-react-components";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getOtpErrorText, sendConsumerOtp } from "../utils";

const WSDisconnectionKNumber = ({ flow = "disconnection" }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const stored = Digit.SessionStorage.get("WS_DISCONNECTION");
  const queryParams = new URLSearchParams(location.search);
  const isFromConnectionDetails = queryParams.get("from") === "connection-details";
  const connectionNumberFromQuery = queryParams.get("connectionNumber") || "";

  const [kNumber, setKNumber] = useState(() => {
    return isFromConnectionDetails ? connectionNumberFromQuery || stored?.applicationData?.connectionNo || stored?.connectionNo || "" : "";
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showToast, setShowToast] = useState(null);
  const searchInProgress = useRef(false);

  const isReconnection = flow === "reconnection";

  const handleProceed = async () => {
    if (searchInProgress.current) return;
    searchInProgress.current = true;

    const connectionNumber = kNumber || connectionNumberFromQuery || stored?.applicationData?.connectionNo || stored?.connectionNo || "";
    const trimmed = connectionNumber.trim();
    if (!trimmed) {
      searchInProgress.current = false;
      setShowToast({ key: "warning", message: t("WS_DISCONNECTION_ENTER_K_NUMBER", "Please enter the K Number") });
      return;
    }

    setIsLoading(true);
    try {
      const currentTenant = Digit.ULBService.getCurrentTenantId();
      const tenantId =
        currentTenant && currentTenant !== "dl" ? currentTenant : Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code || "dl.djb";
      const params = { connectionNumber: trimmed, searchType: "CONNECTION", isConnectionSearch: true };

      const isEligibleConnection = (candidate) => {
        if (isReconnection) {
          return ["DISCONNECTION_EXECUTED", "CONNECTION_DISCONNECTED"].includes(candidate?.applicationStatus) || candidate?.isdisconnection === true;
        }
        return (
          ["CONNECTION_ACTIVATED", "ACTIVE", "Active"].includes(candidate?.applicationStatus) || ["ACTIVE", "Active"].includes(candidate?.status)
        );
      };

      let detectedServiceType = "WATER";
      let wsResponse = await Digit.WSService.search({ tenantId, filters: params, businessService: "WS" }).catch(() => null);
      let waterResponse = wsResponse?.data || wsResponse;
      let connection = waterResponse?.WaterConnection?.find(isEligibleConnection) || (!isReconnection ? waterResponse?.WaterConnection?.[0] : null);

      if (!connection && tenantId !== "dl") {
        wsResponse = await Digit.WSService.search({ tenantId: "dl", filters: params, businessService: "WS" }).catch(() => null);
        waterResponse = wsResponse?.data || wsResponse;
        connection = waterResponse?.WaterConnection?.find(isEligibleConnection) || (!isReconnection ? waterResponse?.WaterConnection?.[0] : null);
      }

      if (!connection) {
        const swResponse = await Digit.WSService.search({ tenantId, filters: params, businessService: "SW" }).catch(() => null);
        const sewerageResponse = swResponse?.data || swResponse;
        connection =
          sewerageResponse?.SewerageConnections?.find(isEligibleConnection) || (!isReconnection ? sewerageResponse?.SewerageConnections?.[0] : null);
        if (connection) {
          detectedServiceType = connection?.connectionNo?.includes("WS") || connection?.water === true ? "WATER" : "SEWERAGE";
        }
      }

      if (!connection) {
        setIsLoading(false);
        setShowToast({
          key: "error",
          message: isReconnection ? t("WS_RECONNECTION_NOT_FOUND", "No disconnected connection was found with this K Number") : t("WS_DISCONNECTION_NOT_FOUND", "No active connection was found with this K Number"),
        });
        return;
      }

      const propertyResponse = connection?.propertyId
        ? await Digit.PTService.search({
            tenantId: connection?.tenantId || tenantId,
            filters: { propertyIds: connection.propertyId },
            auth: true,
          }).catch(() => null)
        : null;
      const property = propertyResponse?.Properties?.[0];
      if (property) connection = { ...connection, property };

      const fetchedMobileNumber = connection?.connectionHolders?.[0]?.mobileNumber || connection?.mobileNumber;

      if (!fetchedMobileNumber || fetchedMobileNumber.length !== 10) {
        setIsLoading(false);
        setShowToast({ key: "error", message: t("WS_DISCONNECTION_NO_MOBILE", "This connection has no valid mobile number. Please contact your Zonal Revenue Office.") });
        return;
      }

      await sendConsumerOtp(fetchedMobileNumber);

      // Persist connection data for the next step
      const existingData = Digit.SessionStorage.get("WS_DISCONNECTION") || {};
      const isWaterConn =
        detectedServiceType === "WATER" ||
        connection?.water === true ||
        connection?.service?.toLowerCase() === "water" ||
        connection?.connectionNo?.includes("WS") ||
        connection?.applicationNo?.includes("WS") ||
        !connection?.connectionNo?.includes("SW");

      const finalServiceType = isWaterConn ? "WATER" : "SEWERAGE";
      connection.serviceType = finalServiceType;
      Digit.SessionStorage.set("WS_DISCONNECTION", {
        ...existingData,
        kNumber: trimmed,
        serviceType: finalServiceType,
        applicationData: connection,
        connectionNo: connection?.connectionNo,
      });

      setIsLoading(false);
      // Navigate to consumer-details
      navigate(location.pathname.replace("k-number", "consumer-details"), { state: { connection } });
    } catch (err) {
      setIsLoading(false);
      setShowToast({ key: "error", message: getOtpErrorText(err, t("WS_DISCONNECTION_SEARCH_FAILED", "We could not search for the connection. Please try again.")) });
    } finally {
      searchInProgress.current = false;
    }
  };

  return (
    <React.Fragment>
      <Card>
        <CardHeader>{t("WS_DISCONNECTION_FIND_HEADER", "Find your connection")}</CardHeader>
        <CardText>{t("WS_DISCONNECTION_FIND_TEXT", "Enter the K Number printed on your water bill. We will send an OTP to the mobile number of the connection.")}</CardText>
        <form
          className="otp-step"
          onSubmit={(e) => {
            e.preventDefault();
            handleProceed();
          }}
        >
          <CardLabel>
            {t("WS_DISCONNECTION_K_NUMBER", "K Number")} <span className="astericColor">*</span>
          </CardLabel>
          <TextInput
            name="kNumber"
            value={kNumber}
            disabled={isFromConnectionDetails}
            onChange={(e) => setKNumber(e.target.value)}
            placeholder={t("WS_DISCONNECTION_K_NUMBER_EXAMPLE", "For example WS/DJB/2026-27/000001")}
          />
          <SubmitBar
            label={isLoading ? t("WS_DISCONNECTION_SEARCHING", "Searching...") : t("WS_DISCONNECTION_PROCEED", "Continue")}
            submit="submit"
            disabled={isLoading}
          />
        </form>
      </Card>

      {showToast && (
        <Toast
          error={showToast.key === "error"}
          warning={showToast.key === "warning"}
          label={showToast.message}
          onClose={() => setShowToast(null)}
          isDleteBtn={true}
        />
      )}
    </React.Fragment>
  );
};

export default WSDisconnectionKNumber;
