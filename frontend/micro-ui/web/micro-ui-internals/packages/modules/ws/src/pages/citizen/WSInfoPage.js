import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowForward,
  Card,
  DocumentIcon,
  HomeIcon,
  Loader,
  OTPInput,
  PersonIcon,
  PropertyHouse,
  ReceiptIcon,
  TextInput,
  Toast,
} from "@djb25/digit-ui-react-components";
import { isRwhDocType } from "../../utils";

const getMaskedPhone = (phone) => {
  if (!phone || phone.length < 10) return "NA";
  return `******${phone.slice(-4)}`;
};

/* How a new connection is applied for, in the order the screens come */
const STEPS = [
  { code: "PROPERTY", title: "Register your property", text: "Enter the address and owner details of the property." },
  { code: "MOBILE", title: "Verify your mobile number", text: "Enter the OTP sent to the property owner's mobile." },
  { code: "APPLY", title: "Complete the application", text: "Fill in the connection details and add your documents." },
];

const DOCUMENT_ICONS = [
  { match: "IDENTITY", Icon: PersonIcon },
  { match: "OWNERSHIP", Icon: PropertyHouse },
  { match: "EMPLOYEE", Icon: PersonIcon },
  { match: "STP", Icon: HomeIcon },
  { match: "BILL", Icon: ReceiptIcon },
];

const getDocumentIcon = (code) => DOCUMENT_ICONS.find(({ match }) => String(code || "").toUpperCase().includes(match))?.Icon || DocumentIcon;

/* The resend counter goes down by one every eight seconds */
const RESEND_TICK_SECONDS = 8;

const getResendTime = (ticks) => {
  const seconds = ticks * RESEND_TICK_SECONDS;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const getDocSizeInfo = (doc) => {
  const code = (doc?.code || "").toUpperCase();
  if (code === "OWNER.APPLICANTPHOTO" || code.includes("PHOTO")) {
    return { maxSizeText: "200 KB", formatsText: "JPEG" };
  }
  if (code === "OWNER.OWNERSHIPPROOF" || code.includes("OWNERSHIP")) {
    return { maxSizeText: "5 MB", formatsText: "PDF" };
  }
  return { maxSizeText: "1 MB", formatsText: "PDF, JPEG" };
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
  const hasAutoSelected = React.useRef(false);
  const autoProceedAfterOtpRef = React.useRef(false);

  useEffect(() => {
    let timer;
    if (timeLeft > 0) {
      timer = setTimeout(() => setTimeLeft(timeLeft - 1), RESEND_TICK_SECONDS * 1000);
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
        setShowToast({ key: "error", message: t("WS_NEW_CONNECTION_OTP_NO_RESPONSE", "Failed to send OTP (No response)") });
        return;
      }
      if (response?.error || response?.data?.error) {
        const errObj = response?.error || response?.data?.error;
        setIsOtpSending(false);
        setShowToast({ key: "error", message: errObj?.fields?.[0]?.message || errObj?.message || t("WS_NEW_CONNECTION_OTP_SEND_FAILED", "Failed to send OTP") });
        return;
      }
      if (response?.Errors || response?.data?.Errors) {
        const errObj = response?.Errors || response?.data?.Errors;
        setIsOtpSending(false);
        setShowToast({ key: "error", message: errObj?.[0]?.message || t("WS_NEW_CONNECTION_OTP_SEND_FAILED", "Failed to send OTP") });
        return;
      }

      setIsOtpSending(false);
      setShowOtpVerification(true);
      setTimeLeft(30);
      setShowToast({ key: "success", message: t("WS_NEW_CONNECTION_OTP_SENT", "OTP sent successfully!"), duration: 5000 });
    } catch (err) {
      setIsOtpSending(false);
      let errMsg = t("WS_NEW_CONNECTION_OTP_SEND_FAILED", "Failed to send OTP");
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
      setShowToast({ key: "warning", message: t("WS_MUTATION_OTP_REQUIRED", "Please enter a valid 6-digit OTP") });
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
        throw new Error(t("WS_NEW_CONNECTION_OTP_VALIDATION_FAILED", "OTP validation unsuccessful"));
      }

      // If the API responds with 200 OK but includes an error payload:
      if (response?.error || response?.data?.error) {
        const errObj = response?.error || response?.data?.error;
        throw new Error(errObj?.fields?.[0]?.message || errObj?.message || t("WS_NEW_CONNECTION_OTP_VERIFY_FAILED", "Failed to verify OTP"));
      }
      if (response?.Errors || response?.data?.Errors) {
        const errObj = response?.Errors || response?.data?.Errors;
        throw new Error(errObj?.[0]?.message || t("WS_NEW_CONNECTION_OTP_VERIFY_FAILED", "Failed to verify OTP"));
      }

      setIsOtpVerifying(false);
      setShowToast({ key: "success", message: t("WS_NEW_CONNECTION_OTP_VERIFIED", "OTP verified successfully!"), duration: 5000 });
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
      let errMsg = err.message || t("WS_NEW_CONNECTION_OTP_VERIFY_FAILED", "Failed to verify OTP");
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

  const documents = React.useMemo(() => {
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

    const hasRainWater = baseDocs.some((d) => isRwhDocType(d));

    const extraDocs = [];
    if (!hasRainWater) {
      extraDocs.push({
        code: "OWNER.RAIN_WATER_HARVESTING_CERTIFICATE",
        i18nKey: t("WS_NEW_CONNECTION_DOC_RWH", "Rain Water Harvesting Certificate"),
        required: false,
        dropdownData: [
          {
            code: "RAIN_WATER_HARVESTING_CERTIFICATE",
            i18nKey: t("WS_NEW_CONNECTION_DOC_RWH_OPTION", "Rain Water Harvesting Certificate (Required if applicable)"),
          },
        ],
      });
    }
    if (!hasStp) {
      extraDocs.push({
        code: "OWNER.STP_CERTIFICATE",
        i18nKey: t("WS_NEW_CONNECTION_DOC_STP", "Sewage Treatment Plant (STP) Certificate"),
        required: false,
        dropdownData: [
          {
            code: "STP_CERTIFICATE",
            i18nKey: t("WS_NEW_CONNECTION_DOC_STP_OPTION", "STP Certificate (Required if applicable)"),
          },
        ],
      });
    }
    if (!hasEmployeeId) {
      extraDocs.push({
        code: "OWNER.DJB_EMPLOYEE_ID",
        i18nKey: t("WS_NEW_CONNECTION_DOC_EMPLOYEE_ID", "DJB Employee ID"),
        required: false,
        dropdownData: [
          {
            code: "DJB_EMPLOYEE_ID",
            i18nKey: t("WS_NEW_CONNECTION_DOC_EMPLOYEE_ID_OPTION", "Employee ID Document (Required for DJB Employees)"),
          },
        ],
      });
    }

    return [...baseDocs, ...extraDocs].map((doc) => {
      const isOther = String(doc?.code || "")
        .toUpperCase()
        .includes("OTHER");
      const options = (doc?.dropdownData || []).filter((opt) => {
        if (!isOther) return true;
        const str = `${opt?.code || ""} ${opt?.name || ""} ${opt?.i18nKey || ""}`.toUpperCase();
        return !str.includes("SEWER") && !str.includes("STP") && !str.includes("HARVEST");
      });
      return { ...doc, options, isMandatory: Boolean(doc?.required) && !isOther };
    });
  }, [wsDocs, t]);

  const requiredDocuments = documents.filter((doc) => doc.isMandatory);
  const optionalDocuments = documents.filter((doc) => !doc.isMandatory);

  const isVerificationStep = hasProperty?.code === "YES";
  const currentStep = isVerificationStep ? 1 : 0;

  const renderDocument = (doc) => {
    const { maxSizeText, formatsText } = getDocSizeInfo(doc);
    const Icon = getDocumentIcon(doc?.code);
    return (
      <li key={doc?.code} className="new-connection-document">
        <span className="mutation-ready-icon">
          <Icon />
        </span>
        <div className="new-connection-document-body">
          <div className="new-connection-document-head">
            <div className="new-connection-document-name">{t(doc?.i18nKey || doc?.code?.replaceAll(".", "_"))}</div>
            <div className="new-connection-document-size">
              {formatsText.replace(", ", ` ${t("WS_NEW_CONNECTION_OR", "or")} `)}, {t("WS_NEW_CONNECTION_UP_TO", "up to")} {maxSizeText}
            </div>
          </div>
          {doc.options.length > 1 && (
            <div className="new-connection-document-hint">{t("WS_NEW_CONNECTION_ANY_ONE", "Any one of these:")}</div>
          )}
          {doc.options.length > 0 && (
            <ul className="new-connection-options">
              {doc.options.map((opt, index) => (
                <li key={opt?.code || index}>{t(opt?.i18nKey || opt?.code)}</li>
              ))}
            </ul>
          )}
        </div>
      </li>
    );
  };

  const renderDocumentGroup = (code, title, items) => (
    <section className="new-connection-group">
      <h3 className={`new-connection-group-title ${code.toLowerCase()}`}>{t(`WS_NEW_CONNECTION_${code}`, title)}</h3>
      <ul className="new-connection-documents">{items.map(renderDocument)}</ul>
    </section>
  );

  const startButton = (place) => (
    <button className={`new-connection-start new-connection-start--${place}`} type="button" onClick={handleCreateProperty}>
      {t("WS_NEW_CONNECTION_START", "Start application")}
      <ArrowForward />
    </button>
  );

  return (
    <React.Fragment>
      <div className="new-connection">
        <section className="new-connection-intro">
          <div className="new-connection-intro-top">
            <div>
              <h1 className="new-connection-title">{t("WS_NEW_CONNECTION_TITLE", "Apply for a new connection")}</h1>
              <p className="new-connection-lead">
                {t("WS_NEW_CONNECTION_TEXT", "Get a new water or sewerage connection for your property in three steps.")}
              </p>
            </div>
            {!isVerificationStep && startButton("top")}
          </div>

          <ol className="new-connection-steps">
            {STEPS.map(({ code, title, text }, index) => (
              <li
                key={code}
                className={`new-connection-step ${index === currentStep ? "current" : ""} ${index < currentStep ? "done" : ""}`}
                style={{ "--step": index }}
                aria-current={index === currentStep ? "step" : undefined}
              >
                <span className="new-connection-step-number">{index < currentStep ? "✓" : index + 1}</span>
                <div>
                  <div className="new-connection-step-title">{t(`WS_NEW_CONNECTION_STEP_${code}`, title)}</div>
                  <div className="new-connection-step-text">{t(`WS_NEW_CONNECTION_STEP_${code}_TEXT`, text)}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {!isVerificationStep && (
          <div className="new-connection-columns">
            <Card className="new-connection-card">
              <h2 className="new-connection-heading">{t("WS_NEW_CONNECTION_DOCUMENTS", "Documents you will need")}</h2>
              <p className="new-connection-text">
                {t("WS_NEW_CONNECTION_DOCUMENTS_TEXT", "Keep these ready on your device or in DigiLocker before you start.")}
              </p>
              {wsDocsLoading ? <Loader type="list" rows={3} /> : renderDocumentGroup("REQUIRED", "Required documents", requiredDocuments)}
            </Card>

            <div className="new-connection-side">
              <section className="new-connection-digilocker">
                <span className="new-connection-digilocker-icon">
                  <DocumentIcon />
                </span>
                <div>
                  <h2 className="new-connection-heading">{t("WS_NEW_CONNECTION_DIGILOCKER_TITLE", "Faster with DigiLocker")}</h2>
                  <p className="new-connection-text">
                    {t(
                      "WS_NEW_CONNECTION_DIGILOCKER_TEXT",
                      "Bring your verified Aadhaar, electricity bill and identity documents straight from DigiLocker, with no manual upload.",
                    )}
                  </p>
                </div>
              </section>
              {!wsDocsLoading && optionalDocuments.length > 0 && (
                <Card className="new-connection-card">{renderDocumentGroup("OPTIONAL", "Only if applicable", optionalDocuments)}</Card>
              )}
            </div>
            {startButton("bottom")}
          </div>
        )}

        {isVerificationStep && (
          <Card className="new-connection-card">
            <h2 className="new-connection-heading">{t("WS_NEW_CONNECTION_STEP_MOBILE", "Verify your mobile number")}</h2>
            <p className="new-connection-text">
              {t("WS_NEW_CONNECTION_VERIFY_TEXT", "We send an OTP to the mobile number registered with your property.")}
            </p>

            <div className="new-connection-fields">
              <div>
                <label className="mutation-start-label" htmlFor="ws-info-mobile">
                  {t("WS_MUTATION_REGISTERED_MOBILE_NUMBER", "Registered Mobile Number")}
                </label>
                <div className="new-connection-mobile">
                  <TextInput
                    t={t}
                    id="ws-info-mobile"
                    type="number"
                    isMandatory={false}
                    name="mobileNumber"
                    value={searchMobileNumber}
                    maxLength={10}
                    disabled={true}
                  />
                  {searchMobileNumber?.length === 10 && !isMobileVerified && !showOtpVerification && (
                    <button type="button" className="mutation-button" onClick={handleSendOtp} disabled={isOtpSending}>
                      {isOtpSending ? t("WS_COMMON_SENDING", "Sending...") : t("WS_COMMON_SEND_OTP", "Send OTP")}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="mutation-start-label" htmlFor="ws-info-property">
                  {t("WS_NEW_CONNECTION_PROPERTY", "Your property")}
                </label>
                {isLoading ? (
                  <Loader />
                ) : (
                  <TextInput
                    t={t}
                    id="ws-info-property"
                    type="text"
                    isMandatory={false}
                    name="propertyAddress"
                    value={propertyAddressDisplay}
                    placeholder={isMobileVerified ? t("WS_PROPERTY_ADDRESS_LABEL", "Property Address") : t("WS_NEW_CONNECTION_PROPERTY_HINT", "Shown after the OTP is verified")}
                    disabled={true}
                  />
                )}
              </div>
            </div>

            {showOtpVerification && !isMobileVerified && (
              <div className="mutation-notice">
                <div className="mutation-notice-title">{t("WS_NEW_CONNECTION_ENTER_OTP", "Enter the OTP")}</div>
                <div className="mutation-notice-subtitle">
                  {t("WS_NEW_CONNECTION_OTP_SENT_TO", "Enter the 6-digit OTP sent to")} <strong>{getMaskedPhone(searchMobileNumber)}</strong>
                </div>
                <div className="new-connection-otp">
                  <OTPInput length={6} onChange={setOtp} value={otp} />
                  <div className="new-connection-otp-actions">
                    <button type="button" className="mutation-button" onClick={handleVerifyOtp} disabled={otp.length < 6 || isOtpVerifying}>
                      {isOtpVerifying ? t("WS_COMMON_VERIFYING", "Verifying...") : t("WS_COMMON_VERIFY_OTP", "Verify OTP")}
                    </button>
                    <button type="button" className="mutation-link-button" onClick={handleSendOtp} disabled={timeLeft > 0 || isOtpSending}>
                      {timeLeft > 0 ? `${t("WS_NEW_CONNECTION_RESEND_IN", "Resend OTP in")} ${getResendTime(timeLeft)}` : t("WS_RESEND_OTP", "Resend OTP")}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {searchMobileNumber?.length === 10 && isMobileVerified && !isLoading && propertyOptions.length === 0 && (
              <div className="mutation-notice danger">
                <div className="mutation-notice-title">{t("WS_NEW_CONNECTION_NO_PROPERTY", "No registered property found")}</div>
                <p className="mutation-notice-message">
                  {t(
                    "WS_NEW_CONNECTION_NO_PROPERTY_TEXT",
                    "No property is registered with this mobile number. Register your property first, then apply for the connection.",
                  )}
                </p>
                <div className="mutation-notice-actions">
                  <button className="mutation-button" type="button" onClick={handleCreateProperty}>
                    {t("WS_NEW_CONNECTION_REGISTER_PROPERTY", "Register property")}
                  </button>
                </div>
              </div>
            )}
          </Card>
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
