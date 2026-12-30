import React, { useState, useRef } from "react";
import { Card, CardText, SubmitBar, TextInput, Toast, Modal, CloseSvg } from "@djb25/digit-ui-react-components";
import { useNavigate } from "react-router-dom";

const RMS_PAYMENT_URL = process.env.REACT_APP_DJB_RMS_PAYMENT_URL || "https://djb.gov.in/DJBRMSPortal/portal/payOnline.html";

const RMS_DUE_BLOCK_MESSAGE = "Your mutation request cannot be submitted because there are pending dues on this connection. Please pay the dues and apply again after 24 hours.";
const RMS_NO_DUES_WAIT_MESSAGE =
  "Your mutation request has been received and your data is being verified. Please check again after 24 hours.";

const Heading = (props) => {
  return <h1 className="heading-m">{props.label}</h1>;
};

const CloseBtn = (props) => {
  return (
    <div className="icon-bg-secondary" onClick={props.onClick} style={{ cursor: "pointer" }}>
      <CloseSvg />
    </div>
  );
};

const Step1_SearchConnection = ({ t, defaultKNumber, onNext, isEditFlow }) => {
  const navigate = useNavigate();
  const kNumberInputRef = useRef(null);
  const [kNumber, setKNumber] = useState(defaultKNumber || "");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("Proceeding...");
  const [showToast, setShowToast] = useState(null);
  const [showDuesModal, setShowDuesModal] = useState(false);
  const [duesInfo, setDuesInfo] = useState(null);

  const handleKNumberChange = (e) => {
    setKNumber(e.target.value);
    if (duesInfo) setDuesInfo(null);
    if (showDuesModal) setShowDuesModal(false);
  };

  const handleChangeKNumber = () => {
    setShowDuesModal(false);
    setDuesInfo(null);
    setKNumber("");
    setTimeout(() => {
      if (kNumberInputRef.current && typeof kNumberInputRef.current.focus === "function") {
        kNumberInputRef.current.focus();
      }
    }, 0);
  };

  const handlePaymentRedirect = () => {
    if (!duesInfo) return;

    if (duesInfo.source === "RMS") {
      const basePaymentUrl = duesInfo.paymentRedirectUrl || RMS_PAYMENT_URL;
      if (basePaymentUrl) {
        const targetUrl = basePaymentUrl.includes("{kNumber}")
          ? basePaymentUrl.replace("{kNumber}", encodeURIComponent(duesInfo.connectionNo))
          : basePaymentUrl;
        setShowDuesModal(false);
        window.location.href = targetUrl;
        return;
      }
    }

    const isEmployee = window.location.href.includes("/employee");
    const payPath = isEmployee
      ? `/digit-ui/employee/payment/collect/${duesInfo.businessService}/${encodeURIComponent(duesInfo.connectionNo)}/${duesInfo.tenantId}?tenantId=${duesInfo.tenantId}&ISWSCON`
      : `/digit-ui/citizen/payment/collect/${duesInfo.businessService}/${encodeURIComponent(duesInfo.connectionNo)}/${duesInfo.tenantId}?consumerCode=${encodeURIComponent(duesInfo.connectionNo)}&tenantId=${duesInfo.tenantId}&workflow=WNS`;
    setShowDuesModal(false);
    navigate(payPath);
  };

  const handleSendOtp = async () => {
    const trimmedKNo = String(kNumber || "").trim();
    if (!trimmedKNo) {
      setShowToast({ key: "warning", message: "Please enter K Number / Connection ID" });
      return;
    }

    setDuesInfo(null);
    setShowDuesModal(false);
    setIsLoading(true);
    setLoadingLabel("Proceeding...");

    try {
      const tenantId = Digit.ULBService.getCurrentTenantId() || "dl";
      const params = { connectionNumber: trimmedKNo, isConnectionSearch: true };

      // 1. Check UPYOG DB first (Water -> Sewerage)
      let detectedServiceType = "WATER";
      const wsResponse = await Digit.WSService.search({ tenantId, filters: params, businessService: "WS" }).catch(() => null);
      let connection = wsResponse?.WaterConnection?.find((c) => c.applicationStatus === "CONNECTION_ACTIVATED");

      if (!connection) {
        const swResponse = await Digit.WSService.search({ tenantId, filters: params, businessService: "SW" }).catch(() => null);
        connection = swResponse?.SewerageConnections?.find((c) => c.applicationStatus === "CONNECTION_ACTIVATED");
        if (connection) detectedServiceType = "SEWERAGE";
      }

      // 2. Fallback to backend DJB RMS wrapper API (/ws-services/wc/rms/kno/_validate) if not found in UPYOG DB
      if (!connection) {
        setLoadingLabel("Validating KNO...");
        let rmsRes = null;
        try {
          rmsRes = await Digit.WSService.validateRmsKno(trimmedKNo, tenantId);
        } catch (rmsErr) {
          console.error("RMS ValidateKNO error:", rmsErr);
          setIsLoading(false);
          const backendMsg = rmsErr?.response?.data?.Errors?.[0]?.message;
          const status = rmsErr?.response?.status || rmsErr?.status;
          const msg =
            backendMsg ||
            (status === 401 || status === 403
              ? "Authentication failed while validating K Number. Please login again."
              : status
                ? `Unable to verify connection from RMS (HTTP ${status}). Please try again later.`
                : "Unable to verify connection from RMS right now. Please try again later.");
          setShowToast({ key: "error", message: msg });
          return;
        }

        const rmsStatus = String(rmsRes?.rmsStatus || "").trim().toUpperCase();
        const knoFlag = String(rmsRes?.knoFlag || rmsRes?.KNOFlag || "").trim().toUpperCase();
        const nonPaymentFlag = String(rmsRes?.nonPaymentFlag || rmsRes?.kNoFlagForNonPayment || "").trim().toUpperCase();
        const isValidRmsKno = rmsRes?.validKno === true || knoFlag === "VALID";
        const resolvedKNo = String(rmsRes?.oldKno || trimmedKNo).trim();

        if (!isValidRmsKno || rmsStatus === "INVALID_KNO") {
          setIsLoading(false);
          setShowToast({ key: "error", message: rmsRes?.message || "Active connection not found for the given K Number" });
          return;
        }

        if (rmsStatus === "PENDING_DUE" || rmsRes?.hasPendingDue === true || nonPaymentFlag === "INVALIDFORNONPAYMENT") {
          setIsLoading(false);
          setDuesInfo({
            source: "RMS",
            status: "DUES_PENDING",
            connectionNo: resolvedKNo,
            tenantId,
            businessService: "WS",
            amount: null,
            paymentRedirectUrl: rmsRes?.paymentRedirectUrl || RMS_PAYMENT_URL,
            message: RMS_DUE_BLOCK_MESSAGE,
          });
          setShowDuesModal(true);
          return;
        }

        if (rmsStatus === "VALID_NO_DUE" || nonPaymentFlag === "VALIDFORNONPAYMENT") {
          // Valid no-due legacy RMS KNO is persisted server-side by /ws-services/wc/rms/kno/_validate.
          setIsLoading(false);
          setDuesInfo({
            source: "RMS",
            status: "NO_DUES_WAIT_24H",
            connectionNo: resolvedKNo,
            tenantId,
            businessService: "WS",
            amount: null,
            message: RMS_NO_DUES_WAIT_MESSAGE,
          });
          setShowDuesModal(true);
          return;
        }

        setIsLoading(false);
        setShowToast({
          key: "error",
          message: rmsRes?.message || "Unable to determine payment due status for this K Number. Please try again later.",
        });
        return;
      }

      // Check for in-progress workflow applications (Water service only)
      if (detectedServiceType === "WATER") {
        const allConnections = wsResponse?.WaterConnection || [];
        const terminalStatuses = [
          "CONNECTION_ACTIVATED",
          "APPROVED",
          "REJECTED",
          "DISAPPROVED",
          "CANCELLED",
          "TERMINATED",
          "DISCONNECTION_EXECUTED",
          "CONNECTION_DISCONNECTED",
        ];

        // 1. Fast check: find any application for this connection that is currently in-progress
        const pendingStatusApp = allConnections.find(
          (c) => c.applicationNo && c.applicationStatus && !terminalStatuses.includes(c.applicationStatus),
        );

        if (pendingStatusApp) {
          setIsLoading(false);
          setShowToast({
            key: "error",
            message: `Application (${pendingStatusApp.applicationNo}) already exists in Workflow for Connection No. ${connection?.connectionNo || trimmedKNo}. Cannot modify connection.`,
          });
          return;
        }

        // 2. Comprehensive check: query Workflow service ONLY for non-terminal applications
        // Applications that are already CONNECTION_ACTIVATED or terminal are never in-progress
        const appsToCheck = allConnections
          .filter((c) => c.applicationNo && !terminalStatuses.includes(c.applicationStatus))
          .map((c) => c.applicationNo);

        if (appsToCheck.length > 0 && Digit?.WorkflowService?.getByBusinessId) {
          try {
            // Pass history = false so workflow service returns only the latest process instance
            const wfRes = await Digit.WorkflowService.getByBusinessId(connection?.tenantId || tenantId, appsToCheck.join(","), {}, false);

            // Group by businessId to check ONLY the latest process instance per application
            const latestProcessMap = {};
            (wfRes?.ProcessInstances || []).forEach((pi) => {
              if (pi?.businessId) {
                const existing = latestProcessMap[pi.businessId];
                if (!existing || (pi.auditDetails?.lastModifiedTime || 0) > (existing.auditDetails?.lastModifiedTime || 0)) {
                  latestProcessMap[pi.businessId] = pi;
                }
              }
            });

            const activeProcess = Object.values(latestProcessMap).find(
              (pi) =>
                pi?.state &&
                !pi.state.isTerminateState &&
                !terminalStatuses.includes(pi.state.state) &&
                !terminalStatuses.includes(pi.state.applicationStatus),
            );

            if (activeProcess) {
              setIsLoading(false);
              setShowToast({
                key: "error",
                message: `Application (${activeProcess.businessId}) already exists in Workflow for Connection No. ${connection?.connectionNo || trimmedKNo}. Cannot modify connection.`,
              });
              return;
            }
          } catch (wfErr) {
            console.error("Workflow check error:", wfErr);
          }
        }
      }

      const fetchedMobileNumber = connection?.connectionHolders?.[0]?.mobileNumber || connection?.mobileNumber;

      if (!fetchedMobileNumber || fetchedMobileNumber.length !== 10) {
        setIsLoading(false);
        setShowToast({ key: "error", message: "No valid registered mobile number found for this connection" });
        return;
      }

      // Check for pending dues on the connection before allowing mutation
      const connNo = connection?.connectionNo || trimmedKNo;
      const connTenantId = connection?.tenantId || tenantId;
      const bService = detectedServiceType === "SEWERAGE" ? "SW" : "WS";
      try {
        const billRes = await Digit.PaymentService.fetchBill(connTenantId, {
          consumerCode: connNo,
          businessService: bService,
        });
        const dueAmount = Number(billRes?.Bill?.[0]?.totalAmount || 0);
        if (dueAmount > 0) {
          setIsLoading(false);
          setDuesInfo({
            connectionNo: connNo,
            tenantId: connTenantId,
            businessService: bService,
            amount: dueAmount,
          });
          setShowDuesModal(true);
          return;
        }
      } catch (billErr) {
        console.warn("Bill fetch check skipped or no pending bill:", billErr);
      }

      setIsLoading(false);
      onNext({ kNumber, mobileNumber: fetchedMobileNumber, serviceType: detectedServiceType, activeConnection: connection });
    } catch (err) {
      setIsLoading(false);
      setShowToast({ key: "error", message: err?.response?.data?.Errors?.[0]?.message || "Failed to search connection" });
    }
  };

  const isMobileView = window.innerWidth < 768;
  const isRmsDues = duesInfo?.source === "RMS" && duesInfo?.status === "DUES_PENDING";
  const isRmsNoDues = duesInfo?.source === "RMS" && duesInfo?.status === "NO_DUES_WAIT_24H";

  return (
    <Card style={{ marginBottom: "20px", padding: isMobileView ? "16px" : "24px" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "8px" }}>
        <h2 style={{ fontSize: isMobileView ? "17px" : "20px", fontWeight: "700", margin: 0, color: "#0b0c0c" }}>1. Connection Authentication</h2>
      </div>
      <CardText style={{ fontSize: isMobileView ? "13px" : "14px", color: "#505a5f", marginBottom: "16px" }}>
        {isEditFlow
          ? "Please verify the K Number to proceed with the mutation edit."
          : "Enter your K Number to proceed with the mutation application."}
      </CardText>

      <div
        style={{
          marginBottom: duesInfo ? "20px" : "8px",
          padding: isMobileView ? "16px" : "20px",
          backgroundColor: "#f8fafc",
          borderRadius: "8px",
          border: "1px solid #e2e8f0",
          borderLeft: "4px solid #00497e",
        }}
      >
        <div
          style={{ marginBottom: "20px" }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !isLoading) {
              e.preventDefault();
              handleSendOtp();
            }
          }}
        >
          <div style={{ fontWeight: "700", marginBottom: "8px", fontSize: isMobileView ? "14px" : "15px", color: "#1e293b" }}>
            K Number / Connection ID *
          </div>
          <TextInput
            inputRef={kNumberInputRef}
            value={kNumber}
            onChange={handleKNumberChange}
            placeholder="Enter K Number"
            style={{ width: "100%", marginBottom: "6px" }}
            disabled={isEditFlow}
          />
          <div style={{ fontSize: "12px", color: "#64748b" }}>Supports both new connections and existing DJB RMS K Numbers.</div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: isMobileView ? "column" : "row",
            justifyContent: "flex-end",
            alignItems: isMobileView ? "stretch" : "center",
            gap: "12px",
            paddingTop: "12px",
            borderTop: "1px solid #e2e8f0",
          }}
        >
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={isLoading}
            style={{
              padding: isMobileView ? "12px 16px" : "10px 24px",
              backgroundColor: "#00497e",
              color: "#ffffff",
              border: "none",
              borderRadius: "4px",
              cursor: isLoading ? "not-allowed" : "pointer",
              fontWeight: "700",
              opacity: isLoading ? 0.75 : 1,
              width: isMobileView ? "100%" : "auto",
              minWidth: isMobileView ? "100%" : "160px",
              height: "40px",
              fontSize: "14px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
            }}
          >
            {isLoading ? loadingLabel : "Proceed →"}
          </button>
        </div>
      </div>

      {/* Persistent Inline Dues Blocked Alert (RMS only; remains visible even if modal is closed) */}
      {isRmsDues && (
        <div
          role="alert"
          style={{
            padding: isMobileView ? "16px" : "20px",
            backgroundColor: "#fff5f5",
            border: "1px solid #f5c2c7",
            borderLeft: "4px solid #dc2626",
            borderRadius: "8px",
            marginBottom: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: "#fee2e2",
                  color: "#b91c1c",
                  fontWeight: "700",
                  fontSize: "15px",
                  flexShrink: 0,
                }}
              >
                !
              </span>
              <div>
                <div style={{ fontSize: isMobileView ? "15px" : "16px", fontWeight: "700", color: "#991b1b" }}>
                  Pending Dues Found — Mutation Blocked
                </div>
                <div style={{ fontSize: "12px", color: "#7f1d1d", marginTop: "2px" }}>
                  Clear all outstanding dues before proceeding with this connection.
                </div>
              </div>
            </div>
            <span
              style={{
                backgroundColor: "#fee2e2",
                color: "#991b1b",
                border: "1px solid #fca5a5",
                borderRadius: "999px",
                padding: "4px 10px",
                fontSize: "11px",
                fontWeight: "700",
                letterSpacing: "0.03em",
                textTransform: "uppercase",
              }}
            >
              Dues Pending
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobileView ? "1fr 1fr" : "repeat(auto-fit, minmax(150px, 1fr))",
              gap: "12px",
              padding: "12px 14px",
              backgroundColor: "#ffffff",
              borderRadius: "6px",
              border: "1px solid #fecaca",
              marginBottom: "14px",
            }}
          >
            <div>
              <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600", marginBottom: "2px" }}>K Number</div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", wordBreak: "break-all" }}>{duesInfo.connectionNo}</div>
            </div>
            <div>
              <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600", marginBottom: "2px" }}>Record Source</div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a" }}>{isRmsDues ? "Existing Old System" : "UPYOG Database"}</div>
            </div>
            {duesInfo.amount !== null && duesInfo.amount !== undefined && (
              <div>
                <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600", marginBottom: "2px" }}>
                  {t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL")}
                </div>
                <div style={{ fontSize: "14px", fontWeight: "700", color: "#b91c1c" }}>₹{Number(duesInfo.amount).toFixed(2)}</div>
              </div>
            )}
            <div>
              <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600", marginBottom: "2px" }}>Status</div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#b91c1c" }}>Pending Dues</div>
            </div>
          </div>

          <div
            style={{
              padding: "12px 14px",
              backgroundColor: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: "6px",
              color: "#92400e",
              fontSize: isMobileView ? "13px" : "14px",
              fontWeight: "600",
              lineHeight: "1.5",
              marginBottom: "16px",
            }}
          >
            {duesInfo.message}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: isMobileView ? "column" : "row",
              justifyContent: "flex-end",
              gap: "10px",
            }}
          >
            <button
              type="button"
              onClick={handleChangeKNumber}
              style={{
                padding: "9px 18px",
                backgroundColor: "#ffffff",
                color: "#00497e",
                border: "1px solid #00497e",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: "600",
                fontSize: "14px",
                width: isMobileView ? "100%" : "auto",
              }}
            >
              Change K Number
            </button>
            <button
              type="button"
              onClick={handlePaymentRedirect}
              style={{
                padding: "9px 20px",
                backgroundColor: "#00497e",
                color: "#ffffff",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: "700",
                fontSize: "14px",
                width: isMobileView ? "100%" : "auto",
              }}
            >
              {isRmsDues ? "Check Due Details & Pay" : t("COMMON_MAKE_PAYMENT")}
            </button>
          </div>
        </div>
      )}

      {/* Persistent Inline No-Dues / 24-Hour Migration Notice (RMS only) */}
      {isRmsNoDues && (
        <div
          role="status"
          style={{
            padding: isMobileView ? "16px" : "20px",
            backgroundColor: "#f0f9ff",
            border: "1px solid #bae6fd",
            borderLeft: "4px solid #00497e",
            borderRadius: "8px",
            marginBottom: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: "#dcfce7",
                  color: "#15803d",
                  fontWeight: "700",
                  fontSize: "15px",
                  flexShrink: 0,
                }}
              >
                ✓
              </span>
              <div>
                <div style={{ fontSize: isMobileView ? "15px" : "16px", fontWeight: "700", color: "#00497e" }}>
                  No Pending Dues — Apply After 24 Hours
                </div>
                <div style={{ fontSize: "12px", color: "#334155", marginTop: "2px" }}>
                  We are currently moving the old connection data to the new system. This process is still going on.
                </div>
              </div>
            </div>
            <span
              style={{
                backgroundColor: "#dcfce7",
                color: "#166534",
                border: "1px solid #86efac",
                borderRadius: "999px",
                padding: "4px 10px",
                fontSize: "11px",
                fontWeight: "700",
                letterSpacing: "0.03em",
                textTransform: "uppercase",
              }}
            >
              No Dues
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobileView ? "1fr 1fr" : "repeat(auto-fit, minmax(150px, 1fr))",
              gap: "12px",
              padding: "12px 14px",
              backgroundColor: "#ffffff",
              borderRadius: "6px",
              border: "1px solid #bae6fd",
              marginBottom: "14px",
            }}
          >
            <div>
              <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600", marginBottom: "2px" }}>K Number</div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", wordBreak: "break-all" }}>{duesInfo.connectionNo}</div>
            </div>
            <div>
              <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600", marginBottom: "2px" }}>Record Source</div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a" }}>Existing Old System</div>
            </div>
            <div>
              <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600", marginBottom: "2px" }}>Status</div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#15803d" }}>No Pending Dues</div>
            </div>
          </div>

          <div
            style={{
              padding: "12px 14px",
              backgroundColor: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: "6px",
              color: "#1e3a8a",
              fontSize: isMobileView ? "13px" : "14px",
              fontWeight: "600",
              lineHeight: "1.5",
              marginBottom: "16px",
            }}
          >
            {duesInfo.message}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={handleChangeKNumber}
              style={{
                padding: "9px 20px",
                backgroundColor: "#00497e",
                color: "#ffffff",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: "700",
                fontSize: "14px",
                width: isMobileView ? "100%" : "auto",
              }}
            >
              Change K Number
            </button>
          </div>
        </div>
      )}

      {
        showDuesModal && duesInfo ? (
          isRmsNoDues ? (
            <Modal
              open={showDuesModal}
              headerBarMain={<Heading label="Apply After 24 Hours" />}
              headerBarEnd={<CloseBtn onClick={() => setShowDuesModal(false)} />}
              center
              formId="modal-action"
              actionSingleLabel="Change K Number"
              hideSubmit={true}
              actionSingleSubmit={handleChangeKNumber}
              popupStyles={!isMobileView ? { width: "540px", maxWidth: "92vw" } : { width: "95vw" }}
              style={{ minHeight: "42px", height: "auto", width: "auto", paddingLeft: "18px", paddingRight: "18px" }}
              popupModuleMianStyles={{ padding: isMobileView ? "12px" : "20px" }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div
                  style={{
                    padding: "12px 14px",
                    backgroundColor: "#f0f9ff",
                    border: "1px solid #bae6fd",
                    borderLeft: "4px solid #00497e",
                    borderRadius: "6px",
                    color: "#0c4a6e",
                    fontSize: "14px",
                    fontWeight: "600",
                    lineHeight: "1.5",
                  }}
                >
                  {duesInfo.message}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "12px",
                    padding: "12px 14px",
                    backgroundColor: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "6px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>K Number</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>{duesInfo.connectionNo}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>Record Source</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>Existing Old System</div>
                  </div>
                </div>
              </div>
            </Modal>
          ) : isRmsDues ? (
            <Modal
              open={showDuesModal}
              headerBarMain={<Heading label="Pending Dues Found" />}
              headerBarEnd={<CloseBtn onClick={() => setShowDuesModal(false)} />}
              center
              formId="modal-action"
              actionSingleLabel="Check Due Details & Pay"
              hideSubmit={true}
              actionSingleSubmit={handlePaymentRedirect}
              popupStyles={!isMobileView ? { width: "540px", maxWidth: "92vw" } : { width: "95vw" }}
              style={{ minHeight: "42px", height: "auto", width: "auto", paddingLeft: "18px", paddingRight: "18px" }}
              popupModuleMianStyles={{ padding: isMobileView ? "12px" : "20px" }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div
                  style={{
                    padding: "12px 14px",
                    backgroundColor: "#fff5f5",
                    border: "1px solid #fecaca",
                    borderLeft: "4px solid #dc2626",
                    borderRadius: "6px",
                    color: "#991b1b",
                    fontSize: "14px",
                    fontWeight: "600",
                    lineHeight: "1.5",
                  }}
                >
                  {duesInfo.message}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "12px",
                    padding: "12px 14px",
                    backgroundColor: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "6px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>K Number</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>{duesInfo.connectionNo}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>Record Source</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>Existing Old System</div>
                  </div>
                </div>
              </div>
            </Modal>
          ) : (
            <Modal
              open={showDuesModal}
              headerBarMain={<Heading label={t("WS_PENDING_DUES_LABEL")} />}
              headerBarEnd={<CloseBtn onClick={() => setShowDuesModal(false)} />}
              center
              formId="modal-action"
              actionSingleLabel={t("COMMON_MAKE_PAYMENT")}
              hideSubmit={true}
              actionSingleSubmit={() => {
                const isEmployee = window.location.href.includes("/employee");
                const payPath = isEmployee
                  ? `/digit-ui/employee/payment/collect/${duesInfo.businessService}/${encodeURIComponent(duesInfo.connectionNo)}/${duesInfo.tenantId}?tenantId=${duesInfo.tenantId}&ISWSCON`
                  : `/digit-ui/citizen/payment/collect/${duesInfo.businessService}/${encodeURIComponent(duesInfo.connectionNo)}/${duesInfo.tenantId}?consumerCode=${encodeURIComponent(duesInfo.connectionNo)}&tenantId=${duesInfo.tenantId}&workflow=WNS`;
                setShowDuesModal(false);
                navigate(payPath);
              }}
              popupStyles={isMobileView ? { width: "720px" } : {}}
              style={
                !isMobileView
                  ? { minHeight: "45px", height: "auto", width: "107px", paddingLeft: "0px", paddingRight: "0px" }
                  : { minHeight: "45px", height: "auto", width: "44%" }
              }
              popupModuleMianStyles={isMobileView ? { paddingLeft: "5px" } : {}}
            >
              <div className="modal-header-ws">
                {t("WS_CLEAR_DUES_MUTATION_SUB_HEADER_LABEL", "Please clear the pending dues before proceeding with the mutation application.")}
              </div>
              <div className="modal-body-ws">
                <span>
                  {t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL")}: ₹{Number(duesInfo.amount).toFixed(2)}
                </span>
              </div>
            </Modal>
          )
        ) : null
      }

      {
        showToast && (
          <Toast
            error={showToast.key === "error"}
            warning={showToast.key === "warning"}
            label={showToast.message}
            onClose={() => setShowToast(null)}
            isDleteBtn={true}
          />
        )
      }
    </Card >
  );
};

export default Step1_SearchConnection;
