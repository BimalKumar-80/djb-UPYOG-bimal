import React, { useState } from "react";
import { Card, CardText, SubmitBar, TextInput, Toast, Modal, CloseSvg } from "@djb25/digit-ui-react-components";
import { useHistory } from "react-router-dom";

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
  const history = useHistory();
  const [kNumber, setKNumber] = useState(defaultKNumber || "");
  const [isLoading, setIsLoading] = useState(false);
  const [isConsenting, setIsConsenting] = useState(false);
  const [showToast, setShowToast] = useState(null);
  const [showDuesModal, setShowDuesModal] = useState(false);
  const [duesInfo, setDuesInfo] = useState(null);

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
        setShowToast({ key: "error", message: "No redirect URL returned from DigiLocker API" });
      }
    } catch (err) {
      setShowToast({
        key: "error",
        message: err?.response?.data?.Errors?.[0]?.message || err?.message || "Error fetching DigiLocker authorization URL",
      });
    } finally {
      setIsConsenting(false);
    }
  };

  const handleSendOtp = async () => {
    if (!kNumber) {
      setShowToast({ key: "warning", message: "Please enter K Number / Connection ID" });
      return;
    }
    setIsLoading(true);
    try {
      const tenantId = Digit.ULBService.getCurrentTenantId() || "dl";
      const params = { connectionNumber: kNumber, isConnectionSearch: true };

      let detectedServiceType = "WATER";
      const wsResponse = await Digit.WSService.search({ tenantId, filters: params, businessService: "WS" }).catch(() => null);
      if (wsResponse?.WaterConnection?.some((c) => c.applicationStatus === "DISCONNECTION_EXECUTED")) {
        setIsLoading(false);
        setShowToast({ key: "error", message: "This connection is deactivated. Please try with another one" });
        return;
      }
      let connection = wsResponse?.WaterConnection?.find(c => c.applicationStatus === 'CONNECTION_ACTIVATED');

      if (!connection) {
        const swResponse = await Digit.WSService.search({ tenantId, filters: params, businessService: "SW" }).catch(() => null);
        if (swResponse?.SewerageConnections?.some((c) => c.applicationStatus === "DISCONNECTION_EXECUTED")) {
          setIsLoading(false);
          setShowToast({ key: "error", message: "This connection is deactivated. Please try with another one" });
          return;
        }
        connection = swResponse?.SewerageConnections?.find(c => c.applicationStatus === 'CONNECTION_ACTIVATED');
        if (connection) detectedServiceType = "SEWERAGE";
      }

      if (!connection) {
        setIsLoading(false);
        setShowToast({ key: "error", message: "Active connection not found for the given K Number" });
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
          "CONNECTION_DISCONNECTED"
        ];

        // 1. Fast check: find any application for this connection that is currently in-progress
        const pendingStatusApp = allConnections.find(
          c => c.applicationNo && c.applicationStatus && !terminalStatuses.includes(c.applicationStatus)
        );

        if (pendingStatusApp) {
          setIsLoading(false);
          setShowToast({
            key: "error",
            message: `Application (${pendingStatusApp.applicationNo}) already exists in Workflow for Connection No. ${connection?.connectionNo || kNumber}. Cannot modify connection.`,
          });
          return;
        }

        // 2. Comprehensive check: query Workflow service ONLY for non-terminal applications
        // Applications that are already CONNECTION_ACTIVATED or terminal are never in-progress
        const appsToCheck = allConnections
          .filter(c => c.applicationNo && !terminalStatuses.includes(c.applicationStatus))
          .map(c => c.applicationNo);

        if (appsToCheck.length > 0 && Digit?.WorkflowService?.getByBusinessId) {
          try {
            // Pass history = false so workflow service returns only the latest process instance
            const wfRes = await Digit.WorkflowService.getByBusinessId(
              connection?.tenantId || tenantId,
              appsToCheck.join(","),
              {},
              false
            );

            // Group by businessId to check ONLY the latest process instance per application
            const latestProcessMap = {};
            (wfRes?.ProcessInstances || []).forEach(pi => {
              if (pi?.businessId) {
                const existing = latestProcessMap[pi.businessId];
                if (!existing || (pi.auditDetails?.lastModifiedTime || 0) > (existing.auditDetails?.lastModifiedTime || 0)) {
                  latestProcessMap[pi.businessId] = pi;
                }
              }
            });

            const activeProcess = Object.values(latestProcessMap).find(
              pi => pi?.state && !pi.state.isTerminateState && !terminalStatuses.includes(pi.state.state) && !terminalStatuses.includes(pi.state.applicationStatus)
            );

            if (activeProcess) {
              setIsLoading(false);
              setShowToast({
                key: "error",
                message: `Application (${activeProcess.businessId}) already exists in Workflow for Connection No. ${connection?.connectionNo || kNumber}. Cannot modify connection.`,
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
      const connNo = connection?.connectionNo || kNumber;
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

  return (
    <Card style={{ marginBottom: "20px", padding: isMobileView ? "12px" : undefined }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
        <span style={{ fontSize: isMobileView ? "20px" : "24px" }}></span>
        <h2 style={{ fontSize: isMobileView ? "16px" : "18px", fontWeight: "700", margin: 0 }}>1. Connection Authentication</h2>
      </div>
      <CardText style={{ fontSize: isMobileView ? "13px" : undefined }}>
        {isEditFlow 
          ? "Please verify the K Number to proceed with the mutation edit." 
          : "Please enter your K Number to proceed with the mutation application."}
      </CardText>

      <div style={{ marginBottom: "24px", marginTop: "16px", padding: isMobileView ? "12px" : "16px", backgroundColor: "#f9f9f9", borderRadius: "8px", borderLeft: "4px solid #00497e" }}>
        <div style={{ marginBottom: "16px" }}>
          <div style={{ fontWeight: "bold", marginBottom: "8px", fontSize: isMobileView ? "14px" : undefined }}>K Number / Connection ID *</div>
          <TextInput
            value={kNumber}
            onChange={(e) => setKNumber(e.target.value)}
            placeholder="Enter K Number"
            style={{ width: "100%" }}
            disabled={isEditFlow}
          />
        </div>
        
        {/* Hide DigiLocker during Edit Flow */}
        {!isEditFlow && (
          <div>
            <SubmitBar
              label={t("WS_LOGIN_WITH_DIGILOCKER") || "Login with DigiLocker"}
              onSubmit={handleDigiLockerConsent}
              disabled={isConsenting}
              submit={true}
            />
          </div>
        )}

        <div style={{ display: "flex", justifyContent: isMobileView ? "center" : "flex-end" }}>
          <button
            onClick={handleSendOtp}
            disabled={isLoading}
            style={{ padding: isMobileView ? "12px 16px" : "10px 20px", backgroundColor: "#00497e", color: "white", border: "none", borderRadius: "4px", cursor: "pointer", fontWeight: "bold", opacity: isLoading ? 0.7 : 1, width: isMobileView ? "100%" : "auto", maxWidth: isMobileView ? "100%" : "200px", fontSize: isMobileView ? "14px" : undefined }}
          >
            {isLoading ? "Proceeding..." : "Proceed →"}
          </button>
        </div>
      </div>
      
      {showDuesModal && duesInfo ? (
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
            history.push(payPath);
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
      ) : null}

      {showToast && <Toast error={showToast.key === "error"} warning={showToast.key === "warning"} label={showToast.message} onClose={() => setShowToast(null)} isDleteBtn={true} />}
    </Card>
  );
};

export default Step1_SearchConnection;
