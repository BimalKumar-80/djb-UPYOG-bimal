import React, { useState, useEffect, Fragment } from "react";
import { Card, CheckBox, ActionBar, SubmitBar, Toast } from "@djb25/digit-ui-react-components";
import { getOptionText } from "./optionText";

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
    if (code?.code) return getOptionText(t)(code.i18nKey);
    const map = { BLOOD_RELATION: t("WS_MUTATION_RELATION_BLOOD_SHORT", "Blood Relation"), LEGAL_HEIR: t("WS_MUTATION_RELATION_LEGAL_HEIR", "Legal Heir"), OTHER: t("WS_MUTATION_RELATION_OTHER", "Other") };
    return map[code] || code || "NA";
  };

  const getReasonName = (code) => {
    if (code?.code) return getOptionText(t)(code.i18nKey);
    const map = { SALE_PURCHASE: t("WS_MUTATION_REASON_SALE_PURCHASE", "Purchase of Property"), DEVOLUTION_INHERITANCE: t("WS_MUTATION_REASON_INHERITANCE", "Inheritance"), WILL: t("WS_MUTATION_REASON_WILL", "Will"), OTHER: t("WS_MUTATION_REASON_OTHER", "Devolution/Other") };
    return map[code] || code;
  };

  const getTaxHeadLabel = (code) => {
    if (!code) return t("WS_MUTATION_FEE_OTHER", "Fee");
    const map = {
      WS_MUTATION_FEE: t("WS_MUTATION_FEE", "Mutation Fee"),
      WS_WATER_ADVANCE: t("WS_MUTATION_WATER_ADVANCE", "Water Advance"),
      WS_OCCUPY_SECURITY_CHARGE: t("WS_MUTATION_SECURITY_DEPOSIT", "Security Deposit"),
      WS_MUTATION_TRADE_SECURITY: t("WS_MUTATION_TRADE_SECURITY_LABEL", "Trade Security"),
      SW_MUTATION_FEE: t("WS_MUTATION_FEE", "Mutation Fee"),
      SW_WATER_ADVANCE: t("WS_MUTATION_WATER_ADVANCE", "Water Advance"),
      SW_OCCUPY_SECURITY_CHARGE: t("WS_MUTATION_SECURITY_DEPOSIT", "Security Deposit"),
      SW_MUTATION_TRADE_SECURITY: t("WS_MUTATION_TRADE_SECURITY_LABEL", "Trade Security"),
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
          fontSize: "12px",
          fontWeight: "700",
          color: "#155724",
          backgroundColor: "#d4edda",
          border: "1px solid #c3e6cb",
          borderRadius: "12px",
          padding: "2px 8px",
        }}
      >
        {t("WS_MUTATION_UPDATED", "Updated")}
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
      setSlab(t("WS_MUTATION_SLAB_BLOOD", "Blood relation slab"));
    } else {
      setFee(1350);
      setTaxHeads([
        { taxHeadCode: "WS_MUTATION_TRADE_SECURITY", estimateAmount: 250.0 },
        { taxHeadCode: "WS_MUTATION_FEE", estimateAmount: 100.0 },
        { taxHeadCode: "WS_WATER_ADVANCE", estimateAmount: 1000.0 },
      ]);
      setSlab(t("WS_MUTATION_SLAB_OTHER", "Other Slab"));
    }
  }, [formData?.relationshipWithExistingConsumer, t]);

  // Ask the calculator for the fee of this application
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

        const relationCode = formData?.relationshipWithExistingConsumer?.code || formData?.relationshipWithExistingConsumer;
        const isBloodRelation = relationCode === "BLOOD_RELATION";

        if (isMounted) {
          if (isBloodRelation) {
            setFee(100);
            setTaxHeads([]);
            setSlab(t("WS_MUTATION_SLAB_BLOOD", "Blood relation slab"));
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

  const isMobileView = window.innerWidth <= 768;
  const sectionStyle = {
    border: "1px solid #e0e0e0",
    borderRadius: "8px",
    padding: isMobileView ? "12px" : "16px",
    marginBottom: "16px",
  };
  const labelStyle = { color: "#666", fontSize: isMobileView ? "12px" : "13px", marginBottom: "4px" };
  const valueStyle = { fontWeight: "bold", fontSize: isMobileView ? "13px" : "15px", wordBreak: "break-word" };
  const uploadDocStatusStyle = { fontSize: isMobileView ? "12px" : "14px", fontWeight: "bold" };

  const infoItem = (label, value) => (
    <div style={{ minWidth: 0 }}>
      <div style={labelStyle}>{label}</div>
      <div style={valueStyle}>{value}</div>
    </div>
  );

  return (
    <Card className="mutation-step-card">
      <div style={{ display: "flex", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
        <h2 className="mutation-start-title">
          {t("WS_MUTATION_PREVIEW_TITLE", "Preview and Declaration")}
        </h2>
      </div>

      {/* Property & Connection Summary */}
      <div style={{ ...sectionStyle }}>
        <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#1f5fa8", marginBottom: "12px" }}>
          {t("WS_COMMON_CONNECTION_DETAILS", "Connection Details")}
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobileView ? "1fr 1fr" : "repeat(auto-fill, minmax(180px, 1fr))",
            gap: isMobileView ? "12px" : "16px",
          }}
        >
          {infoItem(t("WS_CONNECTION_NO_LABEL", "Connection Number"), connectionNo)}
          {infoItem(t("WS_METER_NUMBER_LABEL", "Meter Number"), getMaskedMeterNumber(meterId))}
        </div>
      </div>

      {/* Existing Owner */}
      {!isEditFlow && (
        <div style={{ ...sectionStyle }}>
          <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#1f5fa8", marginBottom: "12px" }}>
            {t("WS_MUTATION_EXISTING_CONSUMER", "Existing Consumer Details")}
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobileView ? "1fr" : "repeat(auto-fill, minmax(200px, 1fr))",
              gap: isMobileView ? "12px" : "16px",
            }}
          >
            {infoItem(t("WS_MUTATION_REGISTERED_CONSUMER_NAME", "Registered Consumer Name"), oldName)}
            {infoItem(t("WS_MUTATION_REGISTERED_MOBILE_NUMBER", "Registered Mobile Number"), oldPhone)}
            {infoItem(t("WS_PROPERTY_ADDRESS_LABEL", "Property Address"), oldAddress)}
          </div>
        </div>
      )}

      {/* New Owner */}
      <div style={{ ...sectionStyle }}>
        <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#1f5fa8", marginBottom: "12px" }}>
          {t("WS_MUTATION_NEW_CONSUMER", "New Consumer Details")}
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobileView ? "1fr 1fr" : "repeat(auto-fill, minmax(180px, 1fr))",
            gap: isMobileView ? "12px" : "16px",
          }}
        >
          {infoItem(t("WS_MUTATION_NEW_CONSUMER_NAME", "New Consumer Name"), proposedNewConsumerName)}
          {infoItem(t("WS_MOBILE_NUMBER_LABEL", "Mobile Number"), newOwnerMobileNumber ? `+91 ${getMaskedPhone(newOwnerMobileNumber)}` : "NA")}
          {infoItem(t("WS_MUTATION_REASON", "Reason for Name Change"), getReasonName(reasonForNameChange))}
          {infoItem(t("WS_OWN_DETAIL_RELATIONSHIP_LABEL", "Relationship"), getRelationshipName(relationshipWithExistingConsumer))}
        </div>
      </div>

      {/* Uploaded Documents */}
      <div style={sectionStyle}>
        <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#1f5fa8", marginBottom: "14px" }}>
          {t("WS_MUTATION_UPLOADED_DOCUMENTS", "Uploaded Documents")}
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
              <div style={labelStyle}>{t("WS_DOCUMENT_TYPE_LABEL", "Document Type")}</div>
              <div style={valueStyle}>{identityProofType?.i18nKey ? getOptionText(t)(identityProofType.i18nKey) : t("WS_DOC_IDENTITY_PROOF", "Identity Proof")}</div>
            </div>

            <div>
              <div style={labelStyle}>{t("WS_MUTATION_DOCUMENT_NUMBER", "Document Number")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={valueStyle}>{showDocumentNumber ? (documentNumber || "NA") : getMaskedDocNumber(documentNumber)}</div>
                {documentNumber && documentNumber !== "NA" && (
                  <button
                    type="button"
                    onClick={() => setShowDocumentNumber((prev) => !prev)}
                    title={showDocumentNumber ? t("WS_MUTATION_HIDE_DOCUMENT_NUMBER", "Hide Document Number") : t("WS_MUTATION_SHOW_DOCUMENT_NUMBER", "Show Document Number")}
                    aria-label={showDocumentNumber ? t("WS_MUTATION_HIDE_DOCUMENT_NUMBER", "Hide Document Number") : t("WS_MUTATION_SHOW_DOCUMENT_NUMBER", "Show Document Number")}
                    className="mutation-link-button"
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
              <div style={labelStyle}>{t("WS_MUTATION_UPLOADED_FILE", "Uploaded File")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", overflowWrap: "anywhere" }}>
                  {identityFileName || t("WS_MUTATION_IDENTITY_FILE", "Identity Proof File")}
                </span>
                {renderUpdatedBadge("identityProofDocumentId", identityProofDocumentId)}
                {identityProofDocumentId && (
                  <button
                    type="button"
                    onClick={() => viewDocument(identityProofDocumentId)}
                    className="mutation-link-button"
                  >
                    {t("CS_COMMON_VIEW", "View")}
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
              <div style={labelStyle}>{t("WS_MUTATION_SUPPORTING_DOCUMENT_TYPE", "Supporting Document Type")}</div>
              <div style={valueStyle}>{getReasonName(reasonForNameChange)}</div>
            </div>

            <div>
              <div style={labelStyle}>{t("WS_MUTATION_UPLOADED_FILE", "Uploaded File")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", overflowWrap: "anywhere" }}>
                  {mutationFileName || t("WS_MUTATION_SUPPORTING_DOCUMENT_FILE", "Supporting Document File")}
                </span>
                {renderUpdatedBadge("saleDeedDocumentId", saleDeedDocumentId)}
                {saleDeedDocumentId && (
                  <button
                    type="button"
                    onClick={() => viewDocument(saleDeedDocumentId)}
                    className="mutation-link-button"
                  >
                    {t("CS_COMMON_VIEW", "View")}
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
                <div style={labelStyle}>{t("WS_DOCUMENT_TYPE_LABEL", "Document Type")}</div>
                <div style={valueStyle}>{t("WS_MUTATION_DEATH_CERTIFICATE", "Death Certificate")}</div>
              </div>

              <div>
                <div style={labelStyle}>{t("WS_MUTATION_UPLOADED_FILE", "Uploaded File")}</div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", overflowWrap: "anywhere" }}>
                    {deathCertificateFileName || t("WS_MUTATION_DEATH_CERTIFICATE", "Death Certificate")}
                  </span>
                  {renderUpdatedBadge("deathCertificateDocumentId", deathCertificateDocumentId)}
                  {deathCertificateDocumentId && (
                    <button
                      type="button"
                      onClick={() => viewDocument(deathCertificateDocumentId)}
                      className="mutation-link-button"
                    >
                      {t("CS_COMMON_VIEW", "View")}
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
                <div style={labelStyle}>{t("WS_DOCUMENT_TYPE_LABEL", "Document Type")}</div>
                <div style={valueStyle}>{t("WS_MUTATION_SURVIVING_MEMBER", "Surviving Member Certificate")}</div>
              </div>

              <div>
                <div style={labelStyle}>{t("WS_MUTATION_UPLOADED_FILE", "Uploaded File")}</div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: isMobileView ? "12px" : "13px", fontWeight: "600", color: "#333", overflowWrap: "anywhere" }}>
                    {survivalMemberFileName || t("WS_MUTATION_SURVIVING_MEMBER", "Surviving Member Certificate")}
                  </span>
                  {renderUpdatedBadge("survivalMemberDocumentId", survivalMemberDocumentId)}
                  {survivalMemberDocumentId && (
                    <button
                      type="button"
                      onClick={() => viewDocument(survivalMemberDocumentId)}
                      className="mutation-link-button"
                    >
                      {t("CS_COMMON_VIEW", "View")}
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
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
            <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#28a745", margin: 0 }}>
              {t("WS_MUTATION_FEE", "Mutation Fee")}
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
              ✓ {t("WS_MUTATION_ALREADY_PAID", "Already Paid")}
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
              {t("WS_MUTATION_FEE_STATUS", "Fee Status")}
            </div>
            <div style={{ ...valueStyle, color: "#155724", fontSize: isMobileView ? "14px" : "15px" }}>
              {t("WS_MUTATION_NO_PAYMENT_NEEDED", "No further payment needed")}
            </div>
          </div>

          <div style={{ marginTop: "8px", fontSize: isMobileView ? "12px" : "13px", color: "#155724" }}>
            {t("WS_MUTATION_NO_PAYMENT_TEXT", "You do not need to pay again to resubmit this application.")}
          </div>
        </div>
      ) : (
        <div
          style={{
            ...sectionStyle,
            backgroundColor: "#f2fff5",
            border: "1px solid #c3e6cb",
          }}
        >
          <h3 style={{ fontSize: isMobileView ? "13px" : "15px", fontWeight: "bold", color: "#28a745", marginBottom: "12px" }}>
            {t("WS_MUTATION_FEE", "Mutation Fee")}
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
              {t("WS_VIEW_BREAK_UP_TOTAL", "Total")}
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
        <div style={{ display: "flex", alignItems: "center", gap: "10px", fontWeight: "bold", fontSize: isMobileView ? "14px" : "15px", color: "#1f5fa8" }}>
          <CheckBox
            onChange={(e) => setAgreed(e.target.checked)}
            checked={agreed}
          />
          <span>{t("WS_MUTATION_DECLARATION", "Declaration and Undertaking")}</span>
        </div>
        <p style={{ marginLeft: "24px" }}>
          {t(
            "WS_MUTATION_DECLARATION_TEXT",
            "I/We have applied for ‘Mutation of name’ in Delhi Jal Board records for the water/sewer connection at the aforesaid address, with the associated K Number. I/We do hereby solemnly declare and undertake as under:",
          )}
        </p>
        <ol style={{ margin: 0, paddingLeft: "36px", listStyleType: "decimal", display: "flex", flexDirection: "column", gap: "8px" }}>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_1",
              "I/We understand that mutation of name in DJB records is only for identification of the present consumer/user and does not confer or establish any ownership, title or occupancy rights in the property/floor.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_2",
              "I am/We are the current legal owner(s)/occupant(s) of the property/floor on which I/we have applied for mutation of name.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_3",
              "I/We declare that there is no dispute regarding the property/floor, and there is no stay from any court of law against the use of the water/sewer connection.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_4",
              "I/We further undertake to pay the applicable mutation fee and water/sewer utility charges as and when demanded by DJB against this connection for which mutation is being requested. In the event of non-payment of charges by the due date, DJB shall be at liberty to disconnect the water/sewer services being provided to me/us, in accordance with the applicable rules and regulations.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_5",
              "I/We further undertake that, in case of any dispute regarding the property/floor by any person or agency, I/we absolve DJB of any legal battle in a court of law, as the mutation applied for relates to identification of the user of the supply of potable water and not to the ownership of the property.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_6",
              "I/We undertake that in case of any objection raised by the previous owner/occupier/user or any other person at any time over mutation of name, if DJB finds it necessary on the basis of facts/information provided in the objection, or considers it necessary on its own, DJB may cancel the mutation and restore the previous name in its records.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_7",
              "I/We have only a notarized GPA in my/our name and do not have the complete chain of previous owners/registered sale deed of the same property. I am/We are the legal owner(s)/occupier(s) of the property. An electricity bill exists in my/our name and the same is uploaded.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_8",
              "I/We hereby declare/undertake that all the facts/information filled in the mutation application form and documents uploaded with the application form are correct and true.",
            )}
          </li>
          <li>
            {t(
              "WS_MUTATION_DECLARATION_9",
              "I am/We are responsible for any false record/information furnished and DJB may withdraw the services in case any information/document is found to be false or disputed, besides any other action under the rules.",
            )}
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
            className="mutation-button"
          >
            {isLoading ? t("WS_COMMON_SUBMITTING", "Submitting...") : isEditFlow ? t("WS_MUTATION_RESUBMIT", "Resubmit Application") : t("WS_MUTATION_PROCEED", "Proceed")}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="mutation-button secondary"
          >
            {t("WS_MUTATION_EDIT_DETAILS", "Edit Details")}
          </button>
        </div>
      ) : (
        <ActionBar className="mutation-action-bar">
          <button
            type="button"
            onClick={onBack}
            className="mutation-button secondary"
          >
            {t("WS_MUTATION_EDIT_DETAILS", "Edit Details")}
          </button>
          <SubmitBar
            label={isLoading ? t("WS_COMMON_SUBMITTING", "Submitting...") : isEditFlow ? t("WS_MUTATION_RESUBMIT", "Resubmit Application") : t("WS_MUTATION_PROCEED", "Proceed")}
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