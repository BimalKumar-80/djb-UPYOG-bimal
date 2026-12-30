import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { RadioButtons, Dropdown, Loader, Label, TextInput, Toast, OTPInput } from "@djb25/digit-ui-react-components";

const getMaskedPhone = (phone) => {
  if (!phone || phone.length < 10) return "NA";
  return `******${phone.slice(-4)}`;
};

const getDocSizeInfo = (doc) => {
  const code = (doc?.code || "").toUpperCase();
  if (code === "OWNER.APPLICANTPHOTO" || code.includes("PHOTO")) {
    return { maxSizeText: "200KB", formatsText: "JPEG" };
  }
  if (code === "OWNER.OWNERSHIPPROOF" || code.includes("OWNERSHIP")) {
    return { maxSizeText: "5MB", formatsText: "PDF" };
  }
  return { maxSizeText: "1MB", formatsText: "PDF, JPEG" };
};

const getAddress = (address, t, property) => {
  if (!address && !property) return "";
  const addrObj = typeof address === "object" && address !== null ? address : {};
  const propAddr = property?.address || {};
  const addDetails = property?.additionalDetails || property?.address?.additionalDetails || {};

  const parts = [];

  // 1. House No / Door No
  const houseNo =
    addrObj?.doorNo ||
    addrObj?.houseNo ||
    addrObj?.houseDoorNo ||
    propAddr?.doorNo ||
    propAddr?.houseNo ||
    propAddr?.houseDoorNo ||
    property?.doorNo ||
    property?.houseNo ||
    "";
  if (houseNo && String(houseNo).trim() && String(houseNo).trim() !== "NA") {
    parts.push(String(houseNo).trim());
  }

  // 1b. Floor Number
  const floorVal =
    addrObj?.noOfFloors ||
    addrObj?.numberOfFloors ||
    addrObj?.floorNo ||
    propAddr?.noOfFloors ||
    propAddr?.numberOfFloors ||
    propAddr?.floorNo ||
    addDetails?.noOfFloors ||
    addDetails?.numberOfFloors ||
    property?.noOfFloors ||
    property?.numberOfFloors ||
    "";
  const floorText = typeof floorVal === "object" ? floorVal?.name || floorVal?.code || "" : String(floorVal || "");
  if (floorText && floorText.trim() && floorText.trim() !== "NA") {
    parts.push(floorText.trim());
  }

  // 2. Building / Colony Name
  const building =
    addrObj?.buildingName || addrObj?.buildingColonyName || propAddr?.buildingName || propAddr?.buildingColonyName || property?.buildingName || "";
  if (building && String(building).trim() && String(building).trim() !== "NA") {
    parts.push(String(building).trim());
  }

  // 3. Street / Street Name / AddressLine1
  const street =
    addrObj?.street ||
    addrObj?.streetName ||
    addrObj?.addressLine1 ||
    propAddr?.street ||
    propAddr?.streetName ||
    propAddr?.addressLine1 ||
    property?.street ||
    property?.addressLine1 ||
    "";
  if (street && String(street).trim() && String(street).trim() !== "NA") {
    parts.push(String(street).trim());
  }

  // 4. AddressLine2
  const addressLine2 = addrObj?.addressLine2 || propAddr?.addressLine2 || property?.addressLine2 || "";
  if (addressLine2 && String(addressLine2).trim() && String(addressLine2).trim() !== "NA") {
    parts.push(String(addressLine2).trim());
  }

  // 5. Landmark
  const landmark = addrObj?.landmark || addrObj?.landmarkName || propAddr?.landmark || propAddr?.landmarkName || property?.landmark || "";
  if (landmark && String(landmark).trim() && String(landmark).trim() !== "NA") {
    parts.push(String(landmark).trim());
  }

  // 6. Locality
  const tenantId = addrObj?.tenantId || propAddr?.tenantId || property?.tenantId || Digit.ULBService.getCurrentTenantId();
  const localityRaw = addrObj?.locality || propAddr?.locality || property?.locality;
  const localityCode = localityRaw?.code || (typeof localityRaw === "string" ? localityRaw : null);

  let localityText = "";
  if (localityCode && Digit.Utils?.pt?.getMohallaLocale) {
    const locLocale = Digit.Utils.pt.getMohallaLocale(localityCode, tenantId);
    localityText = t ? t(locLocale) : locLocale;
  }
  if (!localityText || localityText === localityCode) {
    localityText = localityRaw?.name || localityRaw?.code || "";
  }
  if (localityText && String(localityText).trim() && String(localityText).trim() !== "NA") {
    parts.push(String(localityText).trim());
  }

  // 7. Assembly
  const assemblyVal =
    addrObj?.assembly ||
    addrObj?.Assembly ||
    addrObj?.actualAssembly ||
    addrObj?.additionalDetails?.assembly ||
    propAddr?.assembly ||
    propAddr?.Assembly ||
    propAddr?.actualAssembly ||
    addDetails?.assembly ||
    property?.assembly ||
    "";
  const assemblyText = typeof assemblyVal === "object" ? assemblyVal?.name || assemblyVal?.code || "" : String(assemblyVal || "");
  if (assemblyText && assemblyText.trim() && assemblyText.trim() !== "NA") {
    parts.push(assemblyText.trim());
  }

  // 8. Zone
  const zoneVal =
    addrObj?.zone ||
    addrObj?.Zone ||
    addrObj?.actualZone ||
    addrObj?.additionalDetails?.zone ||
    propAddr?.zone ||
    propAddr?.Zone ||
    propAddr?.actualZone ||
    addDetails?.zone ||
    property?.zone ||
    "";
  const zoneText = typeof zoneVal === "object" ? zoneVal?.name || zoneVal?.code || "" : String(zoneVal || "");
  if (zoneText && zoneText.trim() && zoneText.trim() !== "NA") {
    parts.push(zoneText.trim());
  }

  // 9. Ward
  const wardVal =
    addrObj?.ward ||
    addrObj?.Ward ||
    addrObj?.block ||
    addrObj?.Block ||
    addrObj?.actualWard ||
    addrObj?.additionalDetails?.ward ||
    addrObj?.additionalDetails?.block ||
    propAddr?.ward ||
    propAddr?.Ward ||
    propAddr?.block ||
    propAddr?.Block ||
    propAddr?.actualWard ||
    addDetails?.ward ||
    property?.ward ||
    "";
  const wardText = typeof wardVal === "object" ? wardVal?.name || wardVal?.code || "" : String(wardVal || "");
  if (wardText && wardText.trim() && wardText.trim() !== "NA") {
    parts.push(wardText.trim());
  }

  // 10. City
  let cityText = "";
  if (tenantId && Digit.Utils?.pt?.getCityLocale) {
    const cityLocale = Digit.Utils.pt.getCityLocale(tenantId);
    cityText = t ? t(cityLocale) : cityLocale;
  }
  if (!cityText || cityText === tenantId) {
    cityText = addrObj?.city || propAddr?.city || tenantId || "";
  }
  if (cityText && String(cityText).trim() && String(cityText).trim() !== "NA") {
    parts.push(String(cityText).trim());
  }

  // 11. Pincode
  const pincode = addrObj?.pincode || addrObj?.pinCode || propAddr?.pincode || propAddr?.pinCode || property?.pincode || "";
  if (pincode && String(pincode).trim() && String(pincode).trim() !== "NA") {
    parts.push(String(pincode).trim());
  }

  // Deduplicate parts case-insensitively while preserving order
  const uniqueParts = [];
  parts.forEach((p) => {
    if (p && !uniqueParts.some((existing) => existing.toLowerCase() === p.toLowerCase())) {
      uniqueParts.push(p);
    }
  });

  return uniqueParts.join(", ");
};

const WSInfoPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isEmployee = window.location.href.includes("/employee");
  const user = Digit.UserService.getUser();
  const userMobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user.info.userName : user?.info?.mobileNumber;

  const radioOptions = [
    { code: "YES", name: "Yes" },
    { code: "NO", name: "No" },
  ];

  const searchParams = new URLSearchParams(location.search);
  const isFromPropertyCreate =
    Boolean(
      location?.state?.property || location?.state?.propertyId || location?.state?.hasProperty === "YES" || location?.state?.fromPropertyCreate,
    ) ||
    searchParams.get("hasProperty") === "YES" ||
    Boolean(searchParams.get("propertyId"));

  const createdProperty = location?.state?.property;
  const createdPropertyId = location?.state?.propertyId || searchParams.get("propertyId");

  const [hasProperty, setHasProperty] = useState(isFromPropertyCreate ? radioOptions[0] : radioOptions[1]);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [searchMobileNumber, setSearchMobileNumber] = useState(
    createdProperty?.owners?.[0]?.mobileNumber || location?.state?.mobileNumber || (isEmployee ? "" : userMobileNumber || ""),
  );
  const [showOtpVerification, setShowOtpVerification] = useState(false);
  const [otp, setOtp] = useState("");
  const [isOtpSending, setIsOtpSending] = useState(false);
  const [isOtpVerifying, setIsOtpVerifying] = useState(false);
  const [showToast, setShowToast] = useState(null);
  const [isMobileVerified, setIsMobileVerified] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showDocsChecklist, setShowDocsChecklist] = useState(true);
  const hasAutoSelected = React.useRef(false);
  const autoProceedAfterOtpRef = React.useRef(false);

  useEffect(() => {
    let timer;
    if (timeLeft > 0) {
      timer = setTimeout(() => setTimeLeft(timeLeft - 1), 8000);
    }
    return () => clearTimeout(timer);
  }, [timeLeft]);

  useEffect(() => {
    if (!showToast) return;
    const timer = setTimeout(() => {
      setShowToast(null);
    }, showToast?.duration || 5000);
    return () => clearTimeout(timer);
  }, [showToast]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("hasProperty") || params.has("propertyId")) {
      const paramPropId = params.get("propertyId");
      const paramHasProp = params.get("hasProperty");
      params.delete("hasProperty");
      params.delete("propertyId");
      const nextSearch = params.toString();
      navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ""}`, {
        replace: true,
        state: {
          ...location.state,
          ...(paramPropId && !location?.state?.propertyId ? { propertyId: paramPropId } : {}),
          ...(paramHasProp === "YES" ? { hasProperty: "YES", fromPropertyCreate: true } : {}),
        },
      });
      return;
    }

    if (isFromPropertyCreate) {
      setHasProperty(radioOptions[0]);
      if (createdProperty?.owners?.[0]?.mobileNumber) {
        setSearchMobileNumber(createdProperty.owners[0].mobileNumber);
      } else if (location?.state?.mobileNumber) {
        setSearchMobileNumber(location.state.mobileNumber);
      }
    } else {
      setHasProperty(radioOptions[1]);
    }
    sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
  }, [location.search, location.state]);

  const tenantId = Digit.ULBService.getCurrentTenantId();
  const stateId = Digit.ULBService.getStateId();
  const { isLoading: wsDocsLoading, data: wsDocs } = Digit.Hooks.ws.WSSearchMdmsTypes.useWSServicesNewMasters(stateId, "NewWSDocuments");

  const { data: propByIdData } = Digit.Hooks.pt.usePropertySearch(
    { filters: { propertyIds: createdPropertyId }, tenantId: tenantId },
    {
      filters: { propertyIds: createdPropertyId },
      tenantId: tenantId,
      enabled: Boolean(isFromPropertyCreate && createdPropertyId && !createdProperty),
    },
  );

  useEffect(() => {
    if (propByIdData?.Properties?.[0]) {
      const prop = propByIdData.Properties[0];
      if (prop.owners?.[0]?.mobileNumber && !searchMobileNumber) {
        setSearchMobileNumber(prop.owners[0].mobileNumber);
      }
    }
  }, [propByIdData]);
  const mobileNumberToSearch = searchMobileNumber;

  const { isLoading, data: propertyDetails } = Digit.Hooks.pt.usePropertySearch(
    { filters: { mobileNumber: mobileNumberToSearch }, tenantId: tenantId },
    {
      filters: { mobileNumber: mobileNumberToSearch },
      tenantId: tenantId,
      enabled: hasProperty?.code === "YES" && mobileNumberToSearch?.length === 10 && isMobileVerified ? true : false,
    },
  );

  useEffect(() => {
    if (!isMobileVerified) {
      hasAutoSelected.current = false;
      return;
    }

    if (propertyDetails?.Properties && propertyDetails.Properties.length > 0) {
      const sorted = [...propertyDetails.Properties].sort((a, b) => {
        const timeA = a?.auditDetails?.createdTime || a?.createdTime || 0;
        const timeB = b?.auditDetails?.createdTime || b?.createdTime || 0;
        return timeB - timeA;
      });

      // Target property is either the createdPropertyId (if coming from create property) or the newest property (sorted[0])
      const target = (createdPropertyId && sorted.find((p) => p.propertyId === createdPropertyId)) || (!hasAutoSelected.current ? sorted[0] : null);

      if (target && (!selectedProperty || selectedProperty.propertyId !== target.propertyId)) {
        const fullAddr = getAddress(target.address, t, target);
        const formatted = {
          ...target,
          displayName: fullAddr ? `${fullAddr}` : "",
        };
        setSelectedProperty(formatted);
        sessionStorage.setItem("WS_OTP_VERIFIED_PROPERTY_ID", target.propertyId);
        hasAutoSelected.current = true;
      }
    }
  }, [isMobileVerified, propertyDetails, createdPropertyId, t]);

  useEffect(() => {
    if (autoProceedAfterOtpRef.current && isMobileVerified && hasProperty?.code === "YES" && selectedProperty?.propertyId) {
      const timer = setTimeout(() => {
        autoProceedAfterOtpRef.current = false;
        proceedToNext(selectedProperty);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isMobileVerified, hasProperty?.code, selectedProperty]);

  const proceedToNext = (propOverride) => {
    const targetProp = propOverride || selectedProperty;
    sessionStorage.removeItem("Digit.PT_CREATE_EMP_WS_NEW_FORM");
    const isEmployee = window.location.href.includes("/employee");
    const baseUrl = isEmployee ? "/digit-ui/employee/ws" : "/digit-ui/citizen/ws";
    if (hasProperty?.code === "YES" && targetProp) {
      // Bind the OTP verification to the property selected before verification.
      sessionStorage.setItem("WS_OTP_VERIFIED_PROPERTY_ID", targetProp.propertyId);
      navigate(`${baseUrl}/old-application`, {
        state: {
          propertyId: targetProp.propertyId,
          property: targetProp,
        },
      });
    } else {
      navigate(`${baseUrl}/old-application`);
    }
  };

  const handleSendOtp = async (e) => {
    if (e) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
    }
    setIsOtpSending(true);
    try {
      const userType = Digit.UserService.getType() ? Digit.UserService.getType().toUpperCase() : isEmployee ? "EMPLOYEE" : "CITIZEN";
      const payload = {
        otp: {
          mobileNumber: mobileNumberToSearch,
          tenantId: "dl",
          type: "register",
          userType: "EMPLOYEE",
        },
      };

      const response = await Digit.UserService.sendOtp(payload, "dl");
      if (!response) {
        setIsOtpSending(false);
        setShowToast({ key: "error", message: t("Failed to send OTP (No response)") });
        return;
      }
      if (response?.error || response?.data?.error) {
        const errObj = response?.error || response?.data?.error;
        setIsOtpSending(false);
        setShowToast({ key: "error", message: errObj?.fields?.[0]?.message || errObj?.message || t("Failed to send OTP") });
        return;
      }
      if (response?.Errors || response?.data?.Errors) {
        const errObj = response?.Errors || response?.data?.Errors;
        setIsOtpSending(false);
        setShowToast({ key: "error", message: errObj?.[0]?.message || t("Failed to send OTP") });
        return;
      }

      setIsOtpSending(false);
      setShowOtpVerification(true);
      setTimeLeft(30);
      setShowToast({ key: "success", message: t("OTP sent successfully!"), duration: 5000 });
    } catch (err) {
      setIsOtpSending(false);
      let errMsg = t("Failed to send OTP");
      if (err?.response?.data?.error) {
        errMsg = err.response.data.error?.fields?.[0]?.message || err.response.data.error?.message || errMsg;
      } else if (err?.response?.data?.Errors) {
        errMsg = err.response.data.Errors?.[0]?.message || errMsg;
      } else if (err.message) {
        errMsg = err.message;
      }
      setShowToast({ key: "error", message: errMsg });
    }
  };

  const handleVerifyOtp = async (e) => {
    if (e) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
    }
    if (!otp || otp.length < 6) {
      setShowToast({ key: "warning", message: t("Please enter a valid 6-digit OTP") });
      return;
    }
    setIsOtpVerifying(true);
    try {
      // Intentionally not sending userType in validateOtp as per original mutation code
      const payload = {
        otp: {
          otp: otp,
          identity: mobileNumberToSearch,
          tenantId: "dl",
        },
      };

      const response = await Digit.UserService.validateOtp(payload);

      if (!response || (typeof response === "object" && Object.keys(response).length === 0)) {
        throw new Error("OTP validation unsuccessful");
      }

      // If the API responds with 200 OK but includes an error payload:
      if (response?.error || response?.data?.error) {
        const errObj = response?.error || response?.data?.error;
        throw new Error(errObj?.fields?.[0]?.message || errObj?.message || "Failed to verify OTP");
      }
      if (response?.Errors || response?.data?.Errors) {
        const errObj = response?.Errors || response?.data?.Errors;
        throw new Error(errObj?.[0]?.message || "Failed to verify OTP");
      }

      setIsOtpVerifying(false);
      setShowToast({ key: "success", message: t("OTP verified successfully!"), duration: 5000 });
      setShowOtpVerification(false);
      setIsMobileVerified(true);
      setTimeLeft(0);
      autoProceedAfterOtpRef.current = true;

      const fallbackProp = createdProperty || propByIdData?.Properties?.[0];
      if (fallbackProp) {
        const fullAddr = getAddress(fallbackProp.address, t, fallbackProp);
        const formatted = {
          ...fallbackProp,
          displayName: fullAddr ? `${fullAddr}` : "",
        };
        setSelectedProperty(formatted);
        sessionStorage.setItem("WS_OTP_VERIFIED_PROPERTY_ID", fallbackProp.propertyId);
        hasAutoSelected.current = true;
      }
    } catch (err) {
      setIsOtpVerifying(false);
      let errMsg = err.message || t("Failed to verify OTP");
      if (err?.response?.data?.error) {
        errMsg = err.response.data.error?.fields?.[0]?.message || err.response.data.error?.message || errMsg;
      } else if (err?.response?.data?.Errors) {
        errMsg = err.response.data.Errors?.[0]?.message || errMsg;
      } else if (err.message) {
        errMsg = err.message;
      }
      setShowToast({ key: "error", message: errMsg });
    }
  };

  const handleNext = (e) => {
    if (e) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
    }
    if (hasProperty?.code === "YES" && selectedProperty) {
      if (!isMobileVerified) {
        setShowToast({ key: "warning", message: t("Please verify mobile number first") });
        return;
      }
      proceedToNext();
    } else if (hasProperty?.code === "YES" && !selectedProperty) {
      // Should not be reachable since button is disabled, but just in case
      return;
    } else {
      // Proceed without property
      proceedToNext();
    }
  };

  const handleCreateProperty = () => {
    const propertyUrl = isEmployee
      ? `/digit-ui/employee/commonpt/new-application?redirectToUrl=${encodeURIComponent("/digit-ui/employee/ws/info")}`
      : `/digit-ui/citizen/commonpt/property/new-application?redirectToUrl=${encodeURIComponent("/digit-ui/citizen/ws/info")}`;
    navigate(propertyUrl);
  };

  const propertyOptions = React.useMemo(() => {
    const rawList = propertyDetails?.Properties || [];
    const sortedList = [...rawList].sort((a, b) => {
      const timeA = a?.auditDetails?.createdTime || a?.createdTime || 0;
      const timeB = b?.auditDetails?.createdTime || b?.createdTime || 0;
      return timeB - timeA;
    });
    const list = sortedList.map((prop) => {
      const fullAddr = getAddress(prop.address, t, prop);
      return {
        ...prop,
        displayName: fullAddr ? `${fullAddr}` : "",
      };
    });
    if (selectedProperty && !list.some((p) => p.propertyId === selectedProperty.propertyId)) {
      const fullAddr = getAddress(selectedProperty.address, t, selectedProperty);
      const selProp = {
        ...selectedProperty,
        displayName: fullAddr ? `${fullAddr}` : "",
      };
      return [selProp, ...list];
    }
    return list;
  }, [propertyDetails, selectedProperty, t]);

  const propertyAddressDisplay = React.useMemo(() => {
    if (!isMobileVerified) return "";
    const prop =
      selectedProperty ||
      (createdPropertyId && (propertyDetails?.Properties?.find((p) => p.propertyId === createdPropertyId) || propByIdData?.Properties?.[0])) ||
      createdProperty;
    if (!prop) return "";
    return getAddress(prop?.address, t, prop) || prop?.displayName || "";
  }, [isMobileVerified, selectedProperty, createdPropertyId, propertyDetails, propByIdData, createdProperty, t]);

  const handleDigiLockerLogin = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const data = await Digit.DigiLockerService.authorization({ module: "WS", tenantId });
      const redirectUrl = data?.redirectURL || data?.redirectUrl;
      const verifier = data?.dlReqRef || data?.codeverifier || data?.codeVerifier || data?.code_verifier;
      if (verifier) {
        sessionStorage.setItem("code_verfier_register", verifier);
      }
      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else {
        console.error("No redirect URL returned from DigiLocker API", data);
      }
    } catch (error) {
      console.error("Error fetching DigiLocker authorization URL", error);
    }
  };

  const isNextDisabled = !hasProperty || (hasProperty?.code === "YES" && !selectedProperty) || hasProperty?.code === "NO";

  return (
    <React.Fragment>
      <div className="ws-info-container">
        <style>{`
          .ws-info-container {
            padding: 8px 4px 32px 4px;
            color: #0b0c0c;
            box-sizing: border-box;
          }
          .ws-info-container * {
            box-sizing: border-box;
          }
          .ws-info-header-card {
            background: #ffffff;
            border: 1px solid #dce4ec;
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 20px;
            box-shadow: 0 2px 10px rgba(11, 77, 130, 0.04);
          }
          .ws-header-badge-row {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            align-items: center;
            margin-bottom: 20px;
          }
          .ws-service-tag {
            background: #e0f2fe;
            color: #0369a1;
            font-size: 11.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            padding: 5px 14px;
            border-radius: 20px;
            border: 1px solid #bae6fd;
          }
          .ws-portal-tag {
            background: #f1f5f9;
            color: #475569;
            font-size: 11.5px;
            font-weight: 600;
            padding: 5px 14px;
            border-radius: 20px;
            border: 1px solid #e2e8f0;
          }
          .ws-page-title {
            font-size: 26px;
            font-weight: 700;
            color: #0b0c0c;
            margin: 0 0 6px 0;
            line-height: 1.3;
          }
          .ws-page-subtitle {
            font-size: 14.5px;
            color: #505a5f;
            margin: 0 0 18px 0;
            line-height: 1.5;
          }
          .ws-guidance-box {
            display: flex;
            gap: 16px;
            background: #f0f7fd;
            border: 1px solid #c9e0f5;
            border-left: 5px solid #1a67a3;
            border-radius: 8px;
            padding: 16px 20px;
          }
          .ws-guidance-icon-wrap {
            flex-shrink: 0;
            margin-top: 2px;
          }
          .ws-guidance-text-wrap {
            flex: 1;
          }
          .ws-guidance-title {
            font-size: 16px;
            font-weight: 700;
            color: #0b4d82;
            margin-bottom: 6px;
          }
          .ws-guidance-desc {
            font-size: 14px;
            color: #2b3940;
            line-height: 1.55;
            margin-bottom: 14px;
          }
          .ws-guidance-chips {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
          }
          .ws-chip {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            background: #ffffff;
            border: 1px solid #bfdcfa;
            color: #0b4d82;
            font-size: 13px;
            font-weight: 600;
            padding: 5px 12px;
            border-radius: 20px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.03);
          }
          .ws-card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 24px 28px;
            margin-bottom: 20px;
            box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
          }
          .ws-step-header {
            display: flex;
            align-items: flex-start;
            gap: 16px;
            margin-bottom: 20px;
            padding-bottom: 18px;
            border-bottom: 1px solid #f1f5f9;
          }
          .ws-step-num-badge {
            background: linear-gradient(135deg, #1a67a3 0%, #0c4a79 100%);
            color: #ffffff;
            font-size: 15px;
            font-weight: 700;
            width: 34px;
            height: 34px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            box-shadow: 0 2px 6px rgba(26, 103, 163, 0.25);
          }
          .ws-step-title {
            font-size: 18px;
            font-weight: 700;
            color: #0f172a;
            margin: 0 0 4px 0;
          }
          .ws-step-subtitle {
            font-size: 13.5px;
            color: #475569;
            margin: 0;
            line-height: 1.5;
          }
          .ws-question-container {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 18px 22px;
            margin-bottom: 20px;
            transition: border-color 0.2s ease;
          }
          .ws-question-container:hover {
            border-color: #cbd5e1;
          }
          .ws-question-label {
            font-size: 15px;
            font-weight: 700;
            color: #0f172a;
            display: block;
            margin-bottom: 12px;
          }
          .ws-req-dot {
            color: #d4351c;
            margin-right: 2px;
          }
          .ws-prop-guide-banner {
            display: flex;
            align-items: center;
            gap: 10px;
            background: #eff6ff;
            border: 1px solid #bfdbfe;
            color: #1e40af;
            font-size: 13.5px;
            padding: 10px 14px;
            border-radius: 6px;
            margin-bottom: 18px;
          }
          .ws-guide-step-tag {
            background: #2563eb;
            color: #ffffff;
            font-size: 11px;
            font-weight: 700;
            padding: 2px 8px;
            border-radius: 10px;
            white-space: nowrap;
          }
          .ws-prop-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 24px;
            margin-bottom: 18px;
            align-items: start;
          }
          .ws-field-col {
            display: flex;
            flex-direction: column;
            gap: 6px;
          }
          .ws-mobile-input-wrap {
            display: flex;
            gap: 12px;
            align-items: center;
          }
          .ws-field-helper {
            font-size: 12px;
            color: #64748b;
            margin-top: 4px;
          }
          .ws-selected-prop-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 13px;
            color: #00703c;
            font-weight: 600;
            background: #eef9f2;
            padding: 6px 12px;
            border-radius: 6px;
            margin-top: 8px;
            border: 1px solid #c3e6cb;
          }
          .ws-otp-box {
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            padding: 18px 20px;
            margin: 16px 0;
            box-shadow: 0 1px 3px rgba(0,0,0,0.03);
          }
          .ws-otp-header {
            margin-bottom: 14px;
          }
          .ws-otp-title-group {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
            margin-bottom: 4px;
          }
          .ws-otp-subtitle {
            font-size: 13.5px;
            color: #64748b;
          }
          .ws-otp-input-row {
            display: flex;
            flex-wrap: wrap;
            gap: 16px;
            align-items: center;
          }
          .ws-otp-actions {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
          }
          .ws-otp-timer-note {
            font-size: 13px;
            color: #64748b;
            margin-top: 10px;
          }
          .ws-verified-banner {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #d4edda;
            border: 1px solid #c3e6cb;
            color: #155724;
            padding: 12px 18px;
            border-radius: 8px;
            margin: 16px 0;
          }
          .ws-verified-text {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .ws-verified-check {
            background: #28a745;
            color: white;
            border-radius: 50%;
            width: 24px;
            height: 24px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            font-size: 13px;
            flex-shrink: 0;
          }
          .ws-verified-sub {
            font-size: 12.5px;
            color: #1e7e34;
          }
          .ws-btn-link {
            background: none;
            border: none;
            color: #1a67a3;
            font-size: 13.5px;
            font-weight: 600;
            text-decoration: underline;
            cursor: pointer;
            padding: 0;
          }
          .ws-no-prop-alert {
            display: flex;
            gap: 14px;
            background: #fff5f5;
            border: 1px solid #fed7d7;
            border-left: 4px solid #e53e3e;
            border-radius: 8px;
            padding: 16px 18px;
            margin-top: 16px;
          }
          .ws-no-prop-icon {
            font-size: 22px;
            flex-shrink: 0;
          }
          .ws-no-prop-content strong {
            display: block;
            font-size: 15px;
            color: #c53030;
            margin-bottom: 4px;
          }
          .ws-no-prop-content p {
            font-size: 14px;
            color: #4a5568;
            margin: 0 0 12px 0;
          }
          .ws-prop-no-block {
            margin-top: 16px;
          }
          .ws-no-prop-notice {
            display: flex;
            gap: 14px;
            background: #eff6ff;
            border: 1px solid #bfdbfe;
            border-left: 4px solid #2563eb;
            border-radius: 8px;
            padding: 16px 18px;
            margin-bottom: 16px;
          }
          .ws-notice-icon-circle {
            font-size: 22px;
            flex-shrink: 0;
          }
          .ws-no-prop-notice h4 {
            margin: 0 0 4px 0;
            font-size: 15px;
            color: #1e40af;
          }
          .ws-no-prop-notice p {
            margin: 0;
            font-size: 14px;
            color: #1e3a8a;
            line-height: 1.5;
          }
          .ws-checklist-header {
            margin-bottom: 20px;
          }
          .ws-checklist-title-row {
            display: flex;
            flex-direction: column;
            gap: 6px;
            margin-bottom: 12px;
          }
          .ws-section-badge {
            background: #f1f5f9;
            color: #475569;
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            padding: 3px 10px;
            border-radius: 12px;
            width: fit-content;
            border: 1px solid #e2e8f0;
          }
          .ws-checklist-title {
            font-size: 21px;
            font-weight: 700;
            color: #0b0c0c;
            margin: 0;
          }
          .ws-confused-user-explainer {
            display: flex;
            gap: 14px;
            background: #f0fdf4;
            border: 1px solid #bbf7d0;
            border-left: 4px solid #16a34a;
            border-radius: 8px;
            padding: 14px 18px;
            margin-top: 10px;
          }
          .ws-explainer-icon {
            flex-shrink: 0;
            margin-top: 2px;
          }
          .ws-explainer-title {
            display: block;
            font-size: 15px;
            font-weight: 700;
            color: #15803d;
            margin-bottom: 4px;
          }
          .ws-explainer-desc {
            font-size: 13.5px;
            color: #166534;
            margin: 0;
            line-height: 1.55;
          }
          .ws-checklist-grid {
            display: grid;
            grid-template-columns: 1.15fr 0.85fr;
            gap: 24px;
            margin-top: 20px;
          }
          .ws-checklist-column {
            display: flex;
            flex-direction: column;
          }
          .ws-col-header {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-bottom: 16px;
            padding-bottom: 12px;
            border-bottom: 2px solid #e2e8f0;
          }
          .ws-col-icon-wrap {
            width: 38px;
            height: 38px;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .ws-col-title {
            font-size: 17px;
            font-weight: 700;
            color: #0f172a;
            margin: 0 0 2px 0;
          }
          .ws-col-subtitle {
            font-size: 12.5px;
            color: #64748b;
            margin: 0;
          }
          .ws-group-cards-list {
            display: flex;
            flex-direction: column;
            gap: 14px;
          }
          .ws-group-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 14px 16px;
          }
          .ws-group-title {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 14px;
            font-weight: 700;
            color: #1e293b;
            margin-bottom: 10px;
          }
          .ws-tag-grid {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
          }
          .ws-tag-item {
            background: #ffffff;
            border: 1px solid #cbd5e1;
            color: #334155;
            font-size: 12.5px;
            font-weight: 500;
            padding: 4px 10px;
            border-radius: 6px;
          }
          .ws-docs-cards-list {
            display: flex;
            flex-direction: column;
            gap: 10px;
          }
          .ws-doc-item-card {
            display: flex;
            align-items: center;
            gap: 12px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px 14px;
          }
          .ws-doc-badge {
            font-size: 20px;
            flex-shrink: 0;
          }
          .ws-doc-info {
            flex: 1;
          }
          .ws-doc-name {
            font-size: 14px;
            font-weight: 700;
            color: #0f172a;
            margin-bottom: 2px;
          }
          .ws-doc-desc {
            font-size: 12px;
            color: #64748b;
          }
          .ws-req-pill {
            background: #fef2f2;
            color: #dc2626;
            border: 1px solid #fecaca;
            font-size: 11px;
            font-weight: 700;
            padding: 2px 8px;
            border-radius: 12px;
            white-space: nowrap;
          }
          .ws-opt-pill {
            background: #f1f5f9;
            color: #475569;
            border: 1px solid #e2e8f0;
            font-size: 11px;
            font-weight: 600;
            padding: 2px 8px;
            border-radius: 12px;
            white-space: nowrap;
          }
          .ws-digilocker-box {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 20px;
            flex-wrap: wrap;
            background: linear-gradient(135deg, #f0f7ff 0%, #e0f2fe 100%);
            border: 1px solid #bae6fd;
            border-radius: 12px;
            padding: 18px 24px;
            margin-bottom: 20px;
            box-shadow: 0 2px 8px rgba(3, 105, 161, 0.06);
          }
          .ws-digilocker-content {
            display: flex;
            align-items: center;
            gap: 14px;
            flex: 1;
            min-width: 280px;
          }
          .ws-dl-icon-circle {
            width: 44px;
            height: 44px;
            background: #ffffff;
            border: 1px solid #bae6fd;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            box-shadow: 0 2px 4px rgba(3, 105, 161, 0.1);
          }
          .ws-dl-info {
            display: flex;
            flex-direction: column;
            gap: 3px;
          }
          .ws-dl-title-wrap {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .ws-dl-title {
            font-size: 15.5px;
            font-weight: 700;
            color: #0369a1;
            margin: 0;
          }
          .ws-dl-pill {
            background: #0284c7;
            color: #ffffff;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.5px;
            padding: 2px 8px;
            border-radius: 10px;
          }
          .ws-dl-sub {
            font-size: 13px;
            color: #334155;
            line-height: 1.45;
            margin: 0;
          }
          .ws-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 9px 18px;
            border-radius: 6px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            border: none;
            transition: all 0.2s ease;
            white-space: nowrap;
          }
          .ws-btn-primary {
            background: #1a67a3;
            color: #ffffff;
          }
          .ws-btn-primary:hover:not(:disabled) {
            background: #0b4d82;
          }
          .ws-btn-outline {
            background: #ffffff;
            border: 1px solid #1a67a3;
            color: #1a67a3;
          }
          .ws-btn-outline:hover:not(:disabled) {
            background: #f0f7fd;
          }
          .ws-btn-secondary {
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            color: #334155;
          }
          .ws-btn-secondary:hover:not(:disabled) {
            background: #e2e8f0;
          }
          .ws-btn-digilocker {
            background: #003366;
            color: #ffffff;
            width: auto;
            padding: 11px 22px;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            cursor: pointer;
            white-space: nowrap;
            box-shadow: 0 2px 6px rgba(0, 51, 102, 0.2);
            transition: all 0.2s ease;
            flex-shrink: 0;
            border: none;
          }
          .ws-btn-digilocker:hover {
            background: #002244;
            transform: translateY(-1px);
            box-shadow: 0 4px 10px rgba(0, 51, 102, 0.3);
          }
          .ws-docs-info-card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-left: 4px solid #0284c7;
            border-radius: 12px;
            padding: 18px 22px;
            margin-bottom: 20px;
            box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
          }
          .ws-docs-info-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 12px;
            flex-wrap: wrap;
          }
          .ws-docs-info-title {
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
            margin: 0 0 4px 0;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          .ws-docs-info-sub {
            font-size: 13px;
            color: #475569;
            margin: 0;
            line-height: 1.5;
          }
          .ws-docs-toggle-btn {
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            color: #0f172a;
            font-size: 12.5px;
            font-weight: 600;
            padding: 6px 12px;
            border-radius: 6px;
            cursor: pointer;
            white-space: nowrap;
          }
          .ws-docs-toggle-btn:hover {
            background: #e2e8f0;
          }
          .ws-docs-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
            margin-top: 16px;
          }
          @media (max-width: 768px) {
            .ws-docs-grid {
              grid-template-columns: 1fr;
            }
          }
          .ws-doc-cat-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px 14px;
            display: flex;
            flex-direction: column;
            gap: 8px;
          }
          .ws-doc-cat-top {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 8px;
            flex-wrap: wrap;
          }
          .ws-doc-cat-name {
            font-size: 13.5px;
            font-weight: 700;
            color: #1e293b;
          }
          .ws-doc-badges {
            display: flex;
            align-items: center;
            gap: 6px;
            flex-wrap: wrap;
          }
          .ws-doc-size-badge {
            font-size: 11px;
            font-weight: 600;
            background: #e0f2fe;
            color: #0369a1;
            padding: 2px 8px;
            border-radius: 10px;
            white-space: nowrap;
          }
          .ws-doc-req-badge {
            font-size: 11px;
            font-weight: 600;
            background: #fef2f2;
            color: #b91c1c;
            padding: 2px 8px;
            border-radius: 10px;
            white-space: nowrap;
          }
          .ws-doc-opt-badge {
            font-size: 11px;
            font-weight: 600;
            background: #f1f5f9;
            color: #475569;
            padding: 2px 8px;
            border-radius: 10px;
            white-space: nowrap;
          }
          .ws-doc-chips {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
          }
          .ws-doc-chip {
            font-size: 11.5px;
            color: #334155;
            background: #ffffff;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 3px 8px;
            line-height: 1.3;
          }
          .ws-btn:disabled {
            opacity: 0.55;
            cursor: not-allowed;
          }
          .ws-action-card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 18px 24px;
            margin-top: 10px;
            box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
          }
          .ws-action-content {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 16px;
          }
          .ws-action-hint {
            flex: 1;
            min-width: 280px;
          }
          .ws-hint-badge {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            font-size: 13.5px;
            font-weight: 500;
            padding: 9px 16px;
            border-radius: 8px;
            line-height: 1.4;
          }
          .ws-hint-warning {
            background: #fffbeb;
            color: #92400e;
            border: 1px solid #fde68a;
          }
          .ws-hint-warning svg {
            color: #d97706;
            flex-shrink: 0;
          }
          .ws-hint-info {
            background: #eff6ff;
            color: #1e40af;
            border: 1px solid #bfdbfe;
          }
          .ws-hint-info svg {
            color: #2563eb;
            flex-shrink: 0;
          }
          .ws-hint-success {
            background: #f0fdf4;
            color: #166534;
            border: 1px solid #bbf7d0;
          }
          .ws-hint-success svg {
            color: #16a34a;
            flex-shrink: 0;
          }
          .ws-btn-next {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 12px 26px;
            font-size: 14.5px;
            font-weight: 600;
            border-radius: 8px;
            border: none;
            cursor: pointer;
            white-space: nowrap;
            transition: all 0.2s ease;
          }
          .ws-btn-next:not(:disabled) {
            background: linear-gradient(135deg, #1a67a3 0%, #0d4a75 100%);
            color: #ffffff;
            box-shadow: 0 4px 12px rgba(26, 103, 163, 0.25);
          }
          .ws-btn-next:not(:disabled):hover {
            background: linear-gradient(135deg, #155587 0%, #09375a 100%);
            box-shadow: 0 6px 16px rgba(26, 103, 163, 0.35);
            transform: translateY(-1px);
          }
          .ws-btn-disabled {
            background: #e2e8f0 !important;
            color: #94a3b8 !important;
            cursor: not-allowed !important;
            box-shadow: none !important;
            border: 1px solid #cbd5e1 !important;
            transform: none !important;
          }
          @media (max-width: 900px) {
            .ws-checklist-grid {
              grid-template-columns: 1fr;
              gap: 20px;
            }
            .ws-prop-grid {
              grid-template-columns: 1fr;
              gap: 16px;
            }
          }
          @media (max-width: 768px) {
            .ws-info-container {
              padding: 4px;
            }
            .ws-info-header-card, .ws-card, .ws-action-card {
              padding: 16px;
              border-radius: 8px;
            }
            .ws-page-title {
              font-size: 22px;
            }
            .ws-guidance-box {
              flex-direction: column;
              gap: 10px;
              padding: 14px;
            }
            .ws-guidance-chips {
              flex-direction: column;
              align-items: flex-start;
              gap: 6px;
            }
            .ws-chip {
              width: 100%;
              justify-content: flex-start;
            }
            .ws-mobile-input-wrap {
              flex-direction: column;
              align-items: stretch;
            }
            .ws-mobile-input-wrap .ws-btn {
              width: 100%;
            }
            .ws-otp-input-row {
              flex-direction: column;
              align-items: stretch;
            }
            .ws-otp-actions {
              width: 100%;
            }
            .ws-otp-actions .ws-btn {
              flex: 1;
            }
            .ws-action-content {
              flex-direction: column;
              align-items: stretch;
            }
            .ws-action-hint {
              text-align: center;
            }
            .ws-btn-next {
              width: 100%;
              justify-content: center;
            }
          }
          @media (max-width: 480px) {
            .ws-step-header {
              flex-direction: column;
              gap: 10px;
            }
            .ws-verified-banner {
              flex-direction: column;
              align-items: flex-start;
              gap: 8px;
            }
            .ws-doc-item-card {
              flex-wrap: wrap;
            }
          }
        `}</style>

        {/* 1. Header & Guidance Banner */}
        {/* <div className="ws-info-header-card"> */}
        {/* <div className="ws-header-badge-row"> */}
        {/* <span className="ws-service-tag">{t("Apply For New Connection")}</span> */}
        {/* <span className="ws-portal-tag">{isEmployee ? t("Employee Portal") : t("Citizen Services")}</span> */}
        {/* </div> */}
        {/* <h1 className="ws-page-title">{t("Apply For New Connection")}</h1> */}
        {/* <p className="ws-page-subtitle">
            {t("Submit an application for a new domestic, commercial, or industrial water/sewerage connection with Delhi Jal Board.")}
          </p> */}

        {/* <div className="ws-guidance-box">
            <div className="ws-guidance-icon-wrap">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1a67a3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="16" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12.01" y2="8"></line>
              </svg>
            </div>
            <div className="ws-guidance-text-wrap">
              <div className="ws-guidance-title">{t("Before You Begin: What You Need To Know")}</div>
              <div className="ws-guidance-desc">
                {t("Applying for a new connection takes about 10–20 minutes. Water and sewerage connections are linked to a registered Property ID. Please verify your property below, review the required information checklist, and ensure you have all supporting documents ready before starting.")}
              </div>
              <div className="ws-guidance-chips">
                <div className="ws-chip">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                  <span>{t("Estimated time: 10-20 minutes")}</span>
                </div>
                <div className="ws-chip">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                  </svg>
                  <span>{t("Requires Registered Property ID")}</span>
                </div>
                <div className="ws-chip">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                  </svg>
                  <span>{t("Keep Scanned Documents Ready (≤ 5MB)")}</span>
                </div>
              </div>
            </div>
          </div> */}
        {/* </div> */}

        {/* DigiLocker Fast-Track Banner - Only show when NOT in OTP session (hasProperty !== 'YES') */}
        {hasProperty?.code !== "YES" && (
          <div className="ws-digilocker-box">
            <div className="ws-digilocker-content">
              <div className="ws-dl-icon-circle">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#003366" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
              </div>
              <div className="ws-dl-info">
                <div className="ws-dl-title-wrap">
                  <span className="ws-dl-title">{t("Fast-Track with DigiLocker")}</span>
                  <span className="ws-dl-pill">{t("RECOMMENDED")}</span>
                </div>
                <p className="ws-dl-sub">
                  {t("Fetch your verified Aadhaar, Electricity Bill, and Identity documents directly without manual upload.")}
                </p>
              </div>
            </div>
            <button className="ws-btn ws-btn-primary" type="button" onClick={handleCreateProperty}>
              {t("Start Your Application")}
            </button>
            <button type="button" className="ws-btn ws-btn-digilocker" onClick={handleDigiLockerLogin}>
              <span>🔐</span>
              <span>{t("DigiLocker Consent")}</span>
            </button>
          </div>
        )}

        {/* Required Documents & Size Checklist - Only show when NOT in OTP session (hasProperty !== 'YES') */}
        {hasProperty?.code !== "YES" && (
          <div className="ws-docs-info-card">
          <div className="ws-docs-info-header">
            <div style={{ flex: 1, minWidth: "240px" }}>
              <h3 className="ws-docs-info-title">
                <span>📋</span>
                <span>{t("Documents Required for New Connection")}</span>
              </h3>
              <p className="ws-docs-info-sub">
                {t(
                  "The following documents will be required to apply for a new water connection. Please keep these documents ready in your DigiLocker for a smoother and faster application process.",
                )}
              </p>
            </div>
            <button type="button" className="ws-docs-toggle-btn" onClick={() => setShowDocsChecklist((prev) => !prev)}>
              {showDocsChecklist ? t("Hide Documents") : t("View Documents")}
            </button>
          </div>

          {showDocsChecklist &&
            (wsDocsLoading ? (
              <div style={{ padding: "16px 0" }}>
                <Loader />
              </div>
            ) : (
              <div className="ws-docs-grid">
                {(() => {
                  const baseDocs = (wsDocs?.NewWSDocuments || []).filter(
                    (doc) => doc?.code !== "OWNER.APPLICANTPHOTO" && !doc?.code?.includes("APPLICANTPHOTO") && !doc?.code?.includes("PHOTO"),
                  );

                  const hasStp = baseDocs.some((d) => {
                    const c = String(d?.code || "").toUpperCase();
                    return c.includes("STP") || c.includes("SEWER");
                  });
                  const hasEmployeeId = baseDocs.some((d) => {
                    const c = String(d?.code || "").toUpperCase();
                    return c.includes("DJB_EMPLOYEE") || c.includes("EMPLOYEE_ID");
                  });

                  const extraDocs = [];
                  if (!hasStp) {
                    extraDocs.push({
                      code: "OWNER.STP_CERTIFICATE",
                      i18nKey: "Sewer Treatment Plant (STP) Certificate",
                      required: false,
                      dropdownData: [
                        {
                          code: "STP_CERTIFICATE",
                          i18nKey: "STP Certificate (Required if STP is applicable)",
                        },
                      ],
                    });
                  }
                  if (!hasEmployeeId) {
                    extraDocs.push({
                      code: "OWNER.DJB_EMPLOYEE_ID",
                      i18nKey: "DJB Employee ID",
                      required: false,
                      dropdownData: [
                        {
                          code: "DJB_EMPLOYEE_ID",
                          i18nKey: "Employee ID Document (Required for DJB Employees)",
                        },
                      ],
                    });
                  }

                  return [...baseDocs, ...extraDocs].map((doc, idx) => {
                    const { maxSizeText, formatsText } = getDocSizeInfo(doc);
                    const categoryLabel = t(doc?.i18nKey || doc?.code?.replaceAll(".", "_"));
                    const isOther = String(doc?.code || "")
                      .toUpperCase()
                      .includes("OTHER");
                    const options = (doc?.dropdownData || []).filter((opt) => {
                      if (!isOther) return true;
                      const str = `${opt?.code || ""} ${opt?.name || ""} ${opt?.i18nKey || ""}`.toUpperCase();
                      return !str.includes("SEWER") && !str.includes("STP");
                    });
                    const isMandatoryDoc = Boolean(doc?.required) && !isOther;

                    return (
                      <div key={doc?.code || idx} className="ws-doc-cat-card">
                        <div className="ws-doc-cat-top">
                          <span className="ws-doc-cat-name">
                            {idx + 1}. {categoryLabel}
                          </span>
                          <div className="ws-doc-badges">
                            <span className="ws-doc-size-badge">
                              {t("Max")} {maxSizeText} · {formatsText}
                            </span>
                            <span className={isMandatoryDoc ? "ws-doc-req-badge" : "ws-doc-opt-badge"}>
                              {isMandatoryDoc ? t("Required") : t("Optional")}
                            </span>
                          </div>
                        </div>
                        {options.length > 0 && (
                          <div className="ws-doc-chips">
                            {options.map((opt, optIdx) => (
                              <span key={opt?.code || optIdx} className="ws-doc-chip">
                                {t(opt?.i18nKey || opt?.code)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            ))}
          </div>
        )}

        {/* 2. Step 1: Property Verification Card & Action Bar (Only in Property YES / OTP flow) */}
        {hasProperty?.code === "YES" && (
          <React.Fragment>
            <div className="ws-card">
              <div className="ws-prop-guide-banner">
                <span className="ws-guide-step-tag">Step 1.1</span>
                <span>{t("Enter your registered mobile number and verify via OTP.")}</span>
              </div>

              <div className="ws-prop-grid">
                {/* Mobile Input */}
                <div className="ws-field-col">
                  <Label>{t("Registered Mobile Number")}</Label>
                  <div className="ws-mobile-input-wrap">
                    <div style={{ flex: 1 }}>
                      <TextInput
                        t={t}
                        type="number"
                        isMandatory={false}
                        name="mobileNumber"
                        value={searchMobileNumber}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                          setSearchMobileNumber(val);
                          setSelectedProperty(null);
                          setShowOtpVerification(false);
                          setOtp("");
                          setIsMobileVerified(false);
                          sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
                          hasAutoSelected.current = false;
                        }}
                        placeholder={t("Enter 10-digit mobile number")}
                        maxLength={10}
                        disabled={true}
                      />
                    </div>
                    {searchMobileNumber?.length === 10 && !isMobileVerified && !showOtpVerification && (
                      <button type="button" className="ws-btn ws-btn-outline" onClick={handleSendOtp} disabled={isOtpSending}>
                        {isOtpSending ? t("Sending...") : t("Send OTP")}
                      </button>
                    )}
                  </div>
                  <span className="ws-field-helper">{t("Enter the mobile number linked with your property registration.")}</span>
                </div>

                {/* Property Address */}
                <div className="ws-field-col">
                  <Label>{t("Select Existing Property")}</Label>
                  {isLoading ? (
                    <div style={{ padding: "12px 0" }}>
                      <Loader />
                    </div>
                  ) : (
                    <div>
                      <TextInput
                        t={t}
                        type="text"
                        isMandatory={false}
                        name="propertyAddress"
                        value={propertyAddressDisplay}
                        placeholder={isMobileVerified ? t("Property Address") : t("Verify mobile number to view property")}
                        disabled={true}
                        style={{ width: "100%" }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* OTP Verification Box */}
              {showOtpVerification && !isMobileVerified && (
                <div className="ws-otp-box">
                  <div className="ws-otp-header">
                    <div className="ws-otp-title-group">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a67a3" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                      </svg>
                      <strong>{t("OTP Verification")}</strong>
                    </div>
                    <span className="ws-otp-subtitle">
                      {t("Enter the 6-digit OTP sent to")} <strong>{getMaskedPhone(searchMobileNumber)}</strong>
                    </span>
                  </div>

                  <div className="ws-otp-input-row">
                    <OTPInput style={{ marginBottom: "0px" }} length={6} onChange={setOtp} value={otp} />
                    <div className="ws-otp-actions">
                      <button type="button" className="ws-btn ws-btn-primary" onClick={handleVerifyOtp} disabled={otp.length < 6 || isOtpVerifying}>
                        {isOtpVerifying ? t("Verifying...") : t("Verify OTP")}
                      </button>
                      <button type="button" className="ws-btn ws-btn-secondary" onClick={handleSendOtp} disabled={timeLeft > 0 || isOtpSending}>
                        {timeLeft > 0 ? `${t("Resend OTP")} (${timeLeft < 10 ? `0${timeLeft}` : timeLeft}s)` : t("Resend OTP")}
                      </button>
                    </div>
                  </div>
                  {timeLeft > 0 && (
                    <div className="ws-otp-timer-note">
                      {t("Didn't receive OTP? You can resend after")} {timeLeft} {t("seconds")}.
                    </div>
                  )}
                </div>
              )}

              {/* Verified Success Banner */}
              {/* {isMobileVerified && (
                <div className="ws-verified-banner">
                  <div className="ws-verified-text">
                    <span className="ws-verified-check">✓</span>
                    <div>
                      <strong>{t("Mobile number verified successfully!")}</strong>
                      <div className="ws-verified-sub">{t("Properties linked to this mobile number are available in the dropdown below.")}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ws-btn-link"
                    onClick={() => {
                      setIsMobileVerified(false);
                      setSelectedProperty(null);
                      setOtp("");
                      setShowOtpVerification(false);
                      sessionStorage.removeItem("WS_OTP_VERIFIED_PROPERTY_ID");
                      hasAutoSelected.current = false;
                    }}
                  >
                    {t("Change Number")}
                  </button>
                </div>
              )} */}

              {/* No Property Found */}
              {searchMobileNumber?.length === 10 && isMobileVerified && !isLoading && propertyOptions.length === 0 && (
                <div className="ws-no-prop-alert">
                  <div className="ws-no-prop-icon">⚠️</div>
                  <div className="ws-no-prop-content">
                    <strong>{t("No Registered Property Found")}</strong>
                    <p>
                      {t("No property is currently registered with this mobile number. You need a registered property to apply for a connection.")}
                    </p>
                    <button className="ws-btn ws-btn-primary" type="button" onClick={handleCreateProperty}>
                      {t("WS_Register_New_Property")}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Action Card */}
            {/* <div className="ws-action-card">
              <div className="ws-action-content">
                <div className="ws-action-hint">
                  {!selectedProperty ? (
                    <div className="ws-hint-badge ws-hint-warning">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="8" x2="12" y2="12"></line>
                        <line x1="12" y1="16" x2="12.01" y2="16"></line>
                      </svg>
                      <span>{t("Please verify your mobile number via OTP to proceed.")}</span>
                    </div>
                  ) : (
                    <div className="ws-hint-badge ws-hint-success">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                      <span>{t("All prerequisites verified! You are ready to start the application form.")}</span>
                    </div>
                  )}
                </div>

                <div className="ws-action-buttons">
                  <button
                    type="button"
                    className={`ws-btn ws-btn-next ${isNextDisabled ? "ws-btn-disabled" : ""}`}
                    disabled={isNextDisabled}
                    onClick={handleNext}
                  >
                    <span>{t("Next: Start Application")}</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <line x1="5" y1="12" x2="19" y2="12"></line>
                      <polyline points="12 5 19 12 12 19"></polyline>
                    </svg>
                  </button>
                </div>
              </div>
            </div> */}
          </React.Fragment>
        )}
      </div>
      {showToast && (
        <Toast
          error={showToast.key === "error"}
          warning={showToast.key === "warning"}
          label={t(showToast.message)}
          onClose={() => setShowToast(null)}
          isDleteBtn={true}
          duration={showToast.duration || 5000}
        />
      )}
    </React.Fragment>
  );
};

export default WSInfoPage;
