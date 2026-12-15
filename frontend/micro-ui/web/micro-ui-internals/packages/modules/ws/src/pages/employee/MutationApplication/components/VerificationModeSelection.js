import React, { useState, useEffect } from "react";
import { useQuery } from "react-query";
import { Card, CheckBox, TextInput, Toast, Loader } from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { useLocation, useHistory } from "react-router-dom";
import * as func from "../../../../utils";

const VerificationModeSelection = ({
  t: propT,
  createdConnection: propCreatedConnection,
  applicationDetails: propApplicationDetails,
  formData: propFormData = {},
  resolvedServiceType: propResolvedServiceType,
  authMobileNumber: propAuthMobileNumber,
  isEditFlow: propIsEditFlow,
  onBack,
  onComplete,
}) => {
  const { t: hookT } = useTranslation();
  const t = propT || hookT;
  const location = useLocation();
  const history = useHistory();
  const queryParams = new URLSearchParams(location.search);

  const urlAppNo = queryParams.get("applicationNumber");
  const urlTenantId = queryParams.get("tenantId");
  const urlService = queryParams.get("service");
  const isEmployee = window.location.href.includes("/employee/");

  const tenantId = urlTenantId || Digit.ULBService.getCurrentTenantId() || "dl.djb";
  const stateAppData = location.state?.applicationData || null;

  const [sessionCreatedApp] = Digit.Hooks.useSessionStorage("MUTATION_CREATED_APP", null);
  const [, setGeneratedAppNo] = Digit.Hooks.useSessionStorage("MUTATION_APP_GENERATED_NO", null);
  const [, setSubmissionIsOtpVerified] = Digit.Hooks.useSessionStorage("MUTATION_APP_IS_OTP_VERIFIED", false);

  const initialConnection = propCreatedConnection || stateAppData || sessionCreatedApp || null;
  const targetAppNo = urlAppNo || initialConnection?.applicationNo;

  const resolvedService =
    propResolvedServiceType ||
    urlService ||
    (targetAppNo?.includes("SW") || initialConnection?.serviceType === "SEWERAGE" ? "SEWERAGE" : "WATER");
  const businessService = resolvedService.toUpperCase() === "SEWERAGE" ? "SW" : "WS";

  // Fetch application if not passed via props/state/session (e.g., direct link from My Applications or page reload)
  const { isLoading: isFetchingApp, data: fetchedApp } = useQuery(
    ["WS_MUTATION_VERIFICATION_APP", targetAppNo, tenantId, businessService],
    async () => {
      const res = await Digit.WSService.search({
        tenantId,
        filters: { applicationNumber: targetAppNo },
        businessService,
      });
      return businessService === "WS" ? res?.WaterConnection?.[0] : res?.SewerageConnections?.[0];
    },
    {
      enabled: !!targetAppNo && !initialConnection?.id,
    }
  );

  const activeConnection = initialConnection?.id ? initialConnection : fetchedApp || initialConnection || {};

  // Fetch existing connection if existing consumer's mobile is not on the mutation application
  const existingConnNo = activeConnection?.connectionNo;
  const hasExistingMobileOnApp = Boolean(
    propApplicationDetails?.applicationData?.connectionHolders?.[0]?.mobileNumber ||
      propApplicationDetails?.applicationData?.mobileNumber ||
      propAuthMobileNumber ||
      activeConnection?.additionalDetails?.ownerContactNumber ||
      activeConnection?.additionalDetails?.ownerMobileNumber ||
      activeConnection?.mobileNumber
  );

  const { isLoading: isFetchingExistingConn, data: existingConnData } = useQuery(
    ["WS_MUTATION_EXISTING_CONN_FOR_OTP", existingConnNo, tenantId, businessService],
    async () => {
      const res = await Digit.WSService.search({
        tenantId,
        filters: { connectionNumber: existingConnNo, searchType: "CONNECTION" },
        businessService,
      });
      const list = businessService === "WS" ? res?.WaterConnection : res?.SewerageConnections;
      return list?.find((c) => c.applicationStatus === "CONNECTION_ACTIVATED") || list?.[0] || null;
    },
    {
      enabled: !!existingConnNo && !hasExistingMobileOnApp,
    }
  );

  // Verification states
  const [selectedOption, setSelectedOption] = useState(null); // null | "OTP" | "WITHOUT_OTP"
  const [agreed, setAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showToast, setShowToast] = useState(null);

  // Existing Consumer OTP states
  const [existingOtpSent, setExistingOtpSent] = useState(false);
  const [isSendingExistingOtp, setIsSendingExistingOtp] = useState(false);
  const [existingTimeLeft, setExistingTimeLeft] = useState(0);
  const [existingOtp, setExistingOtp] = useState("");
  const [isVerifyingExisting, setIsVerifyingExisting] = useState(false);
  const [isExistingOtpVerified, setIsExistingOtpVerified] = useState(false);
  const [otpErrorExisting, setOtpErrorExisting] = useState("");

  // New Applicant OTP states
  const [newOtpSent, setNewOtpSent] = useState(false);
  const [isSendingNewOtp, setIsSendingNewOtp] = useState(false);
  const [newTimeLeft, setNewTimeLeft] = useState(0);
  const [newOtp, setNewOtp] = useState("");
  const [isVerifyingNew, setIsVerifyingNew] = useState(false);
  const [isNewOtpVerified, setIsNewOtpVerified] = useState(false);
  const [otpErrorNew, setOtpErrorNew] = useState("");

  // Email OTP states
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [isSendingEmailOtp, setIsSendingEmailOtp] = useState(false);
  const [emailTimeLeft, setEmailTimeLeft] = useState(0);
  const [emailOtp, setEmailOtp] = useState("");
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [isEmailOtpVerified, setIsEmailOtpVerified] = useState(false);
  const [otpErrorEmail, setOtpErrorEmail] = useState("");

  // Track if without-OTP notification OTP was sent to existing user
  const [withoutOtpNotified, setWithoutOtpNotified] = useState(false);

  const { mutate: waterUpdateMutation } = Digit.Hooks.ws.useWSApplicationActions("WATER");
  const { mutate: sewerageUpdateMutation } = Digit.Hooks.ws.useWSApplicationActions("SEWERAGE");

  const getMaskedPhone = (phone) => {
    if (!phone || String(phone).length < 10) return "NA";
    const str = String(phone).replace(/\D/g, "").slice(-10);
    return `******${str.slice(-4)}`;
  };

  // Resolve contact details
  const oldAppData = propApplicationDetails?.applicationData || existingConnData || {};
  const oldHolder = oldAppData?.connectionHolders?.find((h) => h?.isPrimaryOwner) || oldAppData?.connectionHolders?.[0] || {};
  const rawExistingMobile =
    oldHolder?.mobileNumber ||
    oldAppData?.mobileNumber ||
    propAuthMobileNumber ||
    activeConnection?.additionalDetails?.ownerContactNumber ||
    activeConnection?.additionalDetails?.ownerMobileNumber ||
    activeConnection?.mobileNumber ||
    "";
  const existingMobileNumber = String(rawExistingMobile).replace(/\D/g, "").slice(-10);
  const oldPhone = getMaskedPhone(existingMobileNumber);

  const newHolder = activeConnection?.connectionHolders?.[0] || {};
  const rawNewMobile = propFormData?.newOwnerMobileNumber || newHolder?.mobileNumber || activeConnection?.additionalDetails?.newOwnerMobileNumber || "";
  const newOwnerMobileNumber = String(rawNewMobile).replace(/\D/g, "").slice(-10);
  const newOwnerEmailAddress = String(
    propFormData?.newOwnerEmailAddress || newHolder?.emailId || activeConnection?.additionalDetails?.newOwnerEmailAddress || ""
  ).trim();
  const hasEmail = Boolean(newOwnerEmailAddress);

  // Countdown timers
  useEffect(() => {
    let timer;
    if (existingTimeLeft > 0) {
      timer = setTimeout(() => setExistingTimeLeft((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [existingTimeLeft]);

  useEffect(() => {
    let timer;
    if (newTimeLeft > 0) {
      timer = setTimeout(() => setNewTimeLeft((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [newTimeLeft]);

  useEffect(() => {
    let timer;
    if (emailTimeLeft > 0) {
      timer = setTimeout(() => setEmailTimeLeft((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [emailTimeLeft]);

  const sendOtpToExistingMobile = async (silent = false) => {
    if (!existingMobileNumber || existingMobileNumber.length < 10) {
      if (!silent) {
        setShowToast({
          key: "error",
          message: t("Registered mobile number not found for existing consumer"),
        });
      }
      return;
    }
    if (!silent) {
      setIsSendingExistingOtp(true);
      setOtpErrorExisting("");
    }

    try {
      const stateCode = Digit.ULBService.getStateId() || "dl";
      const userType = Digit.UserService.getType() ? Digit.UserService.getType().toUpperCase() : "CITIZEN";
      await Digit.UserService.sendOtp(
        {
          otp: {
            mobileNumber: existingMobileNumber,
            tenantId: stateCode,
            type: "register",
            userType: userType,
          },
        },
        stateCode
      );

      if (!silent) {
        setIsSendingExistingOtp(false);
        setExistingOtpSent(true);
        setExistingTimeLeft(30);
        setShowToast({
          key: "success",
          message: t("OTP sent successfully to existing consumer's registered mobile number."),
        });
      } else {
        setWithoutOtpNotified(true);
        setShowToast({
          key: "success",
          message: t("OTP sent to existing consumer's registered mobile number."),
        });
      }
    } catch (err) {
      if (!silent) {
        setIsSendingExistingOtp(false);
        setShowToast({
          key: "error",
          message: err?.response?.data?.Errors?.[0]?.message || err?.message || t("Failed to send OTP to existing consumer"),
        });
      }
    }
  };

  const handleSendExistingOtp = () => sendOtpToExistingMobile(false);

  const handleSendNewOtp = async () => {
    if (!newOwnerMobileNumber || newOwnerMobileNumber.length < 10) {
      setShowToast({
        key: "error",
        message: t("Valid mobile number not found for new applicant"),
      });
      return;
    }
    setIsSendingNewOtp(true);
    setOtpErrorNew("");

    try {
      const stateCode = Digit.ULBService.getStateId() || "dl";
      const userType = Digit.UserService.getType() ? Digit.UserService.getType().toUpperCase() : "CITIZEN";
      await Digit.UserService.sendOtp(
        {
          otp: {
            mobileNumber: newOwnerMobileNumber,
            tenantId: stateCode,
            type: "register",
            userType: userType,
          },
        },
        stateCode
      );

      setIsSendingNewOtp(false);
      setNewOtpSent(true);
      setNewTimeLeft(30);
      setShowToast({
        key: "success",
        message: t("OTP sent successfully to new applicant's mobile number."),
      });
    } catch (err) {
      setIsSendingNewOtp(false);
      setShowToast({
        key: "error",
        message: err?.response?.data?.Errors?.[0]?.message || err?.message || t("Failed to send OTP to new applicant"),
      });
    }
  };

  const handleSendEmailOtp = async () => {
    if (!newOwnerEmailAddress) {
      setShowToast({
        key: "error",
        message: t("Valid email address not found for new applicant"),
      });
      return;
    }
    setIsSendingEmailOtp(true);
    setOtpErrorEmail("");

    try {
      const stateCode = Digit.ULBService.getStateId() || "dl";
      const userType = Digit.UserService.getType() ? Digit.UserService.getType().toUpperCase() : "CITIZEN";
      await Digit.UserService.sendOtp(
        {
          otp: {
            email: newOwnerEmailAddress,
            tenantId: stateCode,
            type: "email_verification",
            userType: userType,
          },
        },
        stateCode
      );

      setIsSendingEmailOtp(false);
      setEmailOtpSent(true);
      setEmailTimeLeft(30);
      setShowToast({
        key: "success",
        message: t("OTP sent successfully to new applicant's email address."),
      });
    } catch (err) {
      setIsSendingEmailOtp(false);
      setShowToast({
        key: "error",
        message: err?.response?.data?.Errors?.[0]?.message || err?.message || t("Failed to send OTP to email"),
      });
    }
  };

  const handleSelectOption = (option) => {
    if (selectedOption === option) return;

    setExistingOtpSent(false);
    setNewOtpSent(false);
    setEmailOtpSent(false);
    setExistingOtp("");
    setNewOtp("");
    setEmailOtp("");
    setIsExistingOtpVerified(false);
    setIsNewOtpVerified(false);
    setIsEmailOtpVerified(false);
    setExistingTimeLeft(0);
    setNewTimeLeft(0);
    setEmailTimeLeft(0);
    setOtpErrorExisting("");
    setOtpErrorNew("");
    setOtpErrorEmail("");

    setSelectedOption(option);
  };

  const validateOtpResponse = (res) => {
    if (!res || (typeof res === "object" && Object.keys(res).length === 0)) {
      throw new Error(t("OTP validation unsuccessful"));
    }
    if (res?.error || res?.data?.error) {
      const errObj = res?.error || res?.data?.error;
      throw new Error(errObj?.fields?.[0]?.message || errObj?.message || t("Failed to verify OTP"));
    }
    if (res?.Errors || res?.data?.Errors) {
      const errObj = res?.Errors || res?.data?.Errors;
      throw new Error(errObj?.[0]?.message || t("Failed to verify OTP"));
    }
    if (res?.isSuccessful === false || res?.successful === false) {
      throw new Error(t("Invalid OTP"));
    }
  };

  const handleVerifyExistingOtp = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!existingOtp || existingOtp.length < 6) {
      setShowToast({ key: "warning", message: t("Please enter a valid 6-digit OTP") });
      return;
    }

    setIsVerifyingExisting(true);
    setOtpErrorExisting("");
    try {
      const stateCode = Digit.ULBService.getStateId() || "dl";
      const userType = Digit.UserService.getType() ? Digit.UserService.getType().toUpperCase() : "CITIZEN";
      const res = await Digit.UserService.validateOtp({
        otp: {
          otp: existingOtp,
          identity: existingMobileNumber,
          mobileNumber: existingMobileNumber,
          tenantId: stateCode,
          userType: userType,
        },
      });
      validateOtpResponse(res);
      setIsVerifyingExisting(false);
      setIsExistingOtpVerified(true);
      setShowToast({ key: "success", message: t("Existing consumer's OTP verified successfully!") });
    } catch (err) {
      setIsVerifyingExisting(false);
      const errMsg =
        err?.response?.data?.error?.fields?.[0]?.message ||
        err?.response?.data?.error?.message ||
        err?.response?.data?.Errors?.[0]?.message ||
        err?.message ||
        t("Invalid OTP for existing consumer");
      setOtpErrorExisting(errMsg);
      setShowToast({ key: "error", message: errMsg });
    }
  };

  const handleVerifyNewOtp = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!newOtp || newOtp.length < 6) {
      setShowToast({ key: "warning", message: t("Please enter a valid 6-digit OTP") });
      return;
    }

    setIsVerifyingNew(true);
    setOtpErrorNew("");
    try {
      const stateCode = Digit.ULBService.getStateId() || "dl";
      const userType = Digit.UserService.getType() ? Digit.UserService.getType().toUpperCase() : "CITIZEN";
      const res = await Digit.UserService.validateOtp({
        otp: {
          otp: newOtp,
          identity: newOwnerMobileNumber,
          mobileNumber: newOwnerMobileNumber,
          tenantId: stateCode,
          userType: userType,
        },
      });
      validateOtpResponse(res);
      setIsVerifyingNew(false);
      setIsNewOtpVerified(true);
      setShowToast({ key: "success", message: t("New applicant's OTP verified successfully!") });
    } catch (err) {
      setIsVerifyingNew(false);
      const errMsg =
        err?.response?.data?.error?.fields?.[0]?.message ||
        err?.response?.data?.error?.message ||
        err?.response?.data?.Errors?.[0]?.message ||
        err?.message ||
        t("Invalid OTP for new applicant");
      setOtpErrorNew(errMsg);
      setShowToast({ key: "error", message: errMsg });
    }
  };

  const handleVerifyEmailOtp = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!emailOtp || emailOtp.length < 6) {
      setShowToast({ key: "warning", message: t("Please enter a valid 6-digit OTP") });
      return;
    }

    setIsVerifyingEmail(true);
    setOtpErrorEmail("");
    try {
      const stateCode = Digit.ULBService.getStateId() || "dl";
      const userType = Digit.UserService.getType() ? Digit.UserService.getType().toUpperCase() : "CITIZEN";
      const res = await Digit.UserService.validateOtp({
        otp: {
          otp: emailOtp,
          identity: newOwnerEmailAddress,
          tenantId: stateCode,
          userType: userType,
        },
      });
      validateOtpResponse(res);
      setIsVerifyingEmail(false);
      setIsEmailOtpVerified(true);
      setShowToast({ key: "success", message: t("Email OTP verified successfully!") });
    } catch (err) {
      setIsVerifyingEmail(false);
      const errMsg =
        err?.response?.data?.error?.fields?.[0]?.message ||
        err?.response?.data?.error?.message ||
        err?.response?.data?.Errors?.[0]?.message ||
        err?.message ||
        t("Invalid OTP for email");
      setOtpErrorEmail(errMsg);
      setShowToast({ key: "error", message: errMsg });
    }
  };

  const isAllOtpVerified = isExistingOtpVerified && isNewOtpVerified;
  const isOtpComplete = selectedOption === "OTP" && isAllOtpVerified;
  const isWithoutOtp = selectedOption === "WITHOUT_OTP" && isNewOtpVerified;
  const canSubmit = agreed && !isSubmitting && (isOtpComplete || isWithoutOtp);

  const handleProceed = async () => {
    if (!canSubmit || !activeConnection?.id) return;

    setIsSubmitting(true);
    const isOtpVerified = selectedOption === "OTP" && isAllOtpVerified;
    const isWater = resolvedService.toUpperCase() === "WATER";
    const updateMutation = isWater ? waterUpdateMutation : sewerageUpdateMutation;

    const actionName =
      propIsEditFlow && activeConnection?.applicationStatus && activeConnection.applicationStatus !== "INITIATED"
        ? "RESUBMIT_APPLICATION"
        : "APPLY_MUTATION";

    let updatePayload = {
      ...activeConnection,
      dateEffectiveFrom: activeConnection?.dateEffectiveFrom || Date.now(),
      processInstance: {
        ...activeConnection?.processInstance,
        action: actionName,
      },
    };

    const existingDocs = activeConnection?.documents || [];
    if (updatePayload?.documents?.length > 0 && existingDocs.length > 0) {
      updatePayload.documents = func.mapExistingDocIdsToPayload(updatePayload.documents, existingDocs);
    }

    if (Digit?.Customizations?.WS?.customiseUpdatePayloadOfWS) {
      updatePayload = Digit.Customizations.WS.customiseUpdatePayloadOfWS(activeConnection, updatePayload, resolvedService);
    }

    if (isOtpVerified) {
      if (!updatePayload.additionalDetails) updatePayload.additionalDetails = {};
      updatePayload.additionalDetails.isOtpVerified = true;
    } else {
      if (updatePayload?.additionalDetails && "isOtpVerified" in updatePayload.additionalDetails) {
        delete updatePayload.additionalDetails.isOtpVerified;
      }
    }

    const reqDetailsUpdate = isWater
      ? { WaterConnection: updatePayload, reconnectRequest: false, disconnectRequest: false }
      : { SewerageConnection: updatePayload, reconnectRequest: false, disconnectRequest: false };

    updateMutation(reqDetailsUpdate, {
      onError: (error) => {
        setIsSubmitting(false);
        setShowToast({
          key: "error",
          message: error?.response?.data?.Errors?.[0]?.message || t("Failed to update workflow"),
        });
      },
      onSuccess: (updateData) => {
        setIsSubmitting(false);
        if (updateData instanceof Error || updateData?.isAxiosError || updateData?.response?.data?.Errors) {
          const apiErrors = updateData?.response?.data?.Errors;
          const errorMessage = apiErrors?.[0]?.message || updateData?.message || t("Failed to update workflow");
          setShowToast({ key: "error", message: errorMessage });
          return;
        }

        if (updateData?.Errors && updateData.Errors.length > 0) {
          setShowToast({ key: "error", message: updateData.Errors[0].message || t("Failed to update workflow") });
          return;
        }

        const newAppNo = isWater
          ? updateData?.WaterConnection?.[0]?.applicationNo || activeConnection?.applicationNo
          : updateData?.SewerageConnections?.[0]?.applicationNo || activeConnection?.applicationNo;

        if (onComplete) {
          onComplete({ applicationNo: newAppNo, isOtpVerified, updateData });
        } else {
          setSubmissionIsOtpVerified(!!isOtpVerified);
          setGeneratedAppNo(newAppNo);
          const basePath = isEmployee ? "/digit-ui/employee/ws/mutation-application" : "/digit-ui/citizen/ws/mutation-application";
          history.push(`${basePath}/submission`);
        }
      },
    });
  };

  if (isFetchingApp || isFetchingExistingConn) {
    return <Loader />;
  }

  const isMobileView = window.innerWidth < 768;
  const sectionStyle = {
    border: "1px solid #e0e0e0",
    borderRadius: "8px",
    padding: isMobileView ? "12px" : "16px",
    marginBottom: "16px",
  };

  return (
    <Card style={{ marginBottom: "20px", padding: isMobileView ? "12px" : undefined }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
        <h2 style={{ fontSize: isMobileView ? "15px" : "18px", fontWeight: "700", margin: 0 }}>
          {t("Verification Mode Selection")}
        </h2>
        {/* {targetAppNo && (
          <span style={{ fontSize: "13px", fontWeight: "600", color: "#00497e", backgroundColor: "#eef6fc", padding: "4px 10px", borderRadius: "4px" }}>
            {t("Application No")}: {targetAppNo}
          </span>
        )} */}
      </div>

      {/* Verification Selection Section */}
      <div
        style={{
          ...sectionStyle,
          borderLeft: "4px solid #00497e",
          backgroundColor: "#fcfdfe",
          marginBottom: "20px",
        }}
      >
        <p style={{ fontSize: isMobileView ? "12px" : "13px", color: "#555", marginBottom: "16px", lineHeight: "1.4" }}>
          {t("Please select one of the following mutually exclusive verification options before submitting your mutation application:")}
        </p>

        {/* Mutually Exclusive Options */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {/* Option 1 */}
          <div
            onClick={() => handleSelectOption("OTP")}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "12px",
              padding: isMobileView ? "12px" : "16px",
              borderRadius: "8px",
              border: selectedOption === "OTP" ? "2px solid #00497e" : "1px solid #dcdcdc",
              backgroundColor: selectedOption === "OTP" ? "#eef6fc" : "#ffffff",
              cursor: "pointer",
              transition: "all 0.2s ease-in-out",
              boxShadow: selectedOption === "OTP" ? "0 2px 6px rgba(0, 73, 126, 0.12)" : "none",
            }}
          >
            <input
              type="radio"
              id="opt_mutation_verify_otp"
              name="mutationVerificationOption"
              checked={selectedOption === "OTP"}
              onChange={() => handleSelectOption("OTP")}
              style={{ marginTop: "3px", width: "18px", height: "18px", cursor: "pointer", accentColor: "#00497e" }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <label
                  htmlFor="opt_mutation_verify_otp"
                  style={{
                    fontWeight: "bold",
                    fontSize: isMobileView ? "13px" : "15px",
                    color: "#00497e",
                    cursor: "pointer",
                    margin: 0,
                  }}
                >
                  {t("Option 1: Verify with OTP")}
                </label>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: "bold",
                    backgroundColor: "#e8f5e9",
                    color: "#2e7d32",
                    padding: "2px 8px",
                    borderRadius: "12px",
                    border: "1px solid #c8e6c9",
                  }}
                >
                  {t("Recommended")}
                </span>
              </div>
              <div style={{ fontSize: isMobileView ? "12px" : "13px", color: "#555", marginTop: "4px", lineHeight: "1.4" }}>
                {t(
                  "Sends OTP simultaneously to both existing consumer's registered mobile number and new applicant's mobile number. Both must be verified so that name change/mutation can be done instantly after payment processed."
                )}
              </div>
            </div>
          </div>

          {/* Option 2 */}
          <div
            onClick={() => handleSelectOption("WITHOUT_OTP")}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "12px",
              padding: isMobileView ? "12px" : "16px",
              borderRadius: "8px",
              border: selectedOption === "WITHOUT_OTP" ? "2px solid #00497e" : "1px solid #dcdcdc",
              backgroundColor: selectedOption === "WITHOUT_OTP" ? "#eef6fc" : "#ffffff",
              cursor: "pointer",
              transition: "all 0.2s ease-in-out",
              boxShadow: selectedOption === "WITHOUT_OTP" ? "0 2px 6px rgba(0, 73, 126, 0.12)" : "none",
            }}
          >
            <input
              type="radio"
              id="opt_mutation_without_otp"
              name="mutationVerificationOption"
              checked={selectedOption === "WITHOUT_OTP"}
              onChange={() => handleSelectOption("WITHOUT_OTP")}
              style={{ marginTop: "3px", width: "18px", height: "18px", cursor: "pointer", accentColor: "#00497e" }}
            />
            <div style={{ flex: 1 }}>
              <label
                htmlFor="opt_mutation_without_otp"
                style={{
                  fontWeight: "bold",
                  fontSize: isMobileView ? "13px" : "15px",
                  color: "#00497e",
                  cursor: "pointer",
                  margin: 0,
                  display: "block",
                }}
              >
                {t("Option 2: Verify New Applicant OTP Only")}
              </label>
              <div style={{ fontSize: isMobileView ? "12px" : "13px", color: "#555", marginTop: "4px", lineHeight: "1.4" }}>
                {t(
                  "Verify OTP sent to the new applicant's mobile number only. The application will undergo standard department inspection and verification after payment processed."
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Option 1: Expanded OTP Verification Section */}
        {selectedOption === "OTP" && (
          <div
            style={{
              marginTop: "20px",
              padding: isMobileView ? "14px" : "18px",
              backgroundColor: "#ffffff",
              borderRadius: "8px",
              border: "1px solid #cce5ff",
              borderLeft: "4px solid #00497e",
              boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h4 style={{ fontSize: isMobileView ? "14px" : "15px", fontWeight: "bold", color: "#00497e", margin: 0 }}>
                {t("OTP Verification Section")}
              </h4>
              <p style={{ fontSize: isMobileView ? "11px" : "12px", color: "#666", margin: "4px 0 0 0" }}>
                {hasEmail
                  ? t("Send and verify OTP for both mobile numbers to enable submission. Email verification is optional.")
                  : t("Send and verify OTP independently for each mobile number. Both must be verified to enable submission.")}
              </p>
            </div>

            {/* OTP Cards Grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: isMobileView ? "1fr" : "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "16px",
                marginBottom: "16px",
              }}
            >
              {/* Box 1: Existing Consumer */}
              <div
                style={{
                  border: isExistingOtpVerified ? "1px solid #c8e6c9" : "1px solid #e0e0e0",
                  backgroundColor: isExistingOtpVerified ? "#f4fbf5" : "#fafafa",
                  borderRadius: "8px",
                  padding: "14px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <div style={{ fontWeight: "bold", fontSize: isMobileView ? "12px" : "13px", color: "#333" }}>
                    1. {t("Existing Consumer Mobile")}
                  </div>
                  {isExistingOtpVerified && (
                    <span style={{ fontSize: "11px", fontWeight: "bold", backgroundColor: "#28a745", color: "#fff", padding: "2px 8px", borderRadius: "12px" }}>
                      ✓ {t("Verified")}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: isMobileView ? "11px" : "12px", color: "#666", marginBottom: "10px" }}>
                  {t("Registered Mobile")}: <strong>+91 {oldPhone}</strong>
                </div>

                {isExistingOtpVerified ? (
                  <div style={{ padding: "8px 12px", backgroundColor: "#e8f5e9", color: "#2e7d32", borderRadius: "4px", fontSize: isMobileView ? "12px" : "13px", fontWeight: "600" }}>
                    ✓ {t("Mobile number verified successfully")}
                  </div>
                ) : !existingOtpSent ? (
                  <div>
                    <p style={{ fontSize: isMobileView ? "11px" : "12px", color: "#555", margin: "0 0 10px 0" }}>
                      {t("Click Send OTP to send a 6-digit verification code to existing consumer's number.")}
                    </p>
                    <button
                      type="button"
                      onClick={handleSendExistingOtp}
                      disabled={isSendingExistingOtp}
                      style={{
                        padding: "10px 18px",
                        backgroundColor: isSendingExistingOtp ? "#ccc" : "#00497e",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: isSendingExistingOtp ? "not-allowed" : "pointer",
                        fontWeight: "bold",
                        fontSize: isMobileView ? "12px" : "13px",
                      }}
                    >
                      {isSendingExistingOtp ? t("Sending OTP...") : t("Send OTP")}
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <div style={{ flex: 1 }}>
                        <TextInput
                          value={existingOtp}
                          onChange={(e) => {
                            setOtpErrorExisting("");
                            setExistingOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleVerifyExistingOtp(e);
                          }}
                          placeholder={t("Enter 6-digit OTP")}
                          maxLength={6}
                          style={{ width: "100%", letterSpacing: "2px", fontWeight: "bold" }}
                          disabled={isVerifyingExisting}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleVerifyExistingOtp}
                        disabled={isVerifyingExisting || existingOtp.length < 6}
                        style={{
                          padding: "10px 16px",
                          backgroundColor: isVerifyingExisting || existingOtp.length < 6 ? "#ccc" : "#00497e",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "4px",
                          cursor: isVerifyingExisting || existingOtp.length < 6 ? "not-allowed" : "pointer",
                          fontWeight: "bold",
                          fontSize: isMobileView ? "12px" : "13px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {isVerifyingExisting ? t("Verifying...") : t("Verify")}
                      </button>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                      {otpErrorExisting ? <div style={{ color: "#d32f2f", fontSize: "11px", fontWeight: "500" }}>{otpErrorExisting}</div> : <div />}
                      <button
                        type="button"
                        onClick={handleSendExistingOtp}
                        disabled={isSendingExistingOtp || existingTimeLeft > 0}
                        style={{
                          background: "none",
                          border: "none",
                          color: isSendingExistingOtp || existingTimeLeft > 0 ? "#999" : "#00497e",
                          fontWeight: "bold",
                          fontSize: "12px",
                          cursor: isSendingExistingOtp || existingTimeLeft > 0 ? "not-allowed" : "pointer",
                          textDecoration: isSendingExistingOtp || existingTimeLeft > 0 ? "none" : "underline",
                          padding: 0,
                        }}
                      >
                        {isSendingExistingOtp ? t("Sending OTP...") : existingTimeLeft > 0 ? `${t("Resend OTP")} (${existingTimeLeft}s)` : t("Resend OTP")}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Box 2: New Applicant Mobile */}
              <div
                style={{
                  border: isNewOtpVerified ? "1px solid #c8e6c9" : "1px solid #e0e0e0",
                  backgroundColor: isNewOtpVerified ? "#f4fbf5" : "#fafafa",
                  borderRadius: "8px",
                  padding: "14px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <div style={{ fontWeight: "bold", fontSize: isMobileView ? "12px" : "13px", color: "#333" }}>
                    2. {t("New Applicant Mobile")}
                  </div>
                  {isNewOtpVerified && (
                    <span style={{ fontSize: "11px", fontWeight: "bold", backgroundColor: "#28a745", color: "#fff", padding: "2px 8px", borderRadius: "12px" }}>
                      ✓ {t("Verified")}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: isMobileView ? "11px" : "12px", color: "#666", marginBottom: "10px" }}>
                  {t("Applicant Mobile")}: <strong>+91 {getMaskedPhone(newOwnerMobileNumber)}</strong>
                </div>

                {isNewOtpVerified ? (
                  <div style={{ padding: "8px 12px", backgroundColor: "#e8f5e9", color: "#2e7d32", borderRadius: "4px", fontSize: isMobileView ? "12px" : "13px", fontWeight: "600" }}>
                    ✓ {t("Mobile number verified successfully")}
                  </div>
                ) : !newOtpSent ? (
                  <div>
                    <p style={{ fontSize: isMobileView ? "11px" : "12px", color: "#555", margin: "0 0 10px 0" }}>
                      {t("Click Send OTP to send a 6-digit verification code to new applicant's number.")}
                    </p>
                    <button
                      type="button"
                      onClick={handleSendNewOtp}
                      disabled={isSendingNewOtp}
                      style={{
                        padding: "10px 18px",
                        backgroundColor: isSendingNewOtp ? "#ccc" : "#00497e",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: isSendingNewOtp ? "not-allowed" : "pointer",
                        fontWeight: "bold",
                        fontSize: isMobileView ? "12px" : "13px",
                      }}
                    >
                      {isSendingNewOtp ? t("Sending OTP...") : t("Send OTP")}
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <div style={{ flex: 1 }}>
                        <TextInput
                          value={newOtp}
                          onChange={(e) => {
                            setOtpErrorNew("");
                            setNewOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleVerifyNewOtp(e);
                          }}
                          placeholder={t("Enter 6-digit OTP")}
                          maxLength={6}
                          style={{ width: "100%", letterSpacing: "2px", fontWeight: "bold" }}
                          disabled={isVerifyingNew}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleVerifyNewOtp}
                        disabled={isVerifyingNew || newOtp.length < 6}
                        style={{
                          padding: "10px 16px",
                          backgroundColor: isVerifyingNew || newOtp.length < 6 ? "#ccc" : "#00497e",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "4px",
                          cursor: isVerifyingNew || newOtp.length < 6 ? "not-allowed" : "pointer",
                          fontWeight: "bold",
                          fontSize: isMobileView ? "12px" : "13px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {isVerifyingNew ? t("Verifying...") : t("Verify")}
                      </button>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                      {otpErrorNew ? <div style={{ color: "#d32f2f", fontSize: "11px", fontWeight: "500" }}>{otpErrorNew}</div> : <div />}
                      <button
                        type="button"
                        onClick={handleSendNewOtp}
                        disabled={isSendingNewOtp || newTimeLeft > 0}
                        style={{
                          background: "none",
                          border: "none",
                          color: isSendingNewOtp || newTimeLeft > 0 ? "#999" : "#00497e",
                          fontWeight: "bold",
                          fontSize: "12px",
                          cursor: isSendingNewOtp || newTimeLeft > 0 ? "not-allowed" : "pointer",
                          textDecoration: isSendingNewOtp || newTimeLeft > 0 ? "none" : "underline",
                          padding: 0,
                        }}
                      >
                        {isSendingNewOtp ? t("Sending OTP...") : newTimeLeft > 0 ? `${t("Resend OTP")} (${newTimeLeft}s)` : t("Resend OTP")}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Box 3: New Applicant Email */}
              {hasEmail && (
                <div
                  style={{
                    border: isEmailOtpVerified ? "1px solid #c8e6c9" : "1px solid #e0e0e0",
                    backgroundColor: isEmailOtpVerified ? "#f4fbf5" : "#fafafa",
                    borderRadius: "8px",
                    padding: "14px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <div style={{ fontWeight: "bold", fontSize: isMobileView ? "12px" : "13px", color: "#333" }}>
                      3. {t("New Applicant Email")} <span style={{ fontWeight: "normal", color: "#666" }}>({t("Optional")})</span>
                    </div>
                    {isEmailOtpVerified && (
                      <span style={{ fontSize: "11px", fontWeight: "bold", backgroundColor: "#28a745", color: "#fff", padding: "2px 8px", borderRadius: "12px" }}>
                        ✓ {t("Verified")}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: isMobileView ? "11px" : "12px", color: "#666", marginBottom: "10px", wordBreak: "break-all" }}>
                    {t("Applicant Email")}: <strong>{newOwnerEmailAddress}</strong>
                  </div>

                  {isEmailOtpVerified ? (
                    <div style={{ padding: "8px 12px", backgroundColor: "#e8f5e9", color: "#2e7d32", borderRadius: "4px", fontSize: isMobileView ? "12px" : "13px", fontWeight: "600" }}>
                      ✓ {t("Email verified successfully")}
                    </div>
                  ) : !emailOtpSent ? (
                    <div>
                      <p style={{ fontSize: isMobileView ? "11px" : "12px", color: "#555", margin: "0 0 10px 0" }}>
                        {t("Click Send OTP to send a 6-digit verification code to new applicant's email address.")}
                      </p>
                      <button
                        type="button"
                        onClick={handleSendEmailOtp}
                        disabled={isSendingEmailOtp}
                        style={{
                          padding: "10px 18px",
                          backgroundColor: isSendingEmailOtp ? "#ccc" : "#00497e",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "4px",
                          cursor: isSendingEmailOtp ? "not-allowed" : "pointer",
                          fontWeight: "bold",
                          fontSize: isMobileView ? "12px" : "13px",
                        }}
                      >
                        {isSendingEmailOtp ? t("Sending OTP...") : t("Send OTP")}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <div style={{ flex: 1 }}>
                          <TextInput
                            value={emailOtp}
                            onChange={(e) => {
                              setOtpErrorEmail("");
                              setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleVerifyEmailOtp(e);
                            }}
                            placeholder={t("Enter 6-digit OTP")}
                            maxLength={6}
                            style={{ width: "100%", letterSpacing: "2px", fontWeight: "bold" }}
                            disabled={isVerifyingEmail}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleVerifyEmailOtp}
                          disabled={isVerifyingEmail || emailOtp.length < 6}
                          style={{
                            padding: "10px 16px",
                            backgroundColor: isVerifyingEmail || emailOtp.length < 6 ? "#ccc" : "#00497e",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "4px",
                            cursor: isVerifyingEmail || emailOtp.length < 6 ? "not-allowed" : "pointer",
                            fontWeight: "bold",
                            fontSize: isMobileView ? "12px" : "13px",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isVerifyingEmail ? t("Verifying...") : t("Verify")}
                        </button>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                        {otpErrorEmail ? <div style={{ color: "#d32f2f", fontSize: "11px", fontWeight: "500" }}>{otpErrorEmail}</div> : <div />}
                        <button
                          type="button"
                          onClick={handleSendEmailOtp}
                          disabled={isSendingEmailOtp || emailTimeLeft > 0}
                          style={{
                            background: "none",
                            border: "none",
                            color: isSendingEmailOtp || emailTimeLeft > 0 ? "#999" : "#00497e",
                            fontWeight: "bold",
                            fontSize: "12px",
                            cursor: isSendingEmailOtp || emailTimeLeft > 0 ? "not-allowed" : "pointer",
                            textDecoration: isSendingEmailOtp || emailTimeLeft > 0 ? "none" : "underline",
                            padding: 0,
                          }}
                        >
                          {isSendingEmailOtp ? t("Sending OTP...") : emailTimeLeft > 0 ? `${t("Resend OTP")} (${emailTimeLeft}s)` : t("Resend OTP")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Status Summary Banner */}
            {isAllOtpVerified ? (
              <div style={{ padding: "10px 14px", backgroundColor: "#e8f5e9", border: "1px solid #c8e6c9", borderRadius: "6px", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ color: "#2e7d32", fontSize: "16px", fontWeight: "bold" }}>✓</span>
                <span style={{ color: "#1b5e20", fontSize: isMobileView ? "12px" : "13px", fontWeight: "600" }}>
                  {t("Both mobile numbers verified successfully. Please review the declaration below to proceed with submission.")}
                </span>
              </div>
            ) : (
              <div style={{ padding: "10px 14px", backgroundColor: "#fff8e1", border: "1px solid #ffe082", borderRadius: "6px", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ color: "#f57f17", fontSize: "16px" }}>ℹ️</span>
                <span style={{ color: "#856404", fontSize: isMobileView ? "12px" : "13px" }}>
                  {t("Both existing consumer and new applicant mobile OTPs must be verified to enable final submission.")}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Option 2: New Applicant OTP Verification */}
        {selectedOption === "WITHOUT_OTP" && (
          <div
            style={{
              marginTop: "20px",
              padding: isMobileView ? "14px" : "18px",
              backgroundColor: "#ffffff",
              borderRadius: "8px",
              border: "1px solid #cce5ff",
              borderLeft: "4px solid #00497e",
              boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h4 style={{ fontSize: isMobileView ? "14px" : "15px", fontWeight: "bold", color: "#00497e", margin: 0 }}>
                {t("New Applicant OTP Verification")}
              </h4>
              <p style={{ fontSize: isMobileView ? "11px" : "12px", color: "#666", margin: "4px 0 0 0" }}>
                {hasEmail
                  ? t("Send and verify OTP for the new applicant's mobile number to proceed. Email verification is optional.")
                  : t("Send and verify OTP for the new applicant's mobile number to proceed.")}
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: isMobileView ? "1fr" : hasEmail ? "repeat(auto-fit, minmax(260px, 1fr))" : "1fr",
                gap: "16px",
              }}
            >
            <div
              style={{
                border: isNewOtpVerified ? "1px solid #c8e6c9" : "1px solid #e0e0e0",
                backgroundColor: isNewOtpVerified ? "#f4fbf5" : "#fafafa",
                borderRadius: "8px",
                padding: "14px",
                maxWidth: !hasEmail && !isMobileView ? "480px" : undefined,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                <div style={{ fontWeight: "bold", fontSize: isMobileView ? "12px" : "13px", color: "#333" }}>
                  {t("New Applicant Mobile")}
                </div>
                {isNewOtpVerified && (
                  <span style={{ fontSize: "11px", fontWeight: "bold", backgroundColor: "#28a745", color: "#fff", padding: "2px 8px", borderRadius: "12px" }}>
                    ✓ {t("Verified")}
                  </span>
                )}
              </div>
              <div style={{ fontSize: isMobileView ? "11px" : "12px", color: "#666", marginBottom: "10px" }}>
                {t("Applicant Mobile")}: <strong>+91 {getMaskedPhone(newOwnerMobileNumber)}</strong>
              </div>

              {isNewOtpVerified ? (
                <div style={{ padding: "8px 12px", backgroundColor: "#e8f5e9", color: "#2e7d32", borderRadius: "4px", fontSize: isMobileView ? "12px" : "13px", fontWeight: "600" }}>
                  ✓ {t("Mobile number verified successfully")}
                </div>
              ) : !newOtpSent ? (
                <div>
                  <p style={{ fontSize: isMobileView ? "11px" : "12px", color: "#555", margin: "0 0 10px 0" }}>
                    {t("Click Send OTP to send a 6-digit verification code to new applicant's mobile number.")}
                  </p>
                  <button
                    type="button"
                    onClick={handleSendNewOtp}
                    disabled={isSendingNewOtp}
                    style={{
                      padding: "10px 18px",
                      backgroundColor: isSendingNewOtp ? "#ccc" : "#00497e",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "4px",
                      cursor: isSendingNewOtp ? "not-allowed" : "pointer",
                      fontWeight: "bold",
                      fontSize: isMobileView ? "12px" : "13px",
                    }}
                  >
                    {isSendingNewOtp ? t("Sending OTP...") : t("Send OTP")}
                  </button>
                </div>
              ) : (
                <div>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <TextInput
                        value={newOtp}
                        onChange={(e) => {
                          setOtpErrorNew("");
                          setNewOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleVerifyNewOtp(e);
                        }}
                        placeholder={t("Enter 6-digit OTP")}
                        maxLength={6}
                        style={{ width: "100%", letterSpacing: "2px", fontWeight: "bold" }}
                        disabled={isVerifyingNew}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleVerifyNewOtp}
                      disabled={isVerifyingNew || newOtp.length < 6}
                      style={{
                        padding: "10px 16px",
                        backgroundColor: isVerifyingNew || newOtp.length < 6 ? "#ccc" : "#00497e",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: isVerifyingNew || newOtp.length < 6 ? "not-allowed" : "pointer",
                        fontWeight: "bold",
                        fontSize: isMobileView ? "12px" : "13px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {isVerifyingNew ? t("Verifying...") : t("Verify")}
                    </button>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                    {otpErrorNew ? <div style={{ color: "#d32f2f", fontSize: "11px", fontWeight: "500" }}>{otpErrorNew}</div> : <div />}
                    <button
                      type="button"
                      onClick={handleSendNewOtp}
                      disabled={isSendingNewOtp || newTimeLeft > 0}
                      style={{
                        background: "none",
                        border: "none",
                        color: isSendingNewOtp || newTimeLeft > 0 ? "#999" : "#00497e",
                        fontWeight: "bold",
                        fontSize: "12px",
                        cursor: isSendingNewOtp || newTimeLeft > 0 ? "not-allowed" : "pointer",
                        textDecoration: isSendingNewOtp || newTimeLeft > 0 ? "none" : "underline",
                        padding: 0,
                      }}
                    >
                      {isSendingNewOtp ? t("Sending OTP...") : newTimeLeft > 0 ? `${t("Resend OTP")} (${newTimeLeft}s)` : t("Resend OTP")}
                    </button>
                  </div>
                </div>
              )}
            </div>

              {/* Email OTP Verification in Option 2 */}
              {hasEmail && (
                <div
                  style={{
                    border: isEmailOtpVerified ? "1px solid #c8e6c9" : "1px solid #e0e0e0",
                    backgroundColor: isEmailOtpVerified ? "#f4fbf5" : "#fafafa",
                    borderRadius: "8px",
                    padding: "14px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <div style={{ fontWeight: "bold", fontSize: isMobileView ? "12px" : "13px", color: "#333" }}>
                      {t("New Applicant Email")} <span style={{ fontWeight: "normal", color: "#666" }}>({t("Optional")})</span>
                    </div>
                    {isEmailOtpVerified && (
                      <span style={{ fontSize: "11px", fontWeight: "bold", backgroundColor: "#28a745", color: "#fff", padding: "2px 8px", borderRadius: "12px" }}>
                        ✓ {t("Verified")}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: isMobileView ? "11px" : "12px", color: "#666", marginBottom: "10px", wordBreak: "break-all" }}>
                    {t("Applicant Email")}: <strong>{newOwnerEmailAddress}</strong>
                  </div>

                  {isEmailOtpVerified ? (
                    <div style={{ padding: "8px 12px", backgroundColor: "#e8f5e9", color: "#2e7d32", borderRadius: "4px", fontSize: isMobileView ? "12px" : "13px", fontWeight: "600" }}>
                      ✓ {t("Email verified successfully")}
                    </div>
                  ) : !emailOtpSent ? (
                    <div>
                      <p style={{ fontSize: isMobileView ? "11px" : "12px", color: "#555", margin: "0 0 10px 0" }}>
                        {t("Click Send OTP to send a 6-digit verification code to new applicant's email address.")}
                      </p>
                      <button
                        type="button"
                        onClick={handleSendEmailOtp}
                        disabled={isSendingEmailOtp}
                        style={{
                          padding: "10px 18px",
                          backgroundColor: isSendingEmailOtp ? "#ccc" : "#00497e",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "4px",
                          cursor: isSendingEmailOtp ? "not-allowed" : "pointer",
                          fontWeight: "bold",
                          fontSize: isMobileView ? "12px" : "13px",
                        }}
                      >
                        {isSendingEmailOtp ? t("Sending OTP...") : t("Send OTP")}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <div style={{ flex: 1 }}>
                          <TextInput
                            value={emailOtp}
                            onChange={(e) => {
                              setOtpErrorEmail("");
                              setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleVerifyEmailOtp(e);
                            }}
                            placeholder={t("Enter 6-digit OTP")}
                            maxLength={6}
                            style={{ width: "100%", letterSpacing: "2px", fontWeight: "bold" }}
                            disabled={isVerifyingEmail}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleVerifyEmailOtp}
                          disabled={isVerifyingEmail || emailOtp.length < 6}
                          style={{
                            padding: "10px 16px",
                            backgroundColor: isVerifyingEmail || emailOtp.length < 6 ? "#ccc" : "#00497e",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "4px",
                            cursor: isVerifyingEmail || emailOtp.length < 6 ? "not-allowed" : "pointer",
                            fontWeight: "bold",
                            fontSize: isMobileView ? "12px" : "13px",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isVerifyingEmail ? t("Verifying...") : t("Verify")}
                        </button>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                        {otpErrorEmail ? <div style={{ color: "#d32f2f", fontSize: "11px", fontWeight: "500" }}>{otpErrorEmail}</div> : <div />}
                        <button
                          type="button"
                          onClick={handleSendEmailOtp}
                          disabled={isSendingEmailOtp || emailTimeLeft > 0}
                          style={{
                            background: "none",
                            border: "none",
                            color: isSendingEmailOtp || emailTimeLeft > 0 ? "#999" : "#00497e",
                            fontWeight: "bold",
                            fontSize: "12px",
                            cursor: isSendingEmailOtp || emailTimeLeft > 0 ? "not-allowed" : "pointer",
                            textDecoration: isSendingEmailOtp || emailTimeLeft > 0 ? "none" : "underline",
                            padding: 0,
                          }}
                        >
                          {isSendingEmailOtp ? t("Sending OTP...") : emailTimeLeft > 0 ? `${t("Resend OTP")} (${emailTimeLeft}s)` : t("Resend OTP")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Prompt if no option selected yet */}
        {!selectedOption && (
          <div style={{ marginTop: "16px", padding: "10px 14px", backgroundColor: "#fff8e1", border: "1px solid #ffe082", borderRadius: "6px", display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ color: "#f57f17", fontSize: "16px" }}>⚠️</span>
            <span style={{ color: "#856404", fontSize: isMobileView ? "12px" : "13px", fontWeight: "500" }}>
              {t("Please choose either Option 1 (Verify with OTP) or Option 2 (Verify New Applicant OTP Only) to proceed with submission.")}
            </span>
          </div>
        )}
      </div>

      {/* Declaration */}
      <div
        style={{
          marginBottom: "20px",
          padding: isMobileView ? "12px" : "16px",
          backgroundColor: "#f8f9fa",
          borderRadius: "6px",
          border: "1px solid #e0e0e0",
        }}
      >
        <CheckBox
          label={t(
            "I hereby declare that the details provided above and documents uploaded are true and correct to the best of my knowledge."
          )}
          onChange={(e) => setAgreed(e.target.checked)}
          checked={agreed}
          style={isMobileView ? { fontSize: "12px" } : undefined}
        />
      </div>

      {/* Action Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexDirection: isMobileView ? "column" : "row", gap: "12px" }}>
        {onBack ? (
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
              width: isMobileView ? "100%" : "auto",
            }}
          >
            ← {t("Back")}
          </button>
        ) : (
          <div />
        )}
        <button
          type="button"
          onClick={handleProceed}
          disabled={!canSubmit}
          style={{
            padding: isMobileView ? "14px 20px" : "10px 24px",
            backgroundColor: canSubmit ? "#00497e" : "#cccccc",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: canSubmit ? "pointer" : "not-allowed",
            fontWeight: "bold",
            width: isMobileView ? "100%" : "auto",
          }}
        >
          {isSubmitting ? t("Submitting...") : t("Submit Application")}
        </button>
      </div>

      {showToast && (
        <Toast
          error={showToast.key === "error"}
          warning={showToast.key === "warning"}
          success={showToast.key === "success"}
          label={t(showToast.message)}
          onClose={() => setShowToast(null)}
          isDleteBtn={true}
        />
      )}
    </Card>
  );
};

export default VerificationModeSelection;
