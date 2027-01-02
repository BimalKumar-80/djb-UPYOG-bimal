import React, { useState } from "react";
import { Card, Toast } from "@djb25/digit-ui-react-components";
import { useNavigate } from "react-router-dom";

const Step5_Submission = ({ applicationNumber, connectionNumber, serviceType, tenantId, formData, isOtpVerified, isResubmitted = false, t }) => {
  const resolvedConnectionNo = connectionNumber || formData?.connectionNo || formData?.kNumber || "";
  const navigate = useNavigate();
  const [showToast, setShowToast] = useState(null);
  const [isPaymentRedirecting, setIsPaymentRedirecting] = useState(false);

  const isEmployee = window.location.href.includes("/employee");
  const isSW = serviceType === "SEWERAGE" || applicationNumber?.includes("SW");
  const primaryBusinessService = isSW ? "SW.MUTATION" : "WS.MUTATION";
  const fallbackBusinessService = isSW ? "SW.ONE_TIME_FEE" : "WS.ONE_TIME_FEE";
  const cleanTenantId = tenantId || Digit.ULBService.getCurrentTenantId() || "dl";

  // Fetch bill for mutation fee via standard hook
  const { data: billData, isLoading: isBillLoading } = Digit.Hooks.useFetchBillsForBuissnessService(
    {
      businessService: primaryBusinessService,
      consumerCode: applicationNumber,
      tenantId: cleanTenantId,
    },
    {
      enabled: !!applicationNumber && !isResubmitted,
      retry: false,
    },
  );

  // Fallback bill fetch if primary returns empty
  const { data: fallbackBillData, isLoading: isFallbackLoading } = Digit.Hooks.useFetchBillsForBuissnessService(
    {
      businessService: fallbackBusinessService,
      consumerCode: applicationNumber,
      tenantId: cleanTenantId,
    },
    {
      enabled: !!applicationNumber && !isResubmitted && !isBillLoading && (!billData?.Bill || billData.Bill.length === 0),
      retry: false,
    },
  );

  const activeBill = billData?.Bill?.[0] || fallbackBillData?.Bill?.[0] || null;
  const billAmount = activeBill?.totalAmount != null ? Number(activeBill.totalAmount) : null;
  const activeBusinessService = activeBill?.businessService || primaryBusinessService;

  const handleMakePayment = async () => {
    setIsPaymentRedirecting(true);
    try {
      let bService = activeBusinessService;
      let finalBill = activeBill;

      // If bill is not yet loaded, try fetching on demand via API
      if (!finalBill) {
        try {
          const res = await Digit.PaymentService.fetchBill(cleanTenantId, {
            consumerCode: applicationNumber,
            businessService: primaryBusinessService,
          });
          if (res?.Bill?.[0]) {
            finalBill = res.Bill[0];
            bService = finalBill.businessService || primaryBusinessService;
          }
        } catch (e) {
          console.warn("Could not fetch bill with primary business service, checking fallback", e);
          try {
            const resFallback = await Digit.PaymentService.fetchBill(cleanTenantId, {
              consumerCode: applicationNumber,
              businessService: fallbackBusinessService,
            });
            if (resFallback?.Bill?.[0]) {
              finalBill = resFallback.Bill[0];
              bService = finalBill.businessService || fallbackBusinessService;
            }
          } catch (e2) {
            console.warn("Could not fetch fallback bill", e2);
          }
        }
      }

      const consumerName = finalBill?.payerName || formData?.proposedNewConsumerName || "";
      const formattedAppNo = (applicationNumber || "").replace(/\//g, "+");

      if (isEmployee) {
        navigate(
          {
            pathname: `/digit-ui/employee/payment/collect/${bService}/${encodeURIComponent(applicationNumber)}/${cleanTenantId}`,
            search: `?tenantId=${cleanTenantId}&consumerCode=${applicationNumber}&ISWSAPP&applicationNumber=${applicationNumber}`,
          },
          { state: { tenantId: cleanTenantId, fromAcknowledgement: true } },
        );
      } else {
        // Citizen route
        navigate(
          {
            pathname: `/digit-ui/citizen/payment/my-bills/${bService}/${formattedAppNo}`,
            search: `?workflow=WNS&tenantId=${cleanTenantId}&ConsumerName=${encodeURIComponent(consumerName)}&consumerCode=${applicationNumber}`,
          },
          {
            state: {
              tenantId: cleanTenantId,
              fromAcknowledgement: true,
              paymentAmount: finalBill?.totalAmount,
            },
          },
        );
      }
    } catch (err) {
      console.error("Error redirecting to payment:", err);
      setShowToast({
        key: "error",
        message: t("WS_MUTATION_PAYMENT_PAGE_FAILED", "We could not open the payment page. Please try again, or pay from My Applications."),
      });
      setIsPaymentRedirecting(false);
    }
  };

  const goHome = () => {
    navigate(isEmployee ? "/digit-ui/employee" : "/digit-ui/citizen");
  };

  const handleViewApplication = () => {
    if (!applicationNumber) {
      goHome();
      return;
    }
    if (isEmployee) {
      navigate(
        `/digit-ui/employee/ws/application-details?applicationNumber=${encodeURIComponent(applicationNumber)}&tenantId=${cleanTenantId}&service=${isSW ? "SEWERAGE" : "WATER"}`
      );
    } else {
      navigate(`/digit-ui/citizen/ws/connection/application/${applicationNumber}`);
    }
  };

  const isMobileView = window.innerWidth <= 768;
  const isLoadingBill = isBillLoading || isFallbackLoading;

  if (isResubmitted) {
    return (
      <div style={{ padding: isMobileView ? "8px 0" : "16px 0" }}>
        <div
          style={{
            backgroundColor: "#fff",
            border: "1px solid #d4edda",
            borderTop: "4px solid #28a745",
            borderRadius: "8px",
            padding: isMobileView ? "16px" : "20px",
            display: "flex",
            flexDirection: isMobileView ? "column" : "row",
            justifyContent: "space-between",
            alignItems: isMobileView ? "stretch" : "flex-start",
            gap: "12px",
            marginBottom: "20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
          }}
        >
          <div>
            <h2
              style={{
                color: "#28a745",
                fontSize: isMobileView ? "15px" : "18px",
                fontWeight: "bold",
                margin: "0 0 6px",
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px",
              }}
            >
              {t("WS_MUTATION_RESUBMITTED_TEXT", "Your name change application is resubmitted.")}
            </h2>
            <div style={{ color: "#555", marginTop: "4px", fontSize: isMobileView ? "13px" : "14px", overflowWrap: "anywhere" }}>
              {t("WS_MUTATION_APPLICATION_NUMBER", "Application Number")}{": "} <strong style={{ color: "#1f5fa8" }}>{applicationNumber}</strong>
            </div>
            {resolvedConnectionNo && (
              <div style={{ color: "#555", marginTop: "4px", fontSize: isMobileView ? "13px" : "14px", overflowWrap: "anywhere" }}>
                {t("WS_MUTATION_K_NUMBER", "K Number")}{": "} <strong style={{ color: "#1f5fa8" }}>{resolvedConnectionNo}</strong>
              </div>
            )}
          </div>
          <div style={{ alignSelf: isMobileView ? "flex-start" : undefined }}>
            <span
              style={{
                padding: "6px 12px",
                backgroundColor: "#d4edda",
                color: "#155724",
                borderRadius: "16px",
                fontSize: isMobileView ? "12px" : "12px",
                fontWeight: "bold",
                whiteSpace: "nowrap",
                border: "1px solid #c3e6cb",
              }}
            >
              {t("WS_MUTATION_RESUBMITTED", "Resubmitted")}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
          <button
            type="button"
            onClick={handleViewApplication}
            className="mutation-button"
          >
            {t("WS_MUTATION_VIEW_APPLICATION", "View Application")}
          </button>
          <button
            type="button"
            onClick={goHome}
            className="mutation-button secondary"
          >
            {t("WS_MUTATION_GO_HOME", "Go Home")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: isMobileView ? "8px 0" : "16px 0" }}>
      {/* Top Banner */}
      <div
        style={{
          backgroundColor: "#fff",
          border: "1px solid #d4edda",
          borderTop: "4px solid #28a745",
          borderRadius: "8px",
          padding: isMobileView ? "16px" : "20px",
          display: "flex",
          flexDirection: isMobileView ? "column" : "row",
          justifyContent: "space-between",
          alignItems: isMobileView ? "stretch" : "flex-start",
          gap: "12px",
          marginBottom: "20px",
          boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
        }}
      >
        <div>
          <h2
            style={{
              color: "#28a745",
              fontSize: isMobileView ? "15px" : "18px",
              fontWeight: "bold",
              margin: "0 0 6px",
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            {t("WS_MUTATION_CREATED_TEXT", "Your name change application is created. Please make the payment.")}
          </h2>
          <div style={{ color: "#555", marginTop: "4px", fontSize: isMobileView ? "13px" : "14px", overflowWrap: "anywhere" }}>
            {t("WS_MUTATION_APPLICATION_NUMBER", "Application Number")}{": "} <strong style={{ color: "#1f5fa8" }}>{applicationNumber}</strong>
          </div>
          {resolvedConnectionNo && (
            <div style={{ color: "#555", marginTop: "4px", fontSize: isMobileView ? "13px" : "14px", overflowWrap: "anywhere" }}>
              {t("WS_MUTATION_K_NUMBER", "K Number")}{": "} <strong style={{ color: "#1f5fa8" }}>{resolvedConnectionNo}</strong>
            </div>
          )}
        </div>
        <div style={{ alignSelf: isMobileView ? "flex-start" : undefined }}>
          <span
            style={{
              padding: "6px 12px",
              backgroundColor: "#fff3cd",
              color: "#856404",
              borderRadius: "16px",
              fontSize: isMobileView ? "12px" : "12px",
              fontWeight: "bold",
              whiteSpace: "nowrap",
              border: "1px solid #ffeeba",
            }}
          >
            {t("WS_MUTATION_PAYMENT_PENDING", "Payment pending")}
          </span>
        </div>
      </div>

      {/* Make Payment Section */}
      <div
        style={{
          backgroundColor: "#ffffff",
          border: "1px solid #cce5ff",
          borderRadius: "8px",
          padding: isMobileView ? "16px" : "20px",
          marginBottom: "20px",
          boxShadow: "0 2px 8px rgba(0, 73, 126, 0.08)",
        }}
      >

        {/* Bill Amount Display */}
        {/* <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            backgroundColor: "#f7fafd",
            padding: "14px 16px",
            borderRadius: "6px",
            border: "1px solid #e1effa",
            marginBottom: "16px",
          }}
        >
          <div>
            <div style={{ fontSize: isMobileView ? "12px" : "12px", color: "#666", marginBottom: "2px" }}>
              {t("Total Amount Payable:")}
            </div>
            <div style={{ fontSize: isMobileView ? "18px" : "22px", fontWeight: "bold", color: "#28a745" }}>
              {isLoadingBill
                ? t("Checking payment details...")
                : billAmount !== null
                ? `₹ ${billAmount.toFixed(2)}`
                : t("₹ 100.00 (Standard Mutation Fee)")}
            </div>
          </div>
          {activeBill?.payerName && (
            <div>
              <div style={{ fontSize: isMobileView ? "12px" : "12px", color: "#666", marginBottom: "2px" }}>
                {t("Consumer / Applicant Name:")}
              </div>
              <div style={{ fontSize: isMobileView ? "13px" : "14px", fontWeight: "bold", color: "#333" }}>
                {activeBill.payerName}
              </div>
            </div>
          )}
        </div> */}

        {/* Action Buttons */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
          <button
            type="button"
            onClick={handleMakePayment}
            disabled={isPaymentRedirecting}
            className="mutation-button"
          >
            {isPaymentRedirecting ? t("WS_MUTATION_OPENING_PAYMENT", "Opening the payment page...") : t("MAKE_PAYMENT", "Make Payment")}
          </button>
        </div>
      </div>

      {showToast && (
        <Toast
          error={showToast.key === "error"}
          warning={showToast.key === "warning"}
          label={t(showToast.message)}
          onClose={() => setShowToast(null)}
        />
      )}
    </div>
  );
};

export default Step5_Submission;
