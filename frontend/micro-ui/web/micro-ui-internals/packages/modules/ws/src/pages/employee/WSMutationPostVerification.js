import React, { useState } from "react";
import { Card, Header, TextInput, SubmitBar, Toast, Loader, PDFSvg } from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import WSFeeEstimation from "../../../../templates/ApplicationDetails/components/WSFeeEstimation";
import ViewBreakup from "../../../../templates/ApplicationDetails/components/ViewBreakup";
import * as func from "../../utils";

const WSMutationPostVerification = () => {
  const { t } = useTranslation();
  const loggedInUser = Digit.UserService.getUser();
  const currentTenantId = Digit.ULBService.getCurrentTenantId() || "dl.djb";

  const [searchKno, setSearchKno] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerifiedSuccess, setIsVerifiedSuccess] = useState(false);
  const [toast, setToast] = useState(null);

  const [mutationApp, setMutationApp] = useState(null);
  const [detectedServiceType, setDetectedServiceType] = useState("WATER");
  const [propertyData, setPropertyData] = useState(null);
  const [docUrls, setDocUrls] = useState({});
  const [unmaskedDocs, setUnmaskedDocs] = useState({});

  const { data: wsFullDetails } = Digit.Hooks.ws.useWSDetailsPage(
    t,
    mutationApp?.tenantId || currentTenantId,
    mutationApp?.applicationNo,
    detectedServiceType,
    loggedInUser?.info,
    { enabled: !!mutationApp?.applicationNo },
  );

  const feeSection = wsFullDetails?.applicationDetails?.find((s) => s?.title === "WS_TASK_DETAILS_FEE_ESTIMATE") || null;

  const getMaskedName = (name) => {
    if (!name) return t("NA");
    return String(name)
      .split("")
      .map((char, idx) => (idx % 2 === 1 && char !== " " ? "*" : char))
      .join("");
  };

  const getMaskedPhone = (phone) => {
    if (!phone || String(phone).length < 10) return t("NA");
    const str = String(phone).replace(/\D/g, "").slice(-10);
    return `******${str.slice(-4)}`;
  };

  const getMaskedMeter = (meter) => {
    if (!meter || meter === "NA") return t("NA");
    const str = String(meter).trim();
    if (str.length <= 4) return "****";
    return `******${str.slice(-4)}`;
  };

  const maskDocNumber = (val) => {
    if (!val || val === "NA") return "";
    const str = String(val).trim();
    if (str.length <= 4) return str;
    return "*".repeat(str.length - 4) + str.slice(-4);
  };

  const getReasonName = (code) => {
    if (!code) return t("NA");
    if (code?.code) return t(code.i18nKey || code.name || code.code);
    const map = {
      SALE_PURCHASE: t("Purchase of Property"),
      DEVOLUTION_INHERITANCE: t("Inheritance"),
      OTHER: t("Devolution/Other"),
    };
    return map[code] || t(code);
  };

  const getDocLabel = (docType) => {
    const dt = (docType || "").toUpperCase();
    if (dt.includes("AADHAAR") || dt.includes("AADHAR")) return t("Aadhaar Card");
    if (dt.includes("PAN")) return t("PAN Card");
    if (dt.includes("VOTER")) return t("Voter ID");
    if (dt.includes("DRIVING") || dt.includes("DRVLC")) return t("Driving License");
    if (dt.includes("PASSPORT")) return t("Passport");
    if (dt.includes("SALE_DEED")) return t("Registered Sale Deed");
    if (dt.includes("GIFT_DEED")) return t("Gift Deed");
    if (dt.includes("WILL")) return t("Will");
    return t(docType, docType?.replace(/_/g, " "));
  };

  const isMutationRecord = (c) =>
    Boolean(c?.applicationType?.includes("MUTATION") || c?.applicationStatus?.includes("MUTATION") || c?.additionalDetails?.reasonForNameChange);

  const handleSearch = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const query = searchKno.trim();
    if (!query) {
      setToast({ key: "warning", message: t("Please enter Consumer / K No.") });
      return;
    }

    setIsSearching(true);
    setToast(null);
    setIsVerifiedSuccess(false);
    setMutationApp(null);
    setPropertyData(null);
    setDocUrls({});
    setUnmaskedDocs({});

    try {
      let foundConn = null;
      let detectedService = "WATER";

      // 1. Search Water by connectionNumber
      const wsRes = await Digit.WSService.search({
        tenantId: currentTenantId,
        filters: { connectionNumber: query },
        businessService: "WS",
      }).catch(() => null);
      const wsList = wsRes?.WaterConnection || [];
      if (wsList.length > 0) {
        // Prefer latest mutation application for this connection
        const mutList = wsList.filter(isMutationRecord);
        mutList.sort((a, b) => (b?.auditDetails?.createdTime || 0) - (a?.auditDetails?.createdTime || 0));
        foundConn = mutList[0] || null;
      }

      // 2. Fallback: search Water by applicationNumber
      if (!foundConn) {
        const wsAppRes = await Digit.WSService.search({
          tenantId: currentTenantId,
          filters: { applicationNumber: query },
          businessService: "WS",
        }).catch(() => null);
        const appList = wsAppRes?.WaterConnection || [];
        foundConn = appList.find(isMutationRecord) || null;
      }

      // 3. Fallback: search Sewerage by connectionNumber / applicationNumber
      if (!foundConn) {
        const swRes = await Digit.WSService.search({
          tenantId: currentTenantId,
          filters: { connectionNumber: query },
          businessService: "SW",
        }).catch(() => null);
        const swList = swRes?.SewerageConnections || [];
        const swMut = swList.filter(isMutationRecord);
        swMut.sort((a, b) => (b?.auditDetails?.createdTime || 0) - (a?.auditDetails?.createdTime || 0));
        if (swMut[0]) {
          foundConn = swMut[0];
          detectedService = "SEWERAGE";
        } else {
          const swAppRes = await Digit.WSService.search({
            tenantId: currentTenantId,
            filters: { applicationNumber: query },
            businessService: "SW",
          }).catch(() => null);
          const swAppMut = (swAppRes?.SewerageConnections || []).find(isMutationRecord);
          if (swAppMut) {
            foundConn = swAppMut;
            detectedService = "SEWERAGE";
          }
        }
      }

      if (!foundConn) {
        setIsSearching(false);
        setToast({ key: "error", message: t("No mutation application found for the entered Consumer / K No.") });
        return;
      }

      if (foundConn?.additionalDetails?.isOtpVerified !== true) {
        setIsSearching(false);
        setToast({
          key: "error",
          message: t("This K No. is not applicable for Post Verification. Kindly search another K No."),
        });
        return;
      }

      setDetectedServiceType(detectedService);
      setMutationApp(foundConn);

      // Fetch Property Details if propertyId exists
      if (foundConn.propertyId) {
        Digit.PTService.search({
          tenantId: foundConn.tenantId || currentTenantId,
          filters: { propertyIds: foundConn.propertyId },
          auth: true,
        })
          .then((ptRes) => {
            if (ptRes?.Properties?.[0]) setPropertyData(ptRes.Properties[0]);
          })
          .catch(() => {});
      }

      // Fetch file URLs for documents array
      const fileIds = (foundConn.documents || []).filter((d) => d?.fileStoreId && d?.status !== "INACTIVE").map((d) => d.fileStoreId);
      if (fileIds.length > 0) {
        const stateId = Digit.ULBService.getStateId();
        const fileRes = await Digit.UploadServices.Filefetch(fileIds, stateId).catch(() => null);
        if (fileRes?.data) {
          setDocUrls(fileRes.data);
        }
      }
    } catch (err) {
      console.error("Mutation Post Verification search error:", err);
      setToast({ key: "error", message: err?.response?.data?.Errors?.[0]?.message || t("Failed to search mutation application") });
    } finally {
      setIsSearching(false);
    }
  };

  const handleVerify = async () => {
    if (!mutationApp) return;
    setIsVerifying(true);
    setToast(null);

    const payload = {
      WaterConnection: {
        applicationNo: mutationApp.applicationNo,
        connectionNo: mutationApp.connectionNo,
        tenantId: mutationApp.tenantId || currentTenantId,
        status: mutationApp.status || "Active",
        applicationType: mutationApp.applicationType || "MUTATION_WATER_CONNECTION",
        inspectionInformation: {
          inspectionType: {
            code: "POST_VERIFICATION",
            i18nKey: "MUTATION_POST_VERIFICATIONN",
          },
          inspectionDate: Date.now(),
          inspectorName: loggedInUser?.info?.name || loggedInUser?.name || "",
        },
        additionalDetails: {
          mutationPostVerification: true,
        },
      },
    };

    try {
      let response = null;
      if (Digit?.WSService?.submitSiteInspection) {
        response = await Digit.WSService.submitSiteInspection(payload);
      } else if (Digit?.CustomService?.getResponse) {
        response = await Digit.CustomService.getResponse({
          url: "/ws-services/wc/site-inspection/_submit",
          data: payload,
        });
      }

      if (response?.Errors?.length > 0) {
        throw new Error(response.Errors[0].message || t("Verification failed"));
      }

      setIsVerifiedSuccess(true);
      setToast({ key: "success", message: t("Mutation Post Verification submitted successfully!") });
    } catch (err) {
      console.error("Mutation Post Verification submit error:", err);
      setToast({
        key: "error",
        message: err?.response?.data?.Errors?.[0]?.message || err?.message || t("Failed to submit Mutation Post Verification"),
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const addDetails = mutationApp?.additionalDetails || {};
  const transfereeHolder = mutationApp?.connectionHolders?.[0] || {};
  const transfereeName =
    [transfereeHolder?.name, transfereeHolder?.middleName, transfereeHolder?.lastName].filter(Boolean).join(" ") ||
    addDetails?.proposedNewConsumerName ||
    t("NA");

  const effectivePropertyData = propertyData || wsFullDetails?.propertyDetails || null;

  const registeredConsumerName = getMaskedName(
    addDetails?.existingUser ||
      addDetails?.ownerName ||
      effectivePropertyData?.owners?.[0]?.name ||
      mutationApp?.connectionHolders?.find((h) => h?.isPrimaryOwner)?.name ||
      mutationApp?.connectionHolders?.[0]?.name,
  );
  const registeredMobile = getMaskedPhone(
    addDetails?.ownerContactNumber || effectivePropertyData?.owners?.[0]?.mobileNumber || addDetails?.ownerMobileNumber || mutationApp?.mobileNumber,
  );
  const meterNo = getMaskedMeter(mutationApp?.meterId || addDetails?.meterNo || addDetails?.meterId);
  const propertyAddress = addDetails?.completeAddress || addDetails?.addressType || func.getAddress?.(effectivePropertyData?.address, t) || t("NA");

  const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  const isValidDocNum = (val, d) =>
    val &&
    typeof val === "string" &&
    val.trim() &&
    val.trim().toUpperCase() !== "NA" &&
    val.trim() !== d?.fileStoreId &&
    val.trim() !== d?.id &&
    !uuidRegex.test(val.trim());

  const activeDocs = Array.isArray(mutationApp?.documents)
    ? mutationApp.documents.filter((d) => {
        if (!d?.fileStoreId || d?.status === "INACTIVE") return false;
        const dt = (d?.documentType || "").toUpperCase();
        return !dt.includes("METER") && !dt.includes("SIGNATURE") && !dt.includes("SIGN");
      })
    : [];

  const rowStyle = {
    display: "grid",
    gridTemplateColumns: "260px 1fr",
    padding: "8px 0",
    borderBottom: "1px solid #f0f0f0",
    alignItems: "center",
    gap: "12px",
  };
  const labelStyle = { color: "#505A5F", fontSize: "14px", fontWeight: "500" };
  const valueStyle = { color: "#0B0C0C", fontSize: "14px", fontWeight: "600", wordBreak: "break-word" };
  const sectionHeadingStyle = { fontSize: "18px", fontWeight: "700", color: "#0B0C0C", margin: "24px 0 12px 0" };

  return (
    <>
      <Card>
        <form onSubmit={handleSearch} style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "flex-end" }}>
          <div style={{ flex: "1 1 280px", maxWidth: "420px" }}>
            <label style={{ display: "block", fontWeight: "600", marginBottom: "6px", fontSize: "14px" }}>
              {t("Consumer / K No.")} <span style={{ color: "#d32f2f" }}>*</span>
            </label>
            <TextInput
              value={searchKno}
              onChange={(e) => setSearchKno(e.target.value)}
              placeholder={t("Enter Consumer / K No.")}
              style={{ marginBottom: 0, width: "100%" }}
            />
          </div>
          <SubmitBar label={isSearching ? t("Searching...") : t("ES_COMMON_SEARCH", "Search")} submit={true} disabled={isSearching} />
        </form>
      </Card>

      {isSearching && <Loader />}

      {mutationApp && !isSearching && (
        <Card>
          {/* Application Header */}
          <div style={rowStyle}>
            <div style={labelStyle}>{t("PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", "Application ID")}</div>
            <div style={valueStyle}>{mutationApp.applicationNo || t("NA")}</div>
          </div>

          {/* Application Charges */}
          {feeSection && (
            <div style={{ marginTop: "20px" }}>
              <h3 style={sectionHeadingStyle}>{t(feeSection.title || "WS_TASK_DETAILS_FEE_ESTIMATE", "Application Charges")}</h3>
              <WSFeeEstimation wsAdditionalDetails={feeSection} workflowDetails={null} />
              <ViewBreakup wsAdditionalDetails={feeSection} workflowDetails={null} />
            </div>
          )}

          {/* Existing Consumer / Connection Details */}
          <h3 style={sectionHeadingStyle}>{t("WS_EXISTING_CONSUMER_DETAILS_HEADER", "Existing Consumer / Connection Details")}</h3>
          <div style={{ borderTop: "1px solid #e0e0e0" }}>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_ACK_COMMON_CONNECTION_NO", "Connection Number")}</div>
              <div style={valueStyle}>{mutationApp.connectionNo || t("NA")}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_REGISTERED_CONSUMER_NAME", "Registered Consumer Name")}</div>
              <div style={valueStyle}>{registeredConsumerName}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_REGISTERED_MOBILE_NUMBER", "Registered Mobile Number")}</div>
              <div style={valueStyle}>{registeredMobile}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_SERV_DETAIL_METER_NO", "Meter Number")}</div>
              <div style={valueStyle}>{meterNo}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_PROPERTY_ADDRESS_LABEL", "Property Address")}</div>
              <div style={valueStyle}>{propertyAddress}</div>
            </div>
          </div>

          {/* Transferee (New Owner) Details */}
          <h3 style={sectionHeadingStyle}>{t("WS_MUTATION_NEW_CONSUMER_DETAILS_HEADER", "Transferee (New Owner) Details")}</h3>
          <div style={{ borderTop: "1px solid #e0e0e0" }}>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_NEW_CONSUMER_NAME", "New Consumer Name")}</div>
              <div style={valueStyle}>{transfereeName}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("CORE_COMMON_MOBILE_NUMBER", "Mobile Number")}</div>
              <div style={valueStyle}>{transfereeHolder?.mobileNumber || addDetails?.newOwnerMobileNumber || t("NA")}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_EMAIL_ID", "Email ID")}</div>
              <div style={valueStyle}>{transfereeHolder?.emailId || addDetails?.emailId || t("NA")}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL", "Gender")}</div>
              <div style={valueStyle}>{transfereeHolder?.gender ? t(`GENDER_${transfereeHolder.gender}`, transfereeHolder.gender) : t("NA")}</div>
            </div>
            <div style={rowStyle}>
              <div style={labelStyle}>{t("WS_REASON_FOR_TRANSFER", "Reason for Name Change / Mutation")}</div>
              <div style={valueStyle}>{getReasonName(addDetails?.reasonForNameChange || addDetails?.reason)}</div>
            </div>
          </div>

          {/* Document Details */}
          <h3 style={sectionHeadingStyle}>{t("WS_COMMON_DOCUMENT_DETAILS", "Document Details")}</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "8px" }}>
            {activeDocs.length === 0 ? (
              <div style={{ color: "#666", fontSize: "14px" }}>{t("No documents available")}</div>
            ) : (
              activeDocs.map((doc, idx) => {
                const dt = (doc?.documentType || "").toUpperCase();
                const isIdentity =
                  dt.includes("IDENTITY") ||
                  dt.includes("AADHAAR") ||
                  dt.includes("PAN") ||
                  dt.includes("VOTER") ||
                  dt.includes("DRIVING") ||
                  dt.includes("PASSPORT");
                const rawNum = isValidDocNum(doc?.documentNumber, doc)
                  ? doc.documentNumber.trim()
                  : isValidDocNum(doc?.documentUid, doc)
                    ? doc.documentUid.trim()
                    : "";
                const fileUrl = docUrls[doc.fileStoreId]?.split(",")?.[0] || "";

                return (
                  <div key={doc.id || idx} style={{ padding: "12px", border: "1px solid #e0e0e0", borderRadius: "6px", backgroundColor: "#fafafa" }}>
                    <div style={{ fontWeight: "700", fontSize: "15px", marginBottom: "10px", color: "#0B0C0C" }}>
                      {isIdentity ? t("WS_IDENTITY_PROOF", "Proof of Identity") : t("WS_REASON_BASED_DOCUMENT", "Supporting Document")}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                      {fileUrl ? (
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            color: "#1f5fa8",
                            textDecoration: "none",
                            fontWeight: "600",
                          }}
                        >
                          <PDFSvg />
                          <span>{t("CS_COMMON_VIEW", "View")}</span>
                        </a>
                      ) : (
                        <PDFSvg />
                      )}
                      <div>
                        <div style={{ fontWeight: "600", fontSize: "14px", color: "#0B0C0C" }}>{getDocLabel(doc.documentType)}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#505A5F", marginTop: "2px" }}>
                          <span>{rawNum ? (unmaskedDocs[idx] ? rawNum : maskDocNumber(rawNum)) : t("NA")}</span>
                          {rawNum && (
                            <span
                              onClick={() => setUnmaskedDocs((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                              title={unmaskedDocs[idx] ? t("Hide") : t("Show")}
                              style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", color: "#505A5F" }}
                            >
                              {unmaskedDocs[idx] ? (
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                  <circle cx="12" cy="12" r="3" />
                                </svg>
                              ) : (
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                                  <line x1="1" y1="1" x2="23" y2="23" />
                                </svg>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Verify Action */}
          <div style={{ marginTop: "28px", display: "flex", justifyContent: "flex-end", gap: "12px", alignItems: "center" }}>
            {isVerifiedSuccess && <span style={{ color: "#28a745", fontWeight: "600", fontSize: "14px" }}>✓ {t("Verified Successfully")}</span>}
            <SubmitBar
              label={isVerifying ? t("Verifying...") : isVerifiedSuccess ? t("Verified") : t("Verify")}
              onSubmit={handleVerify}
              disabled={isVerifying || isVerifiedSuccess}
            />
          </div>
        </Card>
      )}

      {toast && (
        <Toast
          error={toast.key === "error"}
          warning={toast.key === "warning"}
          success={toast.key === "success"}
          label={toast.message}
          onClose={() => setToast(null)}
          isDleteBtn={true}
        />
      )}
    </>
  );
};

export default WSMutationPostVerification;
