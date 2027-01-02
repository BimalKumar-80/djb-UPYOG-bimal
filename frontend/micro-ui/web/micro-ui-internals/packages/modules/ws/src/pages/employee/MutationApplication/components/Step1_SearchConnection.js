import React, { useState, useRef } from "react";
import { Card, CardText, SubmitBar, TextInput, Modal, CloseSvg } from "@djb25/digit-ui-react-components";
import { useNavigate } from "react-router-dom";

const RMS_PAYMENT_URL = process.env.REACT_APP_DJB_RMS_PAYMENT_URL || "https://djb.gov.in/DJBRMSPortal/portal/payOnline.html";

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

const K_NUMBER_FIELD_ID = "mutation-k-number";

const LineIcon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const BillIcon = () => (
  <LineIcon>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6" />
  </LineIcon>
);

const IdentityIcon = () => (
  <LineIcon>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <circle cx="8.5" cy="11" r="2" />
    <path d="M5.5 16c.6-1.6 5.4-1.6 6 0M14.5 10h4M14.5 14h4" />
  </LineIcon>
);

const ProofIcon = () => (
  <LineIcon>
    <path d="M14 3H6v18h12V7z" />
    <path d="M14 3v4h4M9 14l2 2 4-4" />
  </LineIcon>
);

const MobileIcon = () => (
  <LineIcon>
    <rect x="7" y="3" width="10" height="18" rx="2" />
    <path d="M11 18h2" />
  </LineIcon>
);

// What the later steps of this application ask for
const KEEP_READY = [
  { code: "DUES", title: "No pending dues", text: "All bills on the connection must be paid first.", Icon: BillIcon },
  { code: "IDENTITY", title: "Identity proof of the new consumer", text: "The document and its number.", Icon: IdentityIcon },
  {
    code: "PROOF",
    title: "Proof for the name change",
    text: "Sale deed, inheritance papers or will. For inheritance or a will, also the death certificate. For a son or daughter, also the surviving member certificate.",
    Icon: ProofIcon,
  },
  { code: "MOBILE", title: "New consumer's mobile phone", text: "An OTP is sent to this number at the last step.", Icon: MobileIcon },
];

const NoticeDetail = ({ label, value }) => (
  <div>
    <div className="mutation-notice-label">{label}</div>
    <div className="mutation-notice-value">{value}</div>
  </div>
);

const ConnectionNotice = ({ tone, role, title, subtitle, connectionNo, statusText, message, children, t }) => (
  <div className={`mutation-notice ${tone}`} role={role}>
    <div className="mutation-notice-title">{title}</div>
    <div className="mutation-notice-subtitle">{subtitle}</div>
    <div className="mutation-notice-details">
      <NoticeDetail label={t("WS_MUTATION_K_NUMBER", "K Number")} value={connectionNo} />
      <NoticeDetail label={t("WS_MUTATION_RECORD_SOURCE", "Record Source")} value={t("WS_MUTATION_OLD_SYSTEM", "Existing Old System")} />
      <NoticeDetail label={t("WS_MUTATION_STATUS", "Status")} value={statusText} />
    </div>
    <p className="mutation-notice-message">{message}</p>
    <div className="mutation-notice-actions">{children}</div>
  </div>
);

const Step1_SearchConnection = ({ t, defaultKNumber, onNext, isEditFlow }) => {
  const navigate = useNavigate();
  const kNumberInputRef = useRef(null);
  const [kNumber, setKNumber] = useState(defaultKNumber || "");
  const [isLoading, setIsLoading] = useState(false);
  const getInProgressMessage = (applicationNo, connectionNo) =>
    t("WS_MUTATION_IN_PROGRESS", {
      defaultValue: "Application ({APPLICATION}) is already in progress for connection {CONNECTION}. You can apply again after it is complete.",
      application: applicationNo,
      connection: connectionNo,
    });
  const [loadingLabel, setLoadingLabel] = useState(t("WS_MUTATION_PROCEEDING", "Proceeding..."));
  const [message, setMessage] = useState(null);
  const [showDuesModal, setShowDuesModal] = useState(false);
  const [duesInfo, setDuesInfo] = useState(null);

  const handleKNumberChange = (e) => {
    setKNumber(e.target.value);
    if (message) setMessage(null);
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
      setMessage({ key: "warning", message: t("WS_MUTATION_K_NUMBER_REQUIRED", "Please enter the K Number or Connection ID") });
      return;
    }

    setMessage(null);
    setDuesInfo(null);
    setShowDuesModal(false);
    setIsLoading(true);
    setLoadingLabel(t("WS_MUTATION_PROCEEDING", "Proceeding..."));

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
        setLoadingLabel(t("WS_MUTATION_CHECKING_K_NUMBER", "Checking the K Number..."));
        let rmsRes = null;
        try {
          rmsRes = await Digit.WSService.validateRmsKno(trimmedKNo, tenantId);
          // The shared Request util returns a failed call as an Error instead of throwing it
          if (rmsRes instanceof Error) throw rmsRes;
        } catch (rmsErr) {
          console.error("RMS ValidateKNO error:", rmsErr);
          setIsLoading(false);
          const status = rmsErr?.response?.status || rmsErr?.status;
          const errorCode = rmsErr?.response?.data?.Errors?.[0]?.code;
          const msg =
            errorCode === "INVALID_KNO"
              ? t("WS_MUTATION_K_NUMBER_INVALID", "This K Number does not look right. Please check it and try again.")
              : status === 401 || status === 403
                ? t("WS_MUTATION_LOGIN_AGAIN", "Authentication failed while validating K Number. Please login again.")
                : t("WS_MUTATION_CHECK_FAILED", "We could not check this K Number right now. Please try again later.");
          setMessage({ key: "error", message: msg });
          return;
        }

        const rmsStatus = String(rmsRes?.rmsStatus || "").trim().toUpperCase();
        const knoFlag = String(rmsRes?.knoFlag || rmsRes?.KNOFlag || "").trim().toUpperCase();
        const nonPaymentFlag = String(rmsRes?.nonPaymentFlag || rmsRes?.kNoFlagForNonPayment || "").trim().toUpperCase();
        const isValidRmsKno = rmsRes?.validKno === true || knoFlag === "VALID";
        const resolvedKNo = String(rmsRes?.oldKno || trimmedKNo).trim();

        if (!isValidRmsKno || rmsStatus === "INVALID_KNO") {
          setIsLoading(false);
          setMessage({ key: "error", message: rmsRes?.message || t("WS_MUTATION_CONNECTION_NOT_FOUND", "No active connection was found for this K Number") });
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
            message: t("WS_MUTATION_DUES_MESSAGE", "You cannot apply yet because this connection has pending dues. Please pay the dues and apply again after 24 hours."),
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
            message: t("WS_MUTATION_WAIT_MESSAGE", "This K Number is valid. We are moving its details to the new system. Please come back after 24 hours to apply."),
          });
          setShowDuesModal(true);
          return;
        }

        setIsLoading(false);
        setMessage({
          key: "error",
          message: rmsRes?.message || t("WS_MUTATION_DUES_UNKNOWN", "Unable to determine payment due status for this K Number. Please try again later."),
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
          setMessage({
            key: "error",
            message: getInProgressMessage(pendingStatusApp.applicationNo, connection?.connectionNo || trimmedKNo),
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
              setMessage({
                key: "error",
                message: getInProgressMessage(activeProcess.businessId, connection?.connectionNo || trimmedKNo),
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
        setMessage({ key: "error", message: t("WS_MUTATION_NO_REGISTERED_MOBILE", "This connection has no valid registered mobile number") });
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
      setMessage({ key: "error", message: err?.response?.data?.Errors?.[0]?.message || t("WS_MUTATION_SEARCH_FAILED", "We could not search for this connection. Please try again.") });
    }
  };

  const isMobileView = window.innerWidth <= 768;
  const isRmsDues = duesInfo?.source === "RMS" && duesInfo?.status === "DUES_PENDING";
  const isRmsNoDues = duesInfo?.source === "RMS" && duesInfo?.status === "NO_DUES_WAIT_24H";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isLoading) handleSendOtp();
  };

  return (
    <div className="mutation-start">
      <Card className="mutation-start-card">
        <h2 className="mutation-start-title">{t("WS_MUTATION_START_TITLE", "Change the name on a connection")}</h2>
        <CardText className="mutation-start-text">
          {isEditFlow
            ? t("WS_MUTATION_START_EDIT_TEXT", "Please check the K Number, then proceed to edit the application.")
            : t("WS_MUTATION_START_TEXT", "This is called mutation. Enter the K Number of the connection to begin.")}
        </CardText>

        <form className="mutation-start-form" onSubmit={handleSubmit}>
          <label className="mutation-start-label" htmlFor={K_NUMBER_FIELD_ID}>
            {t("WS_MUTATION_K_NUMBER_LABEL", "K Number / Connection ID")}
            <span className="mandatory-mark"> *</span>
          </label>
          <div className="mutation-start-row">
            <TextInput
              id={K_NUMBER_FIELD_ID}
              inputRef={kNumberInputRef}
              value={kNumber}
              onChange={handleKNumberChange}
              placeholder={t("WS_MUTATION_K_NUMBER_PLACEHOLDER", "Enter K Number")}
              disabled={isEditFlow || isLoading}
              autoFocus={!isMobileView}
            />
            <SubmitBar submit disabled={isLoading} label={isLoading ? loadingLabel : t("WS_MUTATION_PROCEED", "Proceed")} />
          </div>
          {message ? (
            <div className={`mutation-start-message ${message.key}`} role="alert">
              {message.message}
            </div>
          ) : (
            <div className="mutation-start-hint">
              {t("WS_MUTATION_K_NUMBER_HINT", "The K Number is printed on the water bill. Old DJB K Numbers also work.")}
            </div>
          )}
        </form>

        {isRmsDues && (
          <ConnectionNotice
            tone="danger"
            role="alert"
            title={t("WS_MUTATION_DUES_TITLE", "Pending dues found")}
            subtitle={t("WS_MUTATION_DUES_SUBTITLE", "Clear all outstanding dues before proceeding with this connection.")}
            connectionNo={duesInfo.connectionNo}
            statusText={t("WS_MUTATION_DUES_STATUS", "Pending Dues")}
            message={duesInfo.message}
            t={t}
          >
            <button type="button" className="mutation-start-secondary" onClick={handleChangeKNumber}>
              {t("WS_MUTATION_CHANGE_K_NUMBER", "Change K Number")}
            </button>
            <SubmitBar label={t("WS_MUTATION_CHECK_DUES", "Check Due Details & Pay")} onSubmit={handlePaymentRedirect} />
          </ConnectionNotice>
        )}

        {isRmsNoDues && (
          <ConnectionNotice
            tone="info"
            role="status"
            title={t("WS_MUTATION_WAIT_TITLE", "No pending dues. Please apply after 24 hours")}
            subtitle={t("WS_MUTATION_WAIT_SUBTITLE", "This connection is in the old DJB system.")}
            connectionNo={duesInfo.connectionNo}
            statusText={t("WS_MUTATION_WAIT_STATUS", "No Pending Dues")}
            message={duesInfo.message}
            t={t}
          >
            <button type="button" className="mutation-start-secondary" onClick={handleChangeKNumber}>
              {t("WS_MUTATION_CHANGE_K_NUMBER", "Change K Number")}
            </button>
          </ConnectionNotice>
        )}
      </Card>

      {!isEditFlow && (
        <Card className="mutation-start-card">
          <h3 className="mutation-start-subtitle">{t("WS_MUTATION_KEEP_READY", "Keep these ready")}</h3>
          <ul className="mutation-ready-list">
            {KEEP_READY.map(({ code, title, text, Icon }) => (
              <li key={code} className="mutation-ready-item">
                <span className="mutation-ready-icon">
                  <Icon />
                </span>
                <div>
                  <div className="mutation-ready-title">{t(`WS_MUTATION_READY_${code}`, title)}</div>
                  <div className="mutation-ready-text">{t(`WS_MUTATION_READY_${code}_TEXT`, text)}</div>
                </div>
              </li>
            ))}
          </ul>
          <p className="mutation-start-hint">
            {t("WS_MUTATION_READY_FILES", "Clear scans or photos are fine: PDF, PNG or JPEG, up to 5 MB each.")}
          </p>
        </Card>
      )}

      {
        showDuesModal && duesInfo ? (
          isRmsNoDues ? (
            <Modal
              open={showDuesModal}
              headerBarMain={<Heading label={t("WS_MUTATION_APPLY_LATER_TITLE", "Apply After 24 Hours")} />}
              headerBarEnd={<CloseBtn onClick={() => setShowDuesModal(false)} />}
              center
              formId="modal-action"
              actionSingleLabel={t("WS_MUTATION_CHANGE_K_NUMBER", "Change K Number")}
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
                    borderLeft: "4px solid #1f5fa8",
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
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>{t("WS_MUTATION_K_NUMBER", "K Number")}</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>{duesInfo.connectionNo}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>{t("WS_MUTATION_RECORD_SOURCE", "Record Source")}</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>{t("WS_MUTATION_OLD_SYSTEM", "Existing Old System")}</div>
                  </div>
                </div>
              </div>
            </Modal>
          ) : isRmsDues ? (
            <Modal
              open={showDuesModal}
              headerBarMain={<Heading label={t("WS_MUTATION_DUES_TITLE", "Pending dues found")} />}
              headerBarEnd={<CloseBtn onClick={() => setShowDuesModal(false)} />}
              center
              formId="modal-action"
              actionSingleLabel={t("WS_MUTATION_CHECK_DUES", "Check Due Details & Pay")}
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
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>{t("WS_MUTATION_K_NUMBER", "K Number")}</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>{duesInfo.connectionNo}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>{t("WS_MUTATION_RECORD_SOURCE", "Record Source")}</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a", marginTop: "2px" }}>{t("WS_MUTATION_OLD_SYSTEM", "Existing Old System")}</div>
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

    </div>
  );
};

export default Step1_SearchConnection;
