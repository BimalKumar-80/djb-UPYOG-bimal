import React, { useRef, useState } from "react";
import { Card, CardText, TextInput, Toast } from "@djb25/digit-ui-react-components";
import { useNavigate, useLocation } from "react-router-dom";

const WSDisconnectionKNumber = ({ userType, flow = "disconnection" }) => {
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
  const isMobileView = window.innerWidth < 768;

  const handleProceed = async () => {
    if (searchInProgress.current) return;
    searchInProgress.current = true;

    const connectionNumber = kNumber || connectionNumberFromQuery || stored?.applicationData?.connectionNo || stored?.connectionNo || "";
    const trimmed = connectionNumber.trim();
    if (!trimmed) {
      searchInProgress.current = false;
      setShowToast({ key: "warning", message: "Please enter K Number / Connection ID" });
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
          message: isReconnection ? "Disconnected connection not found for the given K Number" : "Active connection not found for the given K Number",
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
        setShowToast({ key: "error", message: "No valid registered mobile number found for this connection" });
        return;
      }

      const userType = Digit.UserService.getType().toUpperCase();
      const payload = {
        otp: {
          mobileNumber: fetchedMobileNumber,
          tenantId: "dl",
          type: "register",
          userType: Digit.UserService.getType().toUpperCase(),
        },
      };

      await Digit.UserService.sendOtp(payload, "dl");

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
      setShowToast({ key: "error", message: err?.response?.data?.Errors?.[0]?.message || "Failed to search connection" });
    } finally {
      searchInProgress.current = false;
    }
  };

  return (
    <div>
      <Card style={{ marginBottom: "20px", padding: isMobileView ? "12px" : "24px" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", marginBottom: "8px", gap: "10px" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "50%",
              backgroundColor: "#1f5fa8",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "bold",
              fontSize: "16px",
              flexShrink: 0,
            }}
          >
            1
          </div>
          <h2 style={{ fontSize: isMobileView ? "16px" : "20px", fontWeight: "700", margin: 0, color: "#0B0C0C" }}>Connection Authentication</h2>
        </div>

        <CardText style={{ fontSize: isMobileView ? "13px" : "14px", marginBottom: "20px", color: "#6C6C6C" }}>
          Please enter your K Number to verify and proceed with the {isReconnection ? "reconnection" : "disconnection"} application.
        </CardText>

        {/* Input Panel */}
        <div
          style={{
            padding: isMobileView ? "14px" : "20px",
            backgroundColor: "#f9f9f9",
            borderRadius: "8px",
            borderLeft: "4px solid #1f5fa8",
            marginBottom: "8px",
          }}
        >
          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontWeight: "600", marginBottom: "8px", fontSize: isMobileView ? "13px" : "14px", color: "#0B0C0C" }}>
              K Number / Connection ID <span style={{ color: "#d4351c" }}>*</span>
            </div>
            <TextInput
              value={kNumber}
              disabled={isFromConnectionDetails}
              onChange={(e) => setKNumber(e.target.value)}
              placeholder="Enter K Number (e.g. WS/105/2020/0001)"
              style={{ width: "100%" }}
            />
          </div>

          <div style={{ display: "flex", justifyContent: isMobileView ? "stretch" : "flex-end" }}>
            <button
              onClick={handleProceed}
              disabled={isLoading}
              style={{
                padding: isMobileView ? "12px 16px" : "10px 28px",
                backgroundColor: isLoading ? "#6C6C6C" : "#1f5fa8",
                color: "#fff",
                border: "none",
                borderRadius: "4px",
                cursor: isLoading ? "not-allowed" : "pointer",
                fontWeight: "bold",
                fontSize: isMobileView ? "14px" : "15px",
                width: isMobileView ? "100%" : "auto",
                transition: "background-color 0.2s",
              }}
            >
              {isLoading ? "Searching..." : "Proceed \u2192"}
            </button>
          </div>
        </div>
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
    </div>
  );
};

export default WSDisconnectionKNumber;
