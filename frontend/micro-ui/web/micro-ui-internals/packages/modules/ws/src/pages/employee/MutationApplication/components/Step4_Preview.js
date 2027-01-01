import React, { useState, useEffect, Fragment } from "react";
import { Card, CheckBox, ActionBar, SubmitBar, Toast } from "@djb25/digit-ui-react-components";

const Step4_Preview = ({
  t,
  formData = {},
  applicationDetails,
  resolvedServiceType,
  onBack,
  onSubmit,
  isLoading,
  isEditFlow,
  originalDocs = null,
  authMobileNumber,
}) => {
  const [agreed, setAgreed] = useState(false);
  const [showDocumentNumber, setShowDocumentNumber] = useState(false);
  const [fee, setFee] = useState(1350);
  const [taxHeads, setTaxHeads] = useState([]);
  const [slab, setSlab] = useState("");

  // Document filenames state
  const [identityFileName, setIdentityFileName] = useState(formData?.identityFileName || "");
  const [mutationFileName, setMutationFileName] = useState(formData?.saleDeedFileName || formData?.mutationFileName || "");

  const [showToast, setShowToast] = useState(null);

  const getMaskedMeterNumber = (meter) => {
    if (!meter || meter === "NA") return "NA";
    const str = String(meter).trim();
    if (str.length <= 4) return "****";
    return `******${str.slice(-4)}`;
  };

  const getMaskedDocNumber = (doc) => {
    if (!doc || doc === "NA") return "NA";
    const str = String(doc).trim();
    if (str.length <= 4) return "****";
    return `******${str.slice(-4)}`;
  };

  const getMaskedName = (name) => {
    if (!name) return "NA";
    return name.split("").map((char, index) => (index % 2 === 1 && char !== " " ? "*" : char)).join("");
  };

  const getMaskedPhone = (phone) => {
    if (!phone || String(phone).length < 10) return "NA";
    const str = String(phone).replace(/\D/g, "").slice(-10);
    return `******${str.slice(-4)}`;
  };

  const appData = applicationDetails?.applicationData || {};
  const isUnpaidStatus = ["INITIATED", "PENDING_FOR_PAYMENT", "PENDING_PAYMENT", "PAYMENT_PENDING", "CONNECTION_ACTIVATED"].includes(
    String(appData?.applicationStatus || "").toUpperCase()
  );
  const isFeeAlreadyPaid = Boolean(isEditFlow) && !isUnpaidStatus;
  const connectionNo = appData?.connectionNo || "NA";
  const meterId = appData?.meterId || "NA";
  const propertyId = appData?.propertyId || "NA";
  const connectionCategory = appData?.connectionCategory || "NA";

  const oldHolder = appData?.connectionHolders?.find((h) => h?.isPrimaryOwner) || appData?.connectionHolders?.[0] || {};
  const oldFullName = [oldHolder?.name, oldHolder?.middleName, oldHolder?.lastName].filter(Boolean).join(" ");
  const oldName = getMaskedName(oldFullName);
  const rawExistingMobile = oldHolder?.mobileNumber || appData?.mobileNumber || authMobileNumber || "";
  const existingMobileNumber = String(rawExistingMobile).replace(/\D/g, "").slice(-10);
  const oldPhone = getMaskedPhone(existingMobileNumber);

  const rawNewMobile = formData?.newOwnerMobileNumber || "";
  const newOwnerMobileNumber = String(rawNewMobile).replace(/\D/g, "").slice(-10);
  const newOwnerEmailAddress = String(formData?.newOwnerEmailAddress || "").trim();
  const hasEmail = Boolean(newOwnerEmailAddress);

  const tenantId = appData?.tenantId || Digit.ULBService.getCurrentTenantId();
  const { data: propertyData } = Digit.Hooks.pt.usePropertySearch(
    { filters: { propertyIds: propertyId }, tenantId },
    { filters: { propertyIds: propertyId }, tenantId, enabled: !!propertyId && propertyId !== "NA" }
  );

  const propertyAddress = propertyData?.Properties?.[0]?.address || appData?.property?.address || {};
  const oldAddress = [
    propertyAddress?.houseNo || propertyAddress?.doorNo,
    propertyAddress?.buildingName,
    propertyAddress?.street,
    propertyAddress?.locality?.name,
    propertyAddress?.city,
    propertyAddress?.pincode,
  ].filter(Boolean).join(", ") || "NA";

  const {
    proposedNewConsumerName,
    relationshipWithExistingConsumer,
    reasonForNameChange,
    identityProofType,
    documentNumber,
    identityProofDocumentId,
    saleDeedDocumentId,
    deathCertificateDocumentId,
    deathCertificateFileName,
    survivalMemberDocumentId,
    survivalMemberFileName,
  } = formData;

  const getRelationshipName = (code) => {
    if (code?.code) return code.i18nKey;
    const map = { BLOOD_RELATION: t("Blood Relation"), LEGAL_HEIR: t("Legal Heir"), OTHER: t("Other") };
    return map[code] || code || "NA";
  };

  const getReasonName = (code) => {
    if (code?.code) return code.i18nKey;
    const map = { SALE_PURCHASE: t("Purchase of Property"), DEVOLUTION_INHERITANCE: t("Inheritance"), WILL: t("Will"), OTHER: t("Devolution/Other") };
    return map[code] || code;
  };

  const getTaxHeadLabel = (code) => {
    if (!code) return t("Fee");
    const map = {
      WS_MUTATION_FEE: t("Mutation Fee"),
      WS_WATER_ADVANCE: t("Water Advance"),
      WS_OCCUPY_SECURITY_CHARGE: t("Security Deposit"),
      WS_MUTATION_TRADE_SECURITY: t("Trade Security"),
      SW_MUTATION_FEE: t("Mutation Fee"),
      SW_WATER_ADVANCE: t("Water Advance"),
      SW_OCCUPY_SECURITY_CHARGE: t("Security Deposit"),
      SW_MUTATION_TRADE_SECURITY: t("Trade Security"),
    };
    return map[code] || t(code, code?.replace(/_/g, " "));
  };

  const isDocUpdated = (key, currentId) => {
    if (!isEditFlow || !originalDocs || !currentId) return false;
    return currentId !== (originalDocs[key] || "");
  };

  const renderUpdatedBadge = (key, currentId) =>
    isDocUpdated(key, currentId) ? (
      <span
        style={{
          fontSize: "11px",
          fontWeight: "700",
          color: "#155724",
          backgroundColor: "#d4edda",
          border: "1px solid #c3e6cb",
          borderRadius: "12px",
          padding: "2px 8px",
        }}
      >
        {t("Updated")}
      </span>
    ) : null;

  const viewDocument = async (fileStoreId) => {
    if (!fileStoreId) return;
    try {
      const stateId = Digit.ULBService.getStateId();
      const res = await window.Digit.UploadServices.Filefetch([fileStoreId], stateId);
      if (res?.data?.[fileStoreId]) {
        const fileUrl = res.data[fileStoreId].split(",")[0];
        window.open(fileUrl, "_blank");
      }
    } catch (err) {
      console.error("Failed to fetch document", err);
    }
  };

  useEffect(() => {
    const fetchDocNames = async () => {
      const stateId = Digit.ULBService.getStateId();
      const idsToFetch = [];
      if (!identityFileName && identityProofDocumentId) idsToFetch.push(identityProofDocumentId);
      if (!mutationFileName && saleDeedDocumentId) idsToFetch.push(saleDeedDocumentId);

      if (idsToFetch.length > 0) {
        try {
          const res = await window.Digit.UploadServices.Filefetch(idsToFetch, stateId);
          if (identityProofDocumentId && res?.data?.[identityProofDocumentId]) {
            const url = res.data[identityProofDocumentId].split(",")[0];
            let name = "Identity_Document";
            try {
              const decoded = decodeURIComponent(url);
              const parts = decoded.split("?")[0].split("/");
              name = parts[parts.length - 1];
              if (name.includes("-")) name = name.split("-").slice(1).join("-");
            } catch (e) {}
            setIdentityFileName(name);
          }
          if (saleDeedDocumentId && res?.data?.[saleDeedDocumentId]) {
            const url = res.data[saleDeedDocumentId].split(",")[0];
            let name = "Supporting_Document";
            try {
              const decoded = decodeURIComponent(url);
              const parts = decoded.split("?")[0].split("/");
              name = parts[parts.length - 1];
              if (name.includes("-")) name = name.split("-").slice(1).join("-");
            } catch (e) {}
            setMutationFileName(name);
          }
        } catch (e) {
          console.error("Failed to fetch doc names", e);
        }
      }
    };
    fetchDocNames();
  }, [identityProofDocumentId, saleDeedDocumentId]);

  // Static fee calculation logic preserved as earlier
  useEffect(() => {
    const relationCode = formData?.relationshipWithExistingConsumer?.code || formData?.relationshipWithExistingConsumer;
    if (relationCode === "BLOOD_RELATION") {
      setFee(100);
      setTaxHeads([]);
      setSlab(t("Blood relation slab"));
    } else {
      setFee(1350);
      setTaxHeads([
        { taxHeadCode: "WS_MUTATION_TRADE_SECURITY", estimateAmount: 250.0 },
        { taxHeadCode: "WS_MUTATION_FEE", estimateAmount: 100.0 },
        { taxHeadCode: "WS_WATER_ADVANCE", estimateAmount: 1000.0 },
      ]);
      setSlab(t("Other Slab"));
    }
  }, [formData?.relationshipWithExistingConsumer, t]);

  // Background estimate API call to log calculation payload and response
  useEffect(() => {
    if (isFeeAlreadyPaid) return;
    let isMounted = true;

    const fetchMutationEstimate = async () => {
      const isWater = (resolvedServiceType || "WATER").toUpperCase() === "WATER";
      const businessService = isWater ? "WS" : "SW";
      const stateCode = tenantId || Digit.ULBService.getCurrentTenantId() || "dl";

      const connectionPayload = {
        ...appData,
        applicationType: isWater ? "MUTATION_WATER_CONNECTION" : "MUTATION_SEWERAGE_CONNECTION",
        property: propertyData?.Properties?.[0] || appData?.property,
        connectionHolders: [
          {
            name: formData?.firstName || formData?.proposedNewConsumerName,
            middleName: formData?.middleName || "",
            lastName: formData?.lastName || "",
            mobileNumber: formData?.newOwnerMobileNumber,
            relationship: formData?.relationshipWithExistingConsumer?.code || formData?.relationshipWithExistingConsumer,
            gender: formData?.gender?.code || formData?.gender,
            emailId: formData?.newOwnerEmailAddress,
            isPrimaryOwner: true,
          },
        ],
        additionalDetails: {
          ...(appData?.additionalDetails || {}),
          reasonForNameChange: formData?.reasonForNameChange?.code || formData?.reasonForNameChange,
          relationshipWithExistingConsumer: formData?.relationshipWithExistingConsumer?.code || formData?.relationshipWithExistingConsumer,
        },
      };

      const criteria = isWater
        ? {
            applicationNo: appData?.applicationNo || appData?.connectionNo,
            tenantId: stateCode,
            waterConnection: connectionPayload,
          }
        : {
            applicationNo: appData?.applicationNo || appData?.connectionNo,
            tenantId: stateCode,
            sewerageConnection: { ...connectionPayload, service: "SEWERAGE" },
          };

      const estimatePayload = {
        CalculationCriteria: [criteria],
        isconnectionCalculation: false,
      };

      console.log("Calling Mutation Estimate API:", {
        url: businessService === "WS" ? "/ws-calculator/waterCalculator/_estimate" : "/sw-calculator/sewerageCalculator/_estimate",
        payload: estimatePayload,
      });

      try {
        let res = null;
        if (Digit?.WSService?.wsCalculationEstimate) {
          res = await Digit.WSService.wsCalculationEstimate(estimatePayload, businessService);
        } else {
          const url = businessService === "WS" ? "/ws-calculator/waterCalculator/_estimate" : "/sw-calculator/sewerageCalculator/_estimate";
          res = await Digit.CustomService.getResponse({
            url,
            data: estimatePayload,
            useCache: false,
            userService: true,
            method: "POST",
          });
        }

        console.log("Mutation Estimate API Response:", res);

        const relationCode = formData?.relationshipWithExistingConsumer?.code || formData?.relationshipWithExistingConsumer;
        const isBloodRelation = relationCode === "BLOOD_RELATION";

        if (isMounted) {
          if (isBloodRelation) {
            setFee(100);
            setTaxHeads([]);
            setSlab(t("Blood relation slab"));
          } else {
            const calcData = res?.Calculation?.[0] || res?.data?.Calculation?.[0];
            if (calcData) {
              const totalAmt = Number(calcData?.totalAmount ?? calcData?.fee ?? 0);
              setFee(totalAmt);
              if (Array.isArray(calcData?.taxHeadEstimates) && calcData.taxHeadEstimates.length > 0) {
                setTaxHeads(calcData.taxHeadEstimates);
              }
              if (Array.isArray(calcData?.billingSlabIds) && calcData.billingSlabIds[0]) {
                setSlab(calcData.billingSlabIds[0]);
              }
            }
          }
        }
      } catch (err) {
        console.warn("Mutation Estimate API call failed or returned error:", err);
      }
    };

    fetchMutationEstimate();

    return () => {
      isMounted = false;
    };
  }, [formData, appData, propertyData, resolvedServiceType, tenantId, isFeeAlreadyPaid]);


  const canSubmit = agreed && !isLoading;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit();
  };

  const isMobileView = window.innerWidth < 768;
  const sectionStyle = {
    border: "1px solid #e0e0e0",
    borderRadius: "8px",
    padding: isMobileView ? "12px" : "16px",
    marginBottom: "16px",
  };
  const labelStyle = { color: "#666", fontSize: isMobileView ? "11px" : "13px", marginBottom: "4px" };
  const valueStyle = { fontWeight: "bold", fontSize: isMobileView ? "13px" : "15px", wordBreak: "break-word" };
  const uploadDocStatusStyle = { fontSize: isMobileView ? "12px" : "14px", fontWeight: "bold" };

  const infoItem = (label, value) => (
    <div style={{ minWidth: 0 }}>
      <div style={labelStyle}>{label}</div>
      <div style={valueStyle}>{value}</div>
    </div>
  );

  return (
    <Card style={{ marginBottom: "20px", padding: isMobileView ? "12px" : undefined }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
        <h2 style={{ fontSize: isMobileView ? "15px" : "18px", fontWeight: "700", margin: 0 }}>
          {t("4. Application Preview & Final Declaration")}
        </h2>
      </div>

      {/* Property & Connection Summary */}
      <div style={{ ...sectionStyle, borderLeft: "4px solid #00497e" }}>
        <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#00497e", marginBottom: "12px" }}>
          {t("Property & Connection Summary")}
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobileView ? "1fr 1fr" : "repeat(auto-fill, minmax(180px, 1fr))",
            gap: isMobileView ? "12px" : "16px",
          }}
        >
          {infoItem(t("Connection No"), connectionNo)}
          {infoItem(t("Meter Number"), getMaskedMeterNumber(meterId))}
        </div>
      </div>

      {/* Existing Owner */}
      {!isEditFlow && (
        <div style={{ ...sectionStyle, borderLeft: "4px solid #f29c1f" }}>
          <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#f29c1f", marginBottom: "12px" }}>
            {t("Existing / Previous Owner Details")}
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobileView ? "1fr" : "repeat(auto-fill, minmax(200px, 1fr))",
              gap: isMobileView ? "12px" : "16px",
            }}
          >
            {infoItem(t("Registered Consumer Name"), oldName)}
            {infoItem(t("Registered Mobile Number"), oldPhone)}
            {infoItem(t("Property Address"), oldAddress)}
          </div>
        </div>
      )}

      {/* New Owner */}
      <div style={{ ...sectionStyle, borderLeft: "4px solid #00497e" }}>
        <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#00497e", marginBottom: "12px" }}>
          {t("Transferee (New Owner) Summary")}
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobileView ? "1fr 1fr" : "repeat(auto-fill, minmax(180px, 1fr))",
            gap: isMobileView ? "12px" : "16px",
          }}
        >
          {infoItem(t("New Owner Name"), proposedNewConsumerName)}
          {infoItem(t("Mobile Number"), newOwnerMobileNumber ? `+91 ${getMaskedPhone(newOwnerMobileNumber)}` : "NA")}
          {infoItem(t("Transfer Reason"), getReasonName(reasonForNameChange))}
          {infoItem(t("Relation Type"), getRelationshipName(relationshipWithExistingConsumer))}
        </div>
      </div>

      {/* Uploaded Documents */}
      <div style={{ ...sectionStyle, borderLeft: "4px solid #17a2b8" }}>
        <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#17a2b8", marginBottom: "14px" }}>
          {t("Uploaded Documents")}
        </h3>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {/* Document 1: Identity Proof */}
          <div
            style={{
              padding: "12px 14px",
              backgroundColor: "#f9fbfd",
              borderRadius: "6px",
              border: "1px solid #e1effa",
              display: "grid",
              gridTemplateColumns: isMobileView ? "1fr" : "1fr 1fr 1.5fr",
              gap: isMobileView ? "8px" : "16px",
              alignItems: "center",
            }}
          >
            <div>
              <div style={labelStyle}>{t("Document Type")}</div>
              <div style={valueStyle}>{identityProofType?.i18nKey || t("Identity Proof")}</div>
            </div>

            <div>
              <div style={labelStyle}>{t("Document Number")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={valueStyle}>{showDocumentNumber ? (documentNumber || "NA") : getMaskedDocNumber(documentNumber)}</div>
                {documentNumber && documentNumber !== "NA" && (
                  <button
                    type="button"
                    onClick={() => setShowDocumentNumber((prev) => !prev)}
                    title={showDocumentNumber ? t("Hide Document Number") : t("Show Document Number")}
                    aria-label={showDocumentNumber ? t("Hide Document Number") : t("Show Document Number")}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: "2px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#00497e",
                    }}
                  >
                    {showDocumentNumber ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div>
              <div style={labelStyle}>{t("Uploaded File")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", wordBreak: "break-all" }}>
                  {identityFileName || t("Identity Proof File")}
                </span>
                {renderUpdatedBadge("identityProofDocumentId", identityProofDocumentId)}
                {identityProofDocumentId && (
                  <button
                    type="button"
                    onClick={() => viewDocument(identityProofDocumentId)}
                    style={{
                      color: "#00497e",
                      background: "none",
                      border: "none",
                      textDecoration: "underline",
                      cursor: "pointer",
                      fontSize: isMobileView ? "12px" : "13px",
                      fontWeight: "bold",
                      padding: 0,
                    }}
                  >
                    {t("View")}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Document 2: Reason-Based Supporting Document */}
          <div
            style={{
              padding: "12px 14px",
              backgroundColor: "#f9fbfd",
              borderRadius: "6px",
              border: "1px solid #e1effa",
              display: "grid",
              gridTemplateColumns: isMobileView ? "1fr" : "1fr 2.5fr",
              gap: isMobileView ? "8px" : "16px",
              alignItems: "center",
            }}
          >
            <div>
              <div style={labelStyle}>{t("Supporting Document Type")}</div>
              <div style={valueStyle}>{getReasonName(reasonForNameChange)}</div>
            </div>

            <div>
              <div style={labelStyle}>{t("Uploaded File")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", wordBreak: "break-all" }}>
                  {mutationFileName || t("Supporting Document File")}
                </span>
                {renderUpdatedBadge("saleDeedDocumentId", saleDeedDocumentId)}
                {saleDeedDocumentId && (
                  <button
                    type="button"
                    onClick={() => viewDocument(saleDeedDocumentId)}
                    style={{
                      color: "#00497e",
                      background: "none",
                      border: "none",
                      textDecoration: "underline",
                      cursor: "pointer",
                      fontSize: isMobileView ? "12px" : "13px",
                      fontWeight: "bold",
                      padding: 0,
                    }}
                  >
                    {t("View")}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Document 3: Death Certificate (when Inheritance or Will is selected) */}
          {["DEVOLUTION_INHERITANCE", "WILL"].includes(reasonForNameChange?.code || reasonForNameChange) && (
            <div
              style={{
                padding: "12px 14px",
                backgroundColor: "#f9fbfd",
                borderRadius: "6px",
                border: "1px solid #e1effa",
                display: "grid",
                gridTemplateColumns: isMobileView ? "1fr" : "1fr 2.5fr",
                gap: isMobileView ? "8px" : "16px",
                alignItems: "center",
              }}
            >
              <div>
                <div style={labelStyle}>{t("Mandatory Document Type")}</div>
                <div style={valueStyle}>{t("Death Certificate")}</div>
              </div>

              <div>
                <div style={labelStyle}>{t("Uploaded File")}</div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", wordBreak: "break-all" }}>
                    {deathCertificateFileName || t("Death Certificate")}
                  </span>
                  {renderUpdatedBadge("deathCertificateDocumentId", deathCertificateDocumentId)}
                  {deathCertificateDocumentId && (
                    <button
                      type="button"
                      onClick={() => viewDocument(deathCertificateDocumentId)}
                      style={{
                        color: "#00497e",
                        background: "none",
                        border: "none",
                        textDecoration: "underline",
                        cursor: "pointer",
                        fontSize: isMobileView ? "12px" : "13px",
                        fontWeight: "bold",
                        padding: 0,
                      }}
                    >
                      {t("View")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Document 4 (or 3): Survival Member Certificate (when Blood Relation is selected) */}
          {(relationshipWithExistingConsumer?.code || relationshipWithExistingConsumer) === "BLOOD_RELATION" && (
            <div
              style={{
                padding: "12px 14px",
                backgroundColor: "#f9fbfd",
                borderRadius: "6px",
                border: "1px solid #e1effa",
                display: "grid",
                gridTemplateColumns: isMobileView ? "1fr" : "1fr 2.5fr",
                gap: isMobileView ? "8px" : "16px",
                alignItems: "center",
              }}
            >
              <div>
                <div style={labelStyle}>{t("Additional Document Type")}</div>
                <div style={valueStyle}>{t("Survival Member Certificate")}</div>
              </div>

              <div>
                <div style={labelStyle}>{t("Uploaded File")}</div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", wordBreak: "break-all" }}>
                    {survivalMemberFileName || t("Survival Member Certificate")}
                  </span>
                  {renderUpdatedBadge("survivalMemberDocumentId", survivalMemberDocumentId)}
                  {survivalMemberDocumentId && (
                    <button
                      type="button"
                      onClick={() => viewDocument(survivalMemberDocumentId)}
                      style={{
                        color: "#00497e",
                        background: "none",
                        border: "none",
                        textDecoration: "underline",
                        cursor: "pointer",
                        fontSize: isMobileView ? "12px" : "13px",
                        fontWeight: "bold",
                        padding: 0,
                      }}
                    >
                      {t("View")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fee */}
      {isFeeAlreadyPaid ? (
        <div
          style={{
            ...sectionStyle,
            backgroundColor: "#f2fff5",
            border: "1px solid #c3e6cb",
            borderLeft: "4px solid #28a745",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
            <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#28a745", margin: 0 }}>
              {t("Mutation Fee Details")}
            </h3>
            <span
              style={{
                fontSize: "12px",
                fontWeight: "700",
                color: "#155724",
                backgroundColor: "#d4edda",
                border: "1px solid #c3e6cb",
                borderRadius: "12px",
                padding: "3px 10px",
              }}
            >
              ✓ {t("Already Paid")}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
              maxWidth: isMobileView ? "100%" : "460px",
              borderTop: "1px solid #c3e6cb",
              paddingTop: "10px",
            }}
          >
            <div style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#333" }}>
              {t("Fee Status")}
            </div>
            <div style={{ ...valueStyle, color: "#155724", fontSize: isMobileView ? "14px" : "15px" }}>
              {t("No Additional Payment Required")}
            </div>
          </div>

          <div style={{ marginTop: "8px", fontSize: isMobileView ? "12px" : "13px", color: "#155724" }}>
            {t("No payment is required to resubmit this sent-back application.")}
          </div>
        </div>
      ) : (
        <div
          style={{
            ...sectionStyle,
            backgroundColor: "#f2fff5",
            border: "1px solid #c3e6cb",
            borderLeft: "4px solid #28a745",
          }}
        >
          <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#28a745", marginBottom: "12px" }}>
            {t("Mutation Fee Details")}
          </h3>

          {taxHeads && taxHeads.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              {taxHeads.map((tax, index) => (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                    maxWidth: isMobileView ? "100%" : "400px",
                  }}
                >
                  <div style={labelStyle}>{getTaxHeadLabel(tax.taxHeadCode)}:</div>
                  <div style={valueStyle}>₹ {Number(tax.estimateAmount ?? tax.amount ?? 0).toFixed(2)}</div>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              maxWidth: isMobileView ? "100%" : "400px",
              borderTop: "1px solid #c3e6cb",
              paddingTop: "10px",
              marginTop: "4px",
            }}
          >
            <div style={{ fontSize: isMobileView ? "14px" : "16px", fontWeight: "bold", color: "#333" }}>
              {t("Grand total")}
            </div>
            <div style={{ ...valueStyle, color: "#28a745", fontSize: isMobileView ? "18px" : "20px" }}>
              ₹ {Number(fee ?? 0).toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {/* Declaration */}
      <div
        style={{
          padding: isMobileView ? "12px" : "20px",
          backgroundColor: "#fffbeb",
          border: "1px solid #ffeeba",
          borderRadius: "8px",
          marginBottom: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          fontSize: isMobileView ? "12px" : "13.5px",
          lineHeight: "1.6",
          color: "#333",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", fontWeight: "bold", fontSize: isMobileView ? "14px" : "15px", color: "#00497e" }}>
          <CheckBox
            onChange={(e) => setAgreed(e.target.checked)}
            checked={agreed}
          />
          <span>{t("Declaration & Undertaking")}</span>
        </div>
        <p style={{ marginLeft: "24px" }}>
          I/we have applied for ‘Mutation of name’ in Delhi Jal Board records for water/ sewer connection at the aforesaid address, with associated KNO, I /We do hereby solemnly declare and undertake as under:
        </p>
        <ol style={{ margin: 0, paddingLeft: "36px", listStyleType: "decimal", display: "flex", flexDirection: "column", gap: "8px" }}>
          <li>
            I/We understand that mutation of name in DJB records is only for identification of the present consumer/user and does not confer or establish any ownership, title or occupancy rights in the property/floor.
          </li>
          <li>
            I am /We are the current legal owner(s)/ occupant(s) of the property/floor on which I/we have applied for mutation of name.
          </li>
          <li>
            I/We declare that there is no dispute regarding the property/floor, and there is no stay from any court of law against using of water/sewer connection.
          </li>
          <li>
            I/We further undertake to pay the applicable mutation fee and water/sewer utility charges as and when demanded by DJB against this connection for which mutation is being requested. In the event of non-payment of charges within due date, DJB shall be at liberty to disconnect the water/sewer services being provided to me/us, in accordance with the applicable rules and regulations.
          </li>
          <li>
            I/We further undertake that, in case of any dispute of the property/floor by any person or agency, I/we absolve DJB of any legal battle in a court of law, as the mutation applied for relates to identification of user of the supply of potable water and not to the ownership of the property.
          </li>
          <li>
            I/We undertake that in case of any objection raised by the previous owner/occupier/user or any other person at any time over mutation of name, if DJB find it necessary on the basis of facts/information provided in the objection or appears to DJB as necessary on its own, DJB may cancel the mutation and revert the previous name in record.
          </li>
          <li>
            I/We have only Notarized GPA in my / our name and do not have complete chain of previous owners/registered sale deed of the same property. I am /we are the legal owner(s)/occupiers of the property. Electricity bill exist in my name and same is uploaded.
          </li>
          <li>
            I/We hereby declare/undertake that all the facts/information filled in the mutation application form and documents uploaded with the application form are correct and true.
          </li>
          <li>
            I am/We are responsible for any false record/information furnished and DJB may withdraw the services in case any information/document found to be false or disputed, besides any other action under the rules.
          </li>
        </ol>
      </div>

      {/* Action Bar - responsive stacked on mobile */}
      {isMobileView ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "16px" }}>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            style={{
              padding: "14px 20px",
              backgroundColor: !canSubmit ? "#ccc" : "#00497e",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: !canSubmit ? "not-allowed" : "pointer",
              fontWeight: "bold",
              fontSize: "15px",
              width: "100%",
              opacity: !canSubmit ? 0.6 : 1,
            }}
          >
            {isLoading ? t("Submitting...") : isEditFlow ? t("Resubmit Application") : t("Proceed")}
          </button>
          <button
            type="button"
            onClick={onBack}
            style={{
              padding: "12px 20px",
              backgroundColor: "#e0e0e0",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontWeight: "bold",
              width: "100%",
              fontSize: "14px",
            }}
          >
            ← {t("Edit Information")}
          </button>
        </div>
      ) : (
        <ActionBar>
          <button
            type="button"
            onClick={onBack}
            style={{
              padding: "10px 20px",
              backgroundColor: "#e0e0e0",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontWeight: "bold",
              marginRight: "12px",
            }}
          >
            ← {t("Edit Information")}
          </button>
          <SubmitBar
            label={isLoading ? t("Submitting...") : isEditFlow ? t("Resubmit Application") : t("Proceed")}
            onSubmit={handleSubmit}
            disabled={!canSubmit}
          />
        </ActionBar>
      )}

      {showToast && (
        <Toast
          error={showToast?.key === "error"}
          warning={showToast?.key === "warning"}
          label={t(showToast?.message)}
          onClose={() => setShowToast(null)}
          isDleteBtn={true}
        />
      )}
    </Card>
  );
};

export default Step4_Preview;