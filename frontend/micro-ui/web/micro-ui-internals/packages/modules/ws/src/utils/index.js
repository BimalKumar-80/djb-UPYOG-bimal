import { use } from "react";

export const isRwhDocType = (doc) => {
  if (!doc) return false;
  const str = (
    (typeof doc === "string" ? doc : "") +
    " " +
    (doc?.documentType || "") +
    " " +
    (doc?.code || "") +
    " " +
    (doc?.i18nKey || "") +
    " " +
    (doc?.name || "") +
    " " +
    (doc?.documentName || "")
  ).toUpperCase();
  return str.includes("RAIN") || str.includes("HARVEST");
};

export const isStpDocType = (doc) => {
  if (!doc) return false;
  const str = (
    (typeof doc === "string" ? doc : "") +
    " " +
    (doc?.documentType || "") +
    " " +
    (doc?.code || "") +
    " " +
    (doc?.i18nKey || "") +
    " " +
    (doc?.name || "") +
    " " +
    (doc?.documentName || "")
  ).toUpperCase();
  return str.includes("SEWER") || str.includes("SEWAGE") || str.includes("STP") || str.includes("TREATMENT");
};

export const stringReplaceAll = (str = "", searcher = "", replaceWith = "") => {
  if (searcher == "") return str;
  while (str && str.includes(searcher)) {
    str = str.replace(searcher, replaceWith);
  }
  return str;
};

export const mdmsData = async (tenantId, t) => {
  const result = await Digit.MDMSService.getMultipleTypes(tenantId, "tenant", ["tenants", "citymodule"]);

  const filteredResult = result?.tenant.tenants.filter((e) => e.code === tenantId);

  const headerLocale = Digit.Utils.locale.getTransformedLocale(tenantId);
  const ulbGrade = filteredResult?.[0]?.city?.ulbGrade.replaceAll(" ", "_");

  const obj = {
    header: t(`TENANT_TENANTS_${headerLocale}`) + ` ` + t(`ULBGRADE_${ulbGrade}`),
    subHeader: filteredResult?.[0].address,
    description: `${filteredResult?.[0]?.contactNumber} | ${filteredResult?.[0]?.domainUrl} | ${filteredResult?.[0]?.emailId}`,
  };
  return obj;
};

export const convertEpochToDateDMY = (dateEpoch, isModify = false) => {
  if (dateEpoch == null || dateEpoch == undefined || dateEpoch == "") {
    return "NA";
  }
  const dateFromApi = new Date(dateEpoch);
  let month = dateFromApi.getMonth() + 1;
  let day = dateFromApi.getDate();
  let year = dateFromApi.getFullYear();
  month = (month > 9 ? "" : "0") + month;
  day = (day > 9 ? "" : "0") + day;
  // return `${day}-${month}-${year}`;
  return isModify ? `${year}-${month}-${day}` : `${day}-${month}-${year}`;
};

export const convertEpochToDate = (dateEpoch) => {
  if (dateEpoch == null || dateEpoch == undefined || dateEpoch == "") {
    return "NA";
  }
  const dateFromApi = new Date(dateEpoch);
  let month = dateFromApi.getMonth() + 1;
  let day = dateFromApi.getDate();
  let year = dateFromApi.getFullYear();
  month = (month > 9 ? "" : "0") + month;
  day = (day > 9 ? "" : "0") + day;
  return `${day}/${month}/${year}`;
};

export const pdfDownloadLink = (documents = {}, fileStoreId = "", format = "") => {
  /* Need to enhance this util to return required format*/

  let downloadLink = documents?.[fileStoreId] || "";
  let differentFormats = downloadLink?.split(",") || [];
  let fileURL = "";
  differentFormats.length > 0 &&
    differentFormats.map((link) => {
      if (!link.includes("large") && !link.includes("medium") && !link.includes("small")) {
        fileURL = link;
      }
    });
  if (!fileURL && differentFormats.length > 0) {
    fileURL = differentFormats[0];
  }
  return fileURL || downloadLink || "";
};

/*   method to get filename  from fielstore url*/
// export const DownloadReceipt = async (payments,consumerCode, tenantId, businessService, pdfKey = "consolidatedreceipt") => {
//   tenantId = tenantId ? tenantId : Digit.ULBService.getCurrentTenantId();
//   await Digit.Utils.downloadReceipt(consumerCode, businessService, "consolidatedreceipt", tenantId);
// };

export const DownloadReceipt = async (payments, consumerCode, tenantId, businessService) => {
  let response = null;
  if (payments?.fileStoreId) {
    response = { filestoreIds: [payments?.fileStoreId] };
  } else {
    response = await Digit.PaymentService.generatePdf(tenantId, { Payments: [{ ...payments }] }, "ws-onetime-receipt");
  }
  const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: response.filestoreIds[0] });
  window.open(fileStore[response?.filestoreIds[0]], "_blank");
};
export const pdfDocumentName = (documentLink = "", index = 0) => {
  let documentName = decodeURIComponent(documentLink.split("?")[0].split("/").pop().slice(13)) || `Document - ${index + 1}`;
  return documentName;
};

export const getTransaltedLocality = (data) => {
  let localityVariable = data?.tenantId?.replaceAll(".", "_") || stringReplaceAll(data?.tenantId, ".", "_");
  return localityVariable.toUpperCase() + "_REVENUE_" + data?.locality?.code;
};

export const getQueryStringParams = (query) => {
  return query
    ? (/^[?#]/.test(query) ? query.slice(1) : query).split("&").reduce((params, param) => {
        let [key, value] = param.split("=");
        params[key] = value ? decodeURIComponent(value.replace(/\+/g, " ")) : "";
        return params;
      }, {})
    : {};
};

/* Names on a connection or application: the connection holders, otherwise the owners of the property */
export const getConsumerNames = ({ connectionHolders, property }) => {
  const getFullName = (person) => [person?.name, person?.middleName, person?.lastName].filter(Boolean).join(" ");
  const owners = [...(property?.owners || [])].sort((a, b) => a?.additionalDetails?.ownerSequence - b?.additionalDetails?.ownerSequence);

  return (connectionHolders?.length ? connectionHolders : owners).map(getFullName).filter(Boolean).join(", ");
};

export const formatAmount = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;

/* Settings that let a masked address be opened with the eye button */
export const getAddressPrivacy = (property, requestParam) => ({
  uuid: property?.owners?.[0]?.uuid,
  fieldName: ["doorNo", "street", "landmark"],
  model: "Property",
  showValue: true,
  loadData: {
    serviceName: "/property-services/property/_search",
    requestBody: {},
    requestParam,
    jsonPath: "Properties[0].address.street",
    isArray: false,
    d: (response) => {
      const { doorNo, street, landmark } = response?.Properties?.[0]?.address || {};
      return [doorNo, street, landmark].filter(Boolean).join(", ");
    },
  },
});

export const getAddress = (address, t, property) => {
  if (!address && !property) return "";
  const addrObj = typeof address === "object" && address !== null ? address : {};
  const propAddr = property?.address || {};
  const addDetails = property?.additionalDetails || property?.address?.additionalDetails || {};

  const parts = [];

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

  const building =
    addrObj?.buildingName || addrObj?.buildingColonyName || propAddr?.buildingName || propAddr?.buildingColonyName || property?.buildingName || "";
  if (building && String(building).trim() && String(building).trim() !== "NA") {
    parts.push(String(building).trim());
  }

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

  const addressLine2 = addrObj?.addressLine2 || propAddr?.addressLine2 || property?.addressLine2 || "";
  if (addressLine2 && String(addressLine2).trim() && String(addressLine2).trim() !== "NA") {
    parts.push(String(addressLine2).trim());
  }

  const landmark = addrObj?.landmark || addrObj?.landmarkName || propAddr?.landmark || propAddr?.landmarkName || property?.landmark || "";
  if (landmark && String(landmark).trim() && String(landmark).trim() !== "NA") {
    parts.push(String(landmark).trim());
  }

  const tenantId = addrObj?.tenantId || propAddr?.tenantId || property?.tenantId || Digit?.ULBService?.getCurrentTenantId?.();
  const localityRaw = addrObj?.locality || propAddr?.locality || property?.locality;
  const localityCode = localityRaw?.code || (typeof localityRaw === "string" ? localityRaw : null);

  let localityText = "";
  if (localityCode && Digit?.Utils?.pt?.getMohallaLocale) {
    const locLocale = Digit.Utils.pt.getMohallaLocale(localityCode, tenantId);
    localityText = t ? t(locLocale) : locLocale;
  }
  if (!localityText || localityText === localityCode) {
    localityText = localityRaw?.name || localityRaw?.code || "";
  }
  if (localityText && String(localityText).trim() && String(localityText).trim() !== "NA") {
    parts.push(String(localityText).trim());
  }

  const assemblyVal =
    addrObj?.assembly ||
    addrObj?.Assembly ||
    addrObj?.actualAssembly ||
    addrObj?.additionalDetails?.assembly ||
    propAddr?.assembly ||
    propAddr?.Assembly ||
    propAddr?.actualAssembly ||
    propAddr?.additionalDetails?.assembly ||
    addDetails?.assembly ||
    property?.assembly ||
    "";
  const assemblyText = typeof assemblyVal === "object" ? assemblyVal?.name || assemblyVal?.code || "" : String(assemblyVal || "");
  if (assemblyText && assemblyText.trim() && assemblyText.trim() !== "NA") {
    parts.push(assemblyText.trim());
  }

  const zoneVal =
    addrObj?.zone ||
    addrObj?.Zone ||
    addrObj?.actualZone ||
    addrObj?.additionalDetails?.zone ||
    propAddr?.zone ||
    propAddr?.Zone ||
    propAddr?.actualZone ||
    propAddr?.additionalDetails?.zone ||
    addDetails?.zone ||
    property?.zone ||
    "";
  const zoneText = typeof zoneVal === "object" ? zoneVal?.name || zoneVal?.code || "" : String(zoneVal || "");
  if (zoneText && zoneText.trim() && zoneText.trim() !== "NA") {
    parts.push(zoneText.trim());
  }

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
    propAddr?.additionalDetails?.ward ||
    propAddr?.additionalDetails?.block ||
    addDetails?.ward ||
    property?.ward ||
    "";
  const wardText = typeof wardVal === "object" ? wardVal?.name || wardVal?.code || "" : String(wardVal || "");
  if (wardText && wardText.trim() && wardText.trim() !== "NA") {
    parts.push(wardText.trim());
  }

  let cityText = "";
  if (tenantId && Digit?.Utils?.pt?.getCityLocale) {
    const cityLocale = Digit.Utils.pt.getCityLocale(tenantId);
    cityText = t ? t(cityLocale) : cityLocale;
  }
  if (!cityText || cityText === tenantId) {
    cityText = addrObj?.city || propAddr?.city || tenantId || "";
  }
  if (cityText && String(cityText).trim() && String(cityText).trim() !== "NA") {
    parts.push(String(cityText).trim());
  }

  const pincode = addrObj?.pincode || addrObj?.pinCode || propAddr?.pincode || propAddr?.pinCode || property?.pincode || "";
  if (pincode && String(pincode).trim() && String(pincode).trim() !== "NA") {
    parts.push(String(pincode).trim());
  }

  const uniqueParts = [];
  parts.forEach((p) => {
    if (p && !uniqueParts.some((existing) => existing.toLowerCase() === p.toLowerCase())) {
      uniqueParts.push(p);
    }
  });

  return uniqueParts.join(", ");
};

export const toTitleCase = (value) => {
  return Digit?.Utils?.pt?.toTitleCase ? Digit.Utils.pt.toTitleCase(value) : value;
};

export const formatPropertyAddress = (address, t) => {
  if (Digit?.Utils?.pt?.formatPropertyAddress) {
    return Digit.Utils.pt.formatPropertyAddress(address, t) || getAddress(address, t);
  }
  return getAddress(address, t);
};

export const convertDateToEpoch = (dateString, dayStartOrEnd = "dayend") => {
  //example input format : "2018-10-02"
  try {
    const parts = dateString.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    const DateObj = new Date(Date.UTC(parts[1], parts[2] - 1, parts[3]));
    DateObj.setMinutes(DateObj.getMinutes() + DateObj.getTimezoneOffset());
    if (dayStartOrEnd === "dayend") {
      DateObj.setHours(DateObj.getHours() + 24);
      DateObj.setSeconds(DateObj.getSeconds() - 1);
    }
    return DateObj.getTime();
  } catch (e) {
    return dateString;
  }
};

export const convertDateToEpochNew = (dateString, dayStartOrEnd = "dayend") => {
  //example input format : "2018-10-02"
  try {
    const parts = dateString.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    const DateObj = new Date(Date.UTC(parts[1], parts[3] - 1, parts[2]));

    DateObj.setMinutes(DateObj.getMinutes() + DateObj.getTimezoneOffset());
    if (dayStartOrEnd === "dayend") {
      DateObj.setHours(DateObj.getHours() + 24);
      DateObj.setSeconds(DateObj.getSeconds() - 1);
    }
    return DateObj.getTime();
  } catch (e) {
    return dateString;
  }
};

export const convertEpochToDates = (dateEpoch) => {
  if (dateEpoch) {
    const dateFromApi = new Date(dateEpoch);
    let month = dateFromApi.getMonth() + 1;
    let day = dateFromApi.getDate();
    let year = dateFromApi.getFullYear();
    month = (month > 9 ? "" : "0") + month;
    day = (day > 9 ? "" : "0") + day;
    return `${month}/${day}/${year}`;
  } else {
    return null;
  }
};

export const getPattern = (type) => {
  switch (type) {
    case "WSOnlyNumbers":
      return /^[0-9]*$/i;
    case "Name":
      return /^[a-zA-Z\s]{1,50}$/;
    case "MobileNo":
      return /^[6-9][0-9]{9}$/;
    case "MobileNoWithPrivacy":
      return /^([6-9][*]{7}[0-9]{2}|[6-9][0-9]{9})$/;
    case "Amount":
      return /^[0-9]{0,8}$/i;
    case "NonZeroAmount":
      return /^[1-9][0-9]{0,7}$/i;
    case "DecimalNumber":
      return /^\d{0,8}(\.\d{1,2})?$/i;
    //return /(([0-9]+)((\.\d{1,2})?))$/i;
    case "Email":
      return /[A-Za-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,4}$/i;
    //return /^(?=^.{1,64}$)((([^<>()\[\]\\.,;:\s$*@'"]+(\.[^<>()\[\]\\.,;:\s@'"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,})))$/i;
    case "Address":
      return /^[^\$\"<>?\\\\~`!@$%^()+={}\[\]*:;“”‘’]{1,500}$/i;
    case "PAN":
      return /^[A-Za-z]{5}\d{4}[A-Za-z]{1}$/i;
    case "TradeName":
      return /^[-@.\/#&+\w\s]*$/;
    //return /^[^\$\"'<>?\\\\~`!@#$%^()+={}\[\]*,.:;“”‘’]{1,100}$/i;
    case "Date":
      return /^[12]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/i;
    case "UOMValue":
      return /^(0)*[1-9][0-9]{0,5}$/i;
    case "OperationalArea":
      return /^(0)*[1-9][0-9]{0,6}$/i;
    case "NoOfEmp":
      return /^(0)*[1-9][0-9]{0,6}$/i;
    case "GSTNo":
      return /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}\d[Z]{1}[A-Z\d]{1}$/i;
    case "DoorHouseNo":
      return /^[^\$\"'<>?\\\\~`!@$%^()+={}\[\]*:;“”‘’]{1,50}$/i;
    case "BuildingStreet":
      return /^[^\$\"'<>?\\\\~`!@$%^()+={}\[\]*.:;“”‘’]{1,64}$/i;
    case "Pincode":
      return /^[1-9][0-9]{5}$/i;
    case "Landline":
      return /^[0-9]{11}$/i;
    case "PropertyID":
      return /^[a-zA-z0-9\s\\/\-]$/i;
    case "ElectricityConnNo":
      return /^.{1,15}$/i;
    case "DocumentNo":
      return /^[0-9]{1,15}$/i;
    case "eventName":
      return /^[^\$\"<>?\\\\~`!@#$%^()+={}\[\]*,.:;“”]{1,65}$/i;
    case "eventDescription":
      return /^[^\$\"'<>?\\\\~`!@$%^()+={}\[\]*.:;“”‘’]{1,500}$/i;
    case "cancelChallan":
      return /^[^\$\"'<>?\\\\~`!@$%^()+={}\[\]*.:;“”‘’]{1,100}$/i;
    case "FireNOCNo":
      return /^[a-zA-Z0-9-]*$/i;
    case "consumerNo":
      return /^[a-zA-Z0-9/-]*$/i;
    case "AadharNo":
      //return /^\d{4}\s\d{4}\s\d{4}$/;
      return /^([0-9]){12}$/;
    case "ChequeNo":
      return /^(?!0{6})[0-9]{6}$/;
    case "Comments":
      return /^[^\$\"'<>?\\\\~`!@$%^()+={}\[\]*.:;“”‘’]{1,50}$/i;
    case "OldLicenceNo":
      return /^[a-zA-Z0-9-/]{0,64}$/;
  }
};

export const getFiles = async (filesArray, tenant) => {
  try {
    if (!filesArray || filesArray.length === 0) return;
    const targetFile = filesArray[0];
    if (targetFile && typeof targetFile === "object") {
      if (targetFile instanceof File || targetFile?.type) {
        window.open(URL.createObjectURL(targetFile), "_blank");
        return;
      }
      if (targetFile?.fileStoreId) {
        filesArray = [targetFile.fileStoreId];
      }
    }
    const response = await Digit.UploadServices.Filefetch(filesArray, tenant);
    let rawUrl = response?.data?.fileStoreIds?.[0]?.url || (filesArray?.[0] ? response?.data?.[filesArray[0]] : "") || "";
    let fileURL = "";
    if (rawUrl && typeof rawUrl === "string") {
      const linkList = rawUrl.split(",");
      linkList.forEach((link) => {
        const trimmed = link ? link.trim() : "";
        if (trimmed && !trimmed.includes("large") && !trimmed.includes("medium") && !trimmed.includes("small")) {
          fileURL = trimmed;
        }
      });
      if (!fileURL && linkList[0]) {
        fileURL = linkList[0].trim();
      }
    }
    if (fileURL) {
      window.open(fileURL, "_blank");
      return fileURL;
    }
  } catch (error) {
    console.error("Error fetching file URL", error);
  }
};

export const getSignatureDetails = (data) => {
  const signatureFileStoreId =
    data?.declarationData?.signatureFileStoreId ||
    data?.declaration?.signatureFileStoreId ||
    data?.declarationData?.signatureFile?.fileStoreId ||
    data?.declaration?.signatureFile?.fileStoreId ||
    (typeof data?.declarationData?.signatureFile === "string" ? data?.declarationData?.signatureFile : null) ||
    (typeof data?.declaration?.signatureFile === "string" ? data?.declaration?.signatureFile : null) ||
    data?.declaration?.signature ||
    data?.declarationData?.signature ||
    data?.signatureFileStoreId ||
    data?.signatureFile?.fileStoreId ||
    (typeof data?.signatureFile === "string" ? data?.signatureFile : null) ||
    data?.additionalDetails?.signatureFileStoreId ||
    data?.additionalDetails?.signature ||
    data?.additionalDetails?.signatureFile?.fileStoreId ||
    (Array.isArray(data?.documents?.documents)
      ? data.documents.documents.find((d) => d?.documentType === "OWNER.SIGNATURE" || d?.documentType?.includes("SIGNATURE"))?.fileStoreId
      : Array.isArray(data?.documents)
        ? data.documents.find((d) => d?.documentType === "OWNER.SIGNATURE" || d?.documentType?.includes("SIGNATURE"))?.fileStoreId
        : null);

  const signatureFileName =
    data?.declarationData?.signatureFileName ||
    data?.declaration?.signatureFileName ||
    data?.declarationData?.signatureFile?.name ||
    data?.declaration?.signatureFile?.name ||
    data?.declarationData?.signatureFile?.fileName ||
    data?.declaration?.signatureFile?.fileName ||
    data?.signatureFileName ||
    data?.signatureFile?.name ||
    data?.signatureFile?.fileName ||
    data?.additionalDetails?.signatureFileName ||
    "signature.png";

  return { signatureFileStoreId, signatureFileName };
};

export const getNormalizedBankDetails = (data) => {
  const bank = data?.bankDetails?.bankDetails || data?.bankDetails || data?.additionalDetails?.bankDetails || data?.additionalDetails || {};
  const bankName = bank?.bankName || "";
  const branchName = bank?.branchName || bank?.bankBranchName || "";
  const ifscCode = bank?.ifscCode || "";
  const accountNumber = bank?.bankAccountNumber || bank?.accountNumber || "";
  const accountHolderName = bank?.accountHolderName || "";
  const confirmAccountNumber = bank?.confirmAccountNumber || accountNumber || "";

  if (!bankName && !branchName && !ifscCode && !accountNumber) {
    return null;
  }

  return {
    bankName,
    branchName,
    bankBranchName: branchName,
    ifscCode,
    accountNumber,
    bankAccountNumber: accountNumber,
    accountHolderName,
    confirmAccountNumber,
  };
};

export const createPayloadOfWS = async (data) => {
  const userInfo = Digit.UserService.getUser()?.info;
  const isCitizen = userInfo?.type === "CITIZEN" || userInfo?.roles?.some((role) => role.code === "CITIZEN");
  data?.cpt?.details?.owners?.forEach((owner) => {
    if (owner?.permanentAddress) owner.correspondenceAddress = owner?.permanentAddress;
  });

  const srvObj = data?.applicationSelection?.serviceType || data?.ConnectionDetails?.[0]?.serviceType;
  const serviceType = (typeof srvObj === "object" ? srvObj?.code : srvObj)?.toUpperCase() || "WATER";
  const connectionDetailsArray = Array.isArray(data?.ConnectionDetails)
    ? data.ConnectionDetails
    : data?.ConnectionDetails
      ? Object.values(data.ConnectionDetails).filter((i) => typeof i === "object")
      : [];
  const connectionDetail = connectionDetailsArray?.[0] || data?.ConnectionDetails || {};

  const isWater = serviceType?.includes("WATER") || serviceType === "BOTH" || connectionDetail?.water;
  const isSewerage = serviceType?.includes("SEWERAGE") || serviceType === "BOTH" || connectionDetail?.sewerage;

  const connectionDetailsObject = connectionDetail;
  const useDetailsObject = data?.waterConnection?.useDetails || data?.useDetails || connectionDetailsObject || {};
  const connectionHolder = data?.ConnectionHolderDetails?.[0] || data?.ConnectionHolderDetails;

  let allDocuments = Array.isArray(data?.documents?.documents)
    ? [...data.documents.documents]
    : Array.isArray(data?.documents)
      ? [...data.documents]
      : Array.isArray(data?.DocumentsRequired?.documents)
        ? [...data.DocumentsRequired.documents]
        : [];

  const { signatureFileStoreId, signatureFileName } = getSignatureDetails(data);
  if (signatureFileStoreId) {
    const sigIdx = allDocuments.findIndex((d) => d?.documentType === "OWNER.SIGNATURE" || d?.documentType?.includes("SIGNATURE"));
    if (sigIdx !== -1) {
      allDocuments[sigIdx] = {
        ...allDocuments[sigIdx],
        documentType: "OWNER.SIGNATURE",
        fileStoreId: signatureFileStoreId,
        fileName: signatureFileName || allDocuments[sigIdx]?.fileName || "signature.png",
        documentName: "Signature",
        status: "ACTIVE",
      };
    } else {
      allDocuments.push({
        documentType: "OWNER.SIGNATURE",
        fileStoreId: signatureFileStoreId,
        fileName: signatureFileName || "signature.png",
        documentName: "Signature",
        documentUid: "",
        status: "ACTIVE",
      });
    }
  }

  if (data?.djbEmployee?.document) {
    const hasDjbDoc = allDocuments.some((d) => d?.documentType === "OWNER.DJB_EMPLOYEE_ID" || d?.documentType?.includes("DJB_EMPLOYEE_ID"));
    if (!hasDjbDoc) {
      allDocuments.push({
        documentType: "OWNER.DJB_EMPLOYEE_ID",
        fileStoreId: data?.djbEmployee?.document?.fileStoreId || data?.djbEmployee?.document,
        documentUid: "",
        status: "ACTIVE",
      });
    }
  }
  if (data?.governmentEmployee?.organizationDocument) {
    allDocuments.push({
      documentType: "OWNER.GOVERNMENT_EMPLOYEE_ID",
      fileStoreId: data?.governmentEmployee?.organizationDocument?.fileStoreId || data?.governmentEmployee?.organizationDocument,
      documentUid: "",
      status: "ACTIVE",
    });
  }
  if (connectionDetail?.orgDeptDocument) {
    let documentType = "OWNER.ORGANIZATION_DOCUMENT";
    allDocuments.push({
      documentType: documentType,
      fileStoreId: connectionDetail?.orgDeptDocument?.fileStoreId || connectionDetail?.orgDeptDocument,
      documentUid: "",
      status: "ACTIVE",
    });
  }

  allDocuments = allDocuments.map((doc) => {
    const vDate =
      doc?.validityDate ||
      doc?.validityUpTo ||
      doc?.date ||
      doc?.additionalDetails?.validityDate ||
      doc?.additionalDetails?.validityUpTo ||
      doc?.additionalDetails?.date;
    const vEpoch = vDate ? convertDateToEpoch(vDate) : undefined;
    return {
      ...doc,
      ...(vDate ? { validityDate: vDate, validityUpTo: vDate, date: vDate } : {}),
      ...(typeof vEpoch === "number" ? { validityDateEpoch: vEpoch, validityUpToEpoch: vEpoch } : {}),
      additionalDetails: {
        ...(doc?.additionalDetails || {}),
        ...(vDate ? { validityDate: vDate, validityUpTo: vDate, date: vDate } : {}),
        ...(typeof vEpoch === "number" ? { validityDateEpoch: vEpoch, validityUpToEpoch: vEpoch } : {}),
      },
    };
  });

  const rwhDoc = allDocuments.find((d) => isRwhDocType(d));
  const stpDoc = allDocuments.find((d) => isStpDocType(d));
  const docWithValidity = allDocuments.find(
    (d) => d?.validityDate || d?.validityUpTo || d?.date || d?.additionalDetails?.validityDate || d?.additionalDetails?.validityUpTo,
  );

  const rwhValidityDate =
    rwhDoc?.validityDate ||
    rwhDoc?.validityUpTo ||
    rwhDoc?.date ||
    rwhDoc?.additionalDetails?.validityDate ||
    data?.rainWaterHarvesting?.validityDate ||
    data?.rainWaterHarvesting?.validityUpTo ||
    data?.rainWaterHarvesting?.date ||
    data?.additionalDetails?.rainWaterHarvestingValidityDate ||
    data?.additionalDetails?.rwhValidityDate ||
    "";

  const stpValidityDate =
    stpDoc?.validityDate ||
    stpDoc?.validityUpTo ||
    stpDoc?.date ||
    stpDoc?.additionalDetails?.validityDate ||
    data?.sewerTreatmentPlant?.validityDate ||
    data?.sewerTreatmentPlant?.validityUpTo ||
    data?.sewerTreatmentPlant?.date ||
    data?.additionalDetails?.sewerTreatmentPlantValidityDate ||
    data?.additionalDetails?.stpValidityDate ||
    "";

  const overallValidityDate =
    docWithValidity?.validityDate ||
    docWithValidity?.validityUpTo ||
    docWithValidity?.date ||
    docWithValidity?.additionalDetails?.validityDate ||
    rwhValidityDate ||
    stpValidityDate ||
    data?.documents?.validityDate ||
    data?.documents?.validityUpTo ||
    data?.documents?.date ||
    data?.additionalDetails?.validityDate ||
    data?.additionalDetails?.validityUpTo ||
    data?.additionalDetails?.date ||
    "";

  const overallValidityEpoch = overallValidityDate ? convertDateToEpoch(overallValidityDate) : undefined;
  const rwhValidityEpoch = rwhValidityDate ? convertDateToEpoch(rwhValidityDate) : undefined;
  const stpValidityEpoch = stpValidityDate ? convertDateToEpoch(stpValidityDate) : undefined;
  let payload = {
    water: !!isWater,
    sewerage: !!isSewerage,
    connectionHolders: connectionHolder
      ? [
          {
            correspondenceAddress: connectionHolder?.address || connectionHolder?.correspondenceAddress || "",
            fatherOrHusbandName: connectionHolder?.guardian || connectionHolder?.fatherOrHusbandName || "",
            gender: connectionHolder?.gender?.code || connectionHolder?.gender || "",
            mobileNumber: connectionHolder?.mobileNumber || data?.cpt?.details?.owners?.[0]?.mobileNumber || "",
            name: connectionHolder?.name || "",
            middleName: connectionHolder?.middleName || "",
            lastName: connectionHolder?.lastName || "",
            emailId: connectionHolder?.emailId || "",
            watsAppMobileNumber: connectionHolder?.watsAppMobileNumber || "",
            isWatsappSameAsMobile: connectionHolder?.isWatsappSameAsMobile || false,
            ownerType: connectionHolder?.ownerType?.code || connectionHolder?.ownerType || "",
            relationship: connectionHolder?.relationship?.code || connectionHolder?.relationship || "OTHER",
            sameAsPropertyAddress: connectionHolder?.sameAsOwnerDetails || connectionHolder?.sameAsPropertyAddress || false,
          },
        ]
      : [
          {
            correspondenceAddress: data?.propertyAddress?.address || "",
            fatherOrHusbandName: data?.applicant?.ParentorSpouse || "",
            gender: data?.useDetails?.gender?.code || "",
            mobileNumber: data?.contact?.mobileNumber || "",
            name: `${data?.applicant?.firstName} ${data?.applicant?.middleName || ""} ${data?.applicant?.lastName}`.replace(/\s+/g, " ").trim(),
            watsAppMobileNumber: data?.contact?.watsAppMobileNumber || "",
            isWatsappSameAsMobile: data?.contact?.isWatsappSameAsMobile || false,
            ownerType: data?.applicationSelection?.categoryType?.code || "",
            relationship: "OTHER",
            sameAsPropertyAddress: true,
            emailId: data?.contact?.emailId || "",
          },
        ],
    service: isWater && !isSewerage ? "Water" : !isWater && isSewerage ? "Sewerage" : "Water And Sewerage",
    property: {
      ...data?.cpt?.details,
      address: {
        ...data?.cpt?.details?.address,
        city: data?.propertyAddress?.city?.code || data?.propertyAddress?.city || data?.cpt?.details?.address?.city,
        locality: data?.propertyAddress?.locality || data?.cpt?.details?.address?.locality,
        pincode: data?.propertyAddress?.pinCode || data?.cpt?.details?.address?.pincode,
        doorNo: data?.propertyAddress?.houseNo || data?.cpt?.details?.address?.doorNo,
        street: data?.propertyAddress?.street || data?.cpt?.details?.address?.street,
        landmark: data?.propertyAddress?.landmark || data?.cpt?.details?.address?.landmark,
        latitude: data?.propertyAddress?.Latitude || data?.cpt?.details?.address?.latitude,
        longitude: data?.propertyAddress?.Longitude || data?.cpt?.details?.address?.longitude,
        buildingName: data?.propertyAddress?.address || data?.cpt?.details?.address?.buildingName,
        additionalDetails: {
          ...data?.cpt?.details?.address?.additionalDetails,
          assembly: data?.propertyAddress?.Assembly || data?.cpt?.details?.address?.additionalDetails?.assembly,
          block: data?.propertyAddress?.block || data?.cpt?.details?.address?.additionalDetails?.block,
          zone: data?.propertyAddress?.zone || data?.cpt?.details?.address?.additionalDetails?.zone,
        },
      },
    },
    propertyId: data?.cpt?.details?.propertyId,
    roadCuttingInfo: data?.roadCuttingDetails
      ?.filter((o) => o?.roadType?.code !== "")
      .map((details) =>
        details?.id && details?.id !== null
          ? {
              id: details?.id,
              roadType: details?.roadType?.code,
              roadCuttingArea: details?.area,
              status: details?.status,
            }
          : {
              roadType: details?.roadType?.code,
              roadCuttingArea: details?.area,
            },
      ),
    roadCuttingArea: null,
    noOfTaps: null,
    noOfWaterClosets: null,
    noOfToilets: null,
    plumberInfo: data?.plumberDetails
      ?.filter((o) => o?.detailsProvidedBy?.code === "ULB" || o?.detailsProvidedBy === "ULB")
      .map((details) => ({
        licenseNo: details?.plumberLicenseNo,
        name: details?.plumberName,
        mobileNumber: details?.plumberMobileNo,
      })),
    additionalDetails: {
      ...useDetailsObject,
      ...data?.djbEmployee,
      ...data?.disability,
      ...data?.rainWaterHarvesting,
      ...data?.sewerTreatmentPlant,
      isDivyangjan: !!data?.disability?.isDivyangjan,
      hasRainWaterHarvestingCertificate: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
      isRainwaterHarvesting: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
      hasAdequacyCertificate: !!(
        (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
        (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
          data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
          data?.rainWaterHarvesting?.applyForAdequacyCertificate)
      ),
      hasRainWaterHarvestingAdequacyCertificate: !!(
        (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
        (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
          data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
          data?.rainWaterHarvesting?.applyForAdequacyCertificate)
      ),
      applyForAdequacyCertificate: !!(
        (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
        (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
          data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
          data?.rainWaterHarvesting?.applyForAdequacyCertificate)
      ),
      hasSewerTreatmentPlant: !!(
        data?.sewerTreatmentPlant?.hasCertificate ||
        data?.sewerTreatmentPlant?.hasStp ||
        data?.sewerTreatmentPlant?.isSewerTreatmentPlant
      ),
      isSewerTreatmentPlant: !!(
        data?.sewerTreatmentPlant?.hasCertificate ||
        data?.sewerTreatmentPlant?.hasStp ||
        data?.sewerTreatmentPlant?.isSewerTreatmentPlant
      ),
      hasStp: !!(data?.sewerTreatmentPlant?.hasCertificate || data?.sewerTreatmentPlant?.hasStp || data?.sewerTreatmentPlant?.isSewerTreatmentPlant),
      hasStpAdequacyCertificate: !!(
        (data?.sewerTreatmentPlant?.hasCertificate || data?.sewerTreatmentPlant?.hasStp || data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
        (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
      ),
      hasSewerTreatmentPlantAdequacyCertificate: !!(
        (data?.sewerTreatmentPlant?.hasCertificate || data?.sewerTreatmentPlant?.hasStp || data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
        (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
      ),
      applyForStpAdequacyCertificate: !!(
        (data?.sewerTreatmentPlant?.hasCertificate || data?.sewerTreatmentPlant?.hasStp || data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
        (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
          data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
          data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
      ),
      document:
        data?.djbEmployee?.document?.fileStoreId ||
        (typeof data?.djbEmployee?.document === "string" ? data?.djbEmployee?.document : null) ||
        allDocuments.find((d) => d?.documentType === "OWNER.DJB_EMPLOYEE_ID" || d?.documentType?.includes("DJB_EMPLOYEE_ID"))?.fileStoreId ||
        undefined,
      ...(getNormalizedBankDetails(data) ? { ...getNormalizedBankDetails(data), bankDetails: getNormalizedBankDetails(data) } : {}),
      ...data?.declarationData,
      ...data?.declaration,
      ...(signatureFileStoreId
        ? {
            signatureFileStoreId: signatureFileStoreId,
            signatureFileName: signatureFileName,
            signature: signatureFileStoreId,
            signatureFile: { fileStoreId: signatureFileStoreId, fileName: signatureFileName },
          }
        : {}),
      completeAddress: connectionDetailsObject?.completeAddress || "",
      addressType: connectionDetailsObject?.addressType?.code || connectionDetailsObject?.addressType || "",
      zro: data?.zro?.code || data?.zro,
      locality: data?.propertyAddress?.locality?.code || data?.cpt?.details?.address?.locality?.code,
      detailsProvidedBy: data?.plumberDetails?.[0]?.detailsProvidedBy?.code || data?.plumberDetails?.[0]?.detailsProvidedBy || "",
      applicantType:
        data?.applicationSelection?.applicantType?.code || connectionDetailsObject?.applicantType?.code || connectionDetailsObject?.applicantType,
      authorizedRepresentativeName: connectionDetailsObject?.authorizedRepresentativeName || "",
      authorizedRepresentativeDesignation: connectionDetailsObject?.authorizedRepresentativeDesignation || "",
      authorizedRepresentativeMobileNumber: connectionDetailsObject?.authorizedRepresentativeMobileNumber || "",
      authorizedMobileNumber: connectionDetailsObject?.authorizedRepresentativeMobileNumber || "",
      connectionType:
        data?.applicationSelection?.connectionType?.code ||
        connectionDetailsObject?.connectionType?.code ||
        connectionDetailsObject?.connectionType ||
        "Permanent",
      waterDemandType: data?.applicationSelection?.waterDemandType ||
        connectionDetailsObject?.waterDemandType ||
        useDetailsObject?.waterDemandType || { code: "NON_BULK", i18nKey: "WS_WATER_DEMAND_NON_BULK" },
      categoryType:
        useDetailsObject?.categoryType?.code ||
        useDetailsObject?.categoryType ||
        data?.applicationSelection?.categoryType?.code ||
        connectionHolder?.ownerType?.code ||
        connectionHolder?.ownerType,
      noOfFloors:
        useDetailsObject?.noOfFloors?.code ||
        useDetailsObject?.noOfFloors ||
        data?.propertyAddress?.noOfFloors?.code ||
        data?.propertyAddress?.noOfFloors ||
        data?.propertyAddress?.numberOfFloors ||
        data?.cpt?.details?.additionalDetails?.numberOfFloors ||
        data?.cpt?.details?.additionalDetails?.noOfFloors ||
        data?.cpt?.details?.noOfFloors,
      numberOfFloors:
        data?.propertyAddress?.numberOfFloors ||
        data?.propertyAddress?.noOfFloors?.code ||
        data?.propertyAddress?.noOfFloors ||
        useDetailsObject?.noOfFloors?.code ||
        useDetailsObject?.noOfFloors ||
        data?.cpt?.details?.additionalDetails?.numberOfFloors ||
        data?.cpt?.details?.noOfFloors,
      totalNoOfFloors:
        data?.propertyAddress?.totalNoOfFloors ||
        data?.propertyAddress?.totalFloors ||
        data?.cpt?.details?.additionalDetails?.totalNoOfFloors ||
        data?.cpt?.details?.additionalDetails?.totalFloors ||
        data?.cpt?.details?.noOfFloors,
      totalFloors:
        data?.propertyAddress?.totalNoOfFloors ||
        data?.propertyAddress?.totalFloors ||
        data?.cpt?.details?.additionalDetails?.totalNoOfFloors ||
        data?.cpt?.details?.additionalDetails?.totalFloors ||
        data?.cpt?.details?.noOfFloors,
      subCategory: data?.applicationSelection?.subCategory?.code,
      domesticType: data?.applicationSelection?.domesticType?.code,
      temporaryConnection: data?.applicationSelection?.temporaryConnection?.code,
      ownerAuthorizationDoc: data?.applicationSelection?.ownerAuthorizationDoc?.[0]?.[1]?.fileStoreId,
      ownerContactNumber: data?.applicationSelection?.ownerContactNumber,
      isOwnerVerified: data?.applicationSelection?.isOwnerVerified,
      commercialType: data?.applicationSelection?.commercialType?.code,
      govtOrganization: data?.applicationSelection?.govtOrganization,
      departmentType: data?.applicationSelection?.departmentType?.code,
      governmentEmployee: data?.governmentEmployee,
      whatsAppNumber: data?.contact?.whatsAppNumber,
      identityProofNumber: data?.documents?.identityProofNumber,
      ownershipDocumentNumber: data?.documents?.ownershipDocumentNumber,
      otherDocumentNumber: data?.documents?.otherDocumentNumber,
      otherDocumentRemark:
        data?.documents?.otherDocumentRemark ||
        allDocuments.find((d) => d?.documentType?.includes("OTHER_DOCUMENTS") || d?.documentType?.includes("OTHERDOCUMENTS"))?.documentUid ||
        allDocuments.find((d) => d?.documentType?.includes("OTHER_DOCUMENTS") || d?.documentType?.includes("OTHERDOCUMENTS"))?.remarks,
      validityDate: overallValidityDate || undefined,
      validityUpTo: overallValidityDate || undefined,
      date: overallValidityDate || undefined,
      ...(typeof overallValidityEpoch === "number" ? { validityDateEpoch: overallValidityEpoch, validityUpToEpoch: overallValidityEpoch } : {}),
      ...(rwhValidityDate
        ? {
            rwhValidityDate: rwhValidityDate,
            rwhValidityUpTo: rwhValidityDate,
            rainWaterHarvestingValidityDate: rwhValidityDate,
            rainWaterHarvestingValidityUpTo: rwhValidityDate,
            ...(typeof rwhValidityEpoch === "number" ? { rwhValidityDateEpoch: rwhValidityEpoch, rwhValidityUpToEpoch: rwhValidityEpoch } : {}),
          }
        : {}),
      ...(stpValidityDate
        ? {
            stpValidityDate: stpValidityDate,
            stpValidityUpTo: stpValidityDate,
            sewerTreatmentPlantValidityDate: stpValidityDate,
            sewerTreatmentPlantValidityUpTo: stpValidityDate,
            ...(typeof stpValidityEpoch === "number" ? { stpValidityDateEpoch: stpValidityEpoch, stpValidityUpToEpoch: stpValidityEpoch } : {}),
          }
        : {}),
      ...(getNormalizedBankDetails(data) ? { ...getNormalizedBankDetails(data), bankDetails: getNormalizedBankDetails(data) } : {}),
      channel: isCitizen ? "CITIZEN" : "CFC_COUNTER",
    },
    documents: allDocuments,
    tenantId: "dl.djb",
    processInstance: {
      action: "INITIATE",
    },
    channel: isCitizen ? "CITIZEN" : "CFC_COUNTER",
  };

  delete payload.additionalDetails.proposedPipeSize;
  delete payload.additionalDetails.proposedTaps;
  delete payload.additionalDetails.proposedToilets;
  delete payload.additionalDetails.proposedWaterClosets;

  sessionStorage.setItem("WS_DOCUMENTS_INOF", JSON.stringify(allDocuments));
  sessionStorage.setItem("WS_PROPERTY_INOF", JSON.stringify(data?.cpt?.details || {}));
  /* use customiseCreateFormData hook to make some chnages to the water object */
  payload = Digit?.Customizations?.WS?.customiseCreatePayloadOfWS ? Digit?.Customizations?.WS?.customiseCreatePayloadOfWS(data, payload) : payload;
  return payload;
};

export const updatePayloadOfWS = async (data, type) => {
  const useDetailsObject = data?.waterConnection?.useDetails || data?.useDetails || {};
  const { signatureFileStoreId, signatureFileName } = getSignatureDetails(data);
  let docsFromStorage =
    JSON.parse(
      sessionStorage.getItem("WS_DOCUMENTS_INOF") && sessionStorage.getItem("WS_DOCUMENTS_INOF") !== "undefined"
        ? sessionStorage.getItem("WS_DOCUMENTS_INOF")
        : "null",
    ) ||
    data?.documents ||
    [];

  if (Array.isArray(docsFromStorage) && signatureFileStoreId) {
    const hasSig = docsFromStorage.some((d) => d?.documentType === "OWNER.SIGNATURE" || d?.documentType?.includes("SIGNATURE"));
    if (!hasSig) {
      docsFromStorage.push({
        documentType: "OWNER.SIGNATURE",
        fileStoreId: signatureFileStoreId,
        fileName: signatureFileName || "signature.png",
        documentName: "Signature",
        documentUid: "",
        status: "ACTIVE",
      });
    }
  }

  let payload = {
    ...data,
    processInstance: {
      ...data?.processInstance,
      action: "SUBMIT_APPLICATION",
    },
    documents: docsFromStorage,
    property: JSON.parse(
      sessionStorage.getItem("WS_PROPERTY_INOF") && sessionStorage.getItem("WS_PROPERTY_INOF") !== "undefined"
        ? sessionStorage.getItem("WS_PROPERTY_INOF")
        : "null",
    ),
    connectionType: type === "WATER" ? (data?.connectionType === "Permanent" ? "Metered" : data?.connectionType || "Metered") : "Non Metered",
    additionalDetails: {
      ...data?.additionalDetails,
      ...(signatureFileStoreId
        ? {
            signatureFileStoreId: signatureFileStoreId,
            signatureFileName: signatureFileName,
            signature: signatureFileStoreId,
            signatureFile: { fileStoreId: signatureFileStoreId, fileName: signatureFileName },
          }
        : {}),
      connectionType: data?.additionalDetails?.connectionType || "Permanent",
      waterDemandType: data?.additionalDetails?.waterDemandType || { code: "NON_BULK", i18nKey: "WS_WATER_DEMAND_NON_BULK" },
      questions:
        useDetailsObject?.questions ||
        data?.additionalDetails?.questions ||
        data?.cpt?.details?.additionalDetails?.questions ||
        data?.property?.additionalDetails?.questions ||
        [],
      categoryTypeSelectionQuestion:
        useDetailsObject?.categoryTypeSelectionQuestion ||
        data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestion ||
        data?.additionalDetails?.categoryTypeSelectionQuestion ||
        data?.property?.additionalDetails?.categoryTypeSelectionQuestion ||
        null,
      categoryTypeSelectionAnswer:
        useDetailsObject?.categoryTypeSelectionAnswer ||
        data?.cpt?.details?.additionalDetails?.categoryTypeSelectionAnswer ||
        data?.property?.additionalDetails?.categoryTypeSelectionAnswer ||
        data?.additionalDetails?.categoryTypeSelectionAnswer ||
        null,
      categoryTypeSelectionQuestionCode:
        useDetailsObject?.categoryTypeSelectionQuestionCode ||
        data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestionCode ||
        data?.additionalDetails?.categoryTypeSelectionQuestionCode ||
        data?.property?.additionalDetails?.categoryTypeSelectionQuestionCode ||
        null,
      categoryTypeSelectionFollowUpQuestion:
        useDetailsObject?.categoryTypeSelectionFollowUpQuestion ||
        data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
        data?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
        data?.property?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
        null,
      categoryTypeSelectionFollowUpAnswer:
        useDetailsObject?.categoryTypeSelectionFollowUpAnswer ||
        data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
        data?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
        data?.property?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
        null,
      categoryTypeSelectionFollowUpQuestionCode:
        useDetailsObject?.categoryTypeSelectionFollowUpQuestionCode ||
        data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
        data?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
        data?.property?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
        null,
    },
  };
  /* use customiseCreateFormData hook to make some chnages to the water object */
  payload = Digit?.Customizations?.WS?.customiseUpdatePayloadOfWS
    ? Digit?.Customizations?.WS?.customiseUpdatePayloadOfWS(data, payload, type)
    : payload;

  return payload;
};

export const getAllDocumentsForUpdate = (data) => {
  let allDocuments = Array.isArray(data?.documents?.documents)
    ? [...data.documents.documents]
    : Array.isArray(data?.documents)
      ? [...data.documents]
      : [];

  const { signatureFileStoreId, signatureFileName } = getSignatureDetails(data);
  if (signatureFileStoreId) {
    let existingIndex = allDocuments.findIndex((doc) => doc?.documentType === "OWNER.SIGNATURE" || doc?.documentType?.includes("SIGNATURE"));
    if (existingIndex !== -1) {
      allDocuments[existingIndex] = {
        ...allDocuments[existingIndex],
        documentType: "OWNER.SIGNATURE",
        fileStoreId: signatureFileStoreId,
        fileName: signatureFileName || allDocuments[existingIndex]?.fileName || "signature.png",
        documentName: "Signature",
        status: "ACTIVE",
      };
    } else {
      allDocuments.push({
        documentType: "OWNER.SIGNATURE",
        fileStoreId: signatureFileStoreId,
        fileName: signatureFileName || "signature.png",
        documentName: "Signature",
        documentUid: "",
        status: "ACTIVE",
      });
    }
  }

  if (data?.djbEmployee) {
    const isDjbEmp = String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true;
    let existingIndex = allDocuments.findIndex((doc) => doc.documentType === "OWNER.DJB_EMPLOYEE_ID");

    if (isDjbEmp && data?.djbEmployee?.document) {
      if (existingIndex !== -1) {
        allDocuments[existingIndex] = {
          ...allDocuments[existingIndex],
          fileStoreId: data?.djbEmployee?.document?.fileStoreId || data?.djbEmployee?.document,
          status: "ACTIVE",
        };
      } else {
        allDocuments.push({
          documentType: "OWNER.DJB_EMPLOYEE_ID",
          fileStoreId: data?.djbEmployee?.document?.fileStoreId || data?.djbEmployee?.document,
          documentUid: "",
          status: "ACTIVE",
        });
      }
    } else {
      if (existingIndex !== -1) {
        allDocuments[existingIndex].status = "INACTIVE";
      }
    }
  }

  if (data?.governmentEmployee?.organizationDocument) {
    let existingIndex = allDocuments.findIndex((doc) => doc.documentType === "OWNER.GOVERNMENT_EMPLOYEE_ID");
    if (existingIndex !== -1) {
      allDocuments[existingIndex] = {
        ...allDocuments[existingIndex],
        fileStoreId: data?.governmentEmployee?.organizationDocument?.fileStoreId || data?.governmentEmployee?.organizationDocument,
        status: "ACTIVE",
      };
    } else {
      allDocuments.push({
        documentType: "OWNER.GOVERNMENT_EMPLOYEE_ID",
        fileStoreId: data?.governmentEmployee?.organizationDocument?.fileStoreId || data?.governmentEmployee?.organizationDocument,
        documentUid: "",
        status: "ACTIVE",
      });
    }
  }

  const connectionDetailsArray = Array.isArray(data?.ConnectionDetails)
    ? data.ConnectionDetails
    : data?.ConnectionDetails
      ? Object.values(data.ConnectionDetails).filter((i) => typeof i === "object")
      : [];
  const connectionDetail = connectionDetailsArray?.[0] || data?.ConnectionDetails || {};

  if (connectionDetail?.orgDeptDocument) {
    let documentType = "OWNER.ORGANIZATION_DOCUMENT";
    let existingIndex = allDocuments.findIndex((doc) => doc.documentType === documentType);
    if (existingIndex !== -1) {
      allDocuments[existingIndex] = {
        ...allDocuments[existingIndex],
        fileStoreId: connectionDetail?.orgDeptDocument?.fileStoreId || connectionDetail?.orgDeptDocument,
        status: "ACTIVE",
      };
    } else {
      allDocuments.push({
        documentType: documentType,
        fileStoreId: connectionDetail?.orgDeptDocument?.fileStoreId || connectionDetail?.orgDeptDocument,
        documentUid: "",
        status: "ACTIVE",
      });
    }
  }

  return allDocuments;
};

export const convertToWSUpdate = (data) => {
  const { signatureFileStoreId, signatureFileName } = getSignatureDetails(data);
  let formdata = {
    WaterConnection: {
      ...data?.WaterConnectionResult?.WaterConnection?.[0],
      property:
        data?.cpt?.details && Object.keys(data.cpt.details).length > 0
          ? { ...data.cpt.details }
          : data?.property && Object.keys(data.property).length > 0
            ? { ...data.property }
            : data?.WaterConnectionResult?.WaterConnection?.[0]?.property,
      documents: getAllDocumentsForUpdate(data),
      additionalDetails: {
        ...(data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails || {}),
        ...(data?.additionalDetails || {}),
        questions:
          data?.waterConnection?.useDetails?.questions ||
          data?.waterConnection?.questions ||
          data?.useDetails?.questions ||
          data?.additionalDetails?.questions ||
          data?.cpt?.details?.additionalDetails?.questions ||
          data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails?.questions ||
          [],
        categoryTypeSelectionQuestion:
          data?.waterConnection?.useDetails?.categoryTypeSelectionQuestion ||
          data?.categoryTypeSelectionQuestion ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestion ||
          data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails?.categoryTypeSelectionQuestion ||
          waterResult?.additionalDetails?.categoryTypeSelectionQuestion ||
          null,
        categoryTypeSelectionQuestionCode:
          data?.waterConnection?.useDetails?.categoryTypeSelectionQuestionCode ||
          data?.categoryTypeSelectionQuestionCode ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestionCode ||
          waterResult?.additionalDetails?.categoryTypeSelectionQuestionCode ||
          data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails?.categoryTypeSelectionQuestionCode ||
          null,
        categoryTypeSelectionFollowUpQuestion:
          data?.waterConnection?.useDetails?.categoryTypeSelectionFollowUpQuestion ||
          data?.categoryTypeSelectionFollowUpQuestion ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
          waterResult?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
          data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
          null,
        categoryTypeSelectionFollowUpAnswer:
          data?.waterConnection?.useDetails?.categoryTypeSelectionFollowUpAnswer ||
          data?.categoryTypeSelectionFollowUpAnswer ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
          waterResult?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
          data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
          null,
        categoryTypeSelectionFollowUpQuestionCode:
          data?.waterConnection?.useDetails?.categoryTypeSelectionFollowUpQuestionCode ||
          data?.categoryTypeSelectionFollowUpQuestionCode ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
          waterResult?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
          data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
          null,
        ...(signatureFileStoreId
          ? {
              signatureFileStoreId: signatureFileStoreId,
              signatureFileName: signatureFileName,
              signature: signatureFileStoreId,
              signatureFile: { fileStoreId: signatureFileStoreId, fileName: signatureFileName },
            }
          : {}),
        ...(data?.djbEmployee !== undefined
          ? {
              ...data?.djbEmployee,
              isDjbEmployee: String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true,
              employeeId:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.employeeId || ""
                  : "",
              designation:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.designation || ""
                  : "",
              dor:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true ? data?.djbEmployee?.dor || null : null,
              document:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.document?.fileStoreId || data?.djbEmployee?.document || ""
                  : "",
            }
          : {}),
        ...(data?.disability !== undefined
          ? {
              ...data?.disability,
              isDivyangjan: !!data?.disability?.isDivyangjan,
            }
          : {}),
        ...(data?.rainWaterHarvesting !== undefined
          ? {
              ...data?.rainWaterHarvesting,
              hasRainWaterHarvestingCertificate: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              isRainwaterHarvesting: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              hasAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              hasRainWaterHarvestingAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              applyForAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
            }
          : {}),
        ...(data?.sewerTreatmentPlant !== undefined
          ? {
              ...data?.sewerTreatmentPlant,
              hasSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              isSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStp: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              hasSewerTreatmentPlantAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              applyForStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
            }
          : {}),
        ...(getNormalizedBankDetails(data) ? { ...getNormalizedBankDetails(data), bankDetails: getNormalizedBankDetails(data) } : {}),
      },
      processInstance: {
        action: "SUBMIT_APPLICATION",
      },
    },
  };
  /* use customiseCreateFormData hook to make some chnages to the water object */
  formdata = Digit?.Customizations?.WS?.customiseWSUpdate ? Digit?.Customizations?.WS?.customiseWSUpdate(data, formdata) : formdata;

  return formdata;
};

export const convertToEditWSUpdate = (data) => {
  const { signatureFileStoreId, signatureFileName } = getSignatureDetails(data);
  let waterResult = data?.WaterConnectionResult?.WaterConnection?.[0];

  const isPropUpdated = Boolean(
    data?.isPropertyUpdated === true ||
    data?.workflowAction === "RESUBMIT_FOR_INFRA_PAYMENT" ||
    (typeof sessionStorage !== "undefined" && sessionStorage.getItem("WS_WORKFLOW_ACTION") === "RESUBMIT_FOR_INFRA_PAYMENT") ||
    (typeof sessionStorage !== "undefined" && sessionStorage.getItem("IS_PROPERTY_UPDATED") === "true") ||
    (typeof sessionStorage !== "undefined" && data?.propertyId && sessionStorage.getItem("IS_PROPERTY_UPDATED_" + data.propertyId) === "true") ||
    (typeof sessionStorage !== "undefined" &&
      waterResult?.propertyId &&
      sessionStorage.getItem("IS_PROPERTY_UPDATED_" + waterResult.propertyId) === "true") ||
    (data?.property?.auditDetails?.lastModifiedTime &&
      waterResult?.property?.auditDetails?.lastModifiedTime &&
      data.property.auditDetails.lastModifiedTime > waterResult.property.auditDetails.lastModifiedTime) ||
    (data?.property?.auditDetails?.lastModifiedTime &&
      waterResult?.auditDetails?.lastModifiedTime &&
      data.property.auditDetails.lastModifiedTime > waterResult.auditDetails.lastModifiedTime),
  );

  const actionToTake =
    data?.workflowAction ||
    (typeof sessionStorage !== "undefined" && sessionStorage.getItem("WS_WORKFLOW_ACTION")) ||
    (isPropUpdated ? "RESUBMIT_FOR_INFRA_PAYMENT" : "RESUBMIT_APPLICATION");

  let formdata = {
    WaterConnection: {
      id: data?.isEditApplication ? data?.id : waterResult?.id,
      tenantId: data?.isEditApplication ? data?.tenantId : waterResult?.tenantId,
      propertyId: data?.isEditApplication ? data?.propertyId : waterResult?.propertyId,
      applicationNo: data?.isEditApplication ? data?.applicationNo : waterResult?.applicationNo,
      applicationStatus: data?.isEditApplication ? data?.applicationStatus : waterResult?.applicationStatus,
      status: data?.isEditApplication ? data?.status : waterResult?.status,
      connectionNo: (data?.isEditApplication ? data?.connectionNo : waterResult?.connectionNo) || null,
      oldConnectionNo: null,
      documents: getAllDocumentsForUpdate(data),
      plumberInfo: data?.isEditApplication ? data?.plumberInfo : waterResult?.plumberInfo || [],
      roadType: null,
      roadCuttingArea: null,
      roadCuttingInfo: [],
      connectionExecutionDate: (data?.isEditApplication ? data?.connectionExecutionDate : waterResult?.connectionExecutionDate) || null,
      connectionCategory: null,
      connectionType: (data?.isEditApplication ? data?.connectionType : waterResult?.connectionType) || null,
      additionalDetails: {
        ...(waterResult?.additionalDetails || {}),
        ...(data?.isEditApplication ? data?.additionalDetails : waterResult?.additionalDetails),
        ...(signatureFileStoreId
          ? {
              signatureFileStoreId: signatureFileStoreId,
              signatureFileName: signatureFileName,
              signature: signatureFileStoreId,
              signatureFile: { fileStoreId: signatureFileStoreId, fileName: signatureFileName },
            }
          : {}),
        CompletelySatisfied:
          data?.additionalDetails?.CompletelySatisfied !== undefined
            ? data?.additionalDetails?.CompletelySatisfied
            : waterResult?.additionalDetails?.CompletelySatisfied,
        addressType:
          data?.ConnectionDetails?.[0]?.addressType?.code ||
          data?.ConnectionDetails?.[0]?.addressType ||
          (data?.isEditApplication ? data?.additionalDetails?.addressType : waterResult?.additionalDetails?.addressType) ||
          "",
        completeAddress:
          data?.ConnectionDetails?.[0]?.completeAddress ||
          (data?.isEditApplication ? data?.additionalDetails?.completeAddress : waterResult?.additionalDetails?.completeAddress) ||
          "",
        ...(data?.djbEmployee !== undefined
          ? {
              ...data?.djbEmployee,
              isDjbEmployee: String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true,
              employeeId:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.employeeId || ""
                  : "",
              designation:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.designation || ""
                  : "",
              dor:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true ? data?.djbEmployee?.dor || null : null,
              document:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.document?.fileStoreId || data?.djbEmployee?.document || ""
                  : "",
            }
          : {}),
        ...(data?.disability !== undefined
          ? {
              ...data?.disability,
              isDivyangjan: !!data?.disability?.isDivyangjan,
            }
          : {}),
        ...(data?.rainWaterHarvesting !== undefined
          ? {
              ...data?.rainWaterHarvesting,
              hasRainWaterHarvestingCertificate: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              isRainwaterHarvesting: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              hasAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              hasRainWaterHarvestingAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              applyForAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
            }
          : {}),
        ...(data?.sewerTreatmentPlant !== undefined
          ? {
              ...data?.sewerTreatmentPlant,
              hasSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              isSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStp: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              hasSewerTreatmentPlantAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              applyForStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
            }
          : {}),
        ...(getNormalizedBankDetails(data) ? { ...getNormalizedBankDetails(data), bankDetails: getNormalizedBankDetails(data) } : {}),
        ...(data?.waterConnection?.useDetails
          ? {
              plotArea: data.waterConnection.useDetails.plotArea || data?.additionalDetails?.plotArea || waterResult?.additionalDetails?.plotArea,
              plotSize: data.waterConnection.useDetails.plotArea || data?.additionalDetails?.plotSize || waterResult?.additionalDetails?.plotSize,
              builtUpArea:
                data.waterConnection.useDetails.builtUpArea || data?.additionalDetails?.builtUpArea || waterResult?.additionalDetails?.builtUpArea,
              heightOfTheBuilding:
                data.waterConnection.useDetails.heightOfTheBuilding ||
                data?.additionalDetails?.heightOfTheBuilding ||
                waterResult?.additionalDetails?.heightOfTheBuilding,
              categoryType:
                data.waterConnection.useDetails.categoryType?.code ||
                data.waterConnection.useDetails.categoryType ||
                data?.additionalDetails?.categoryType ||
                waterResult?.additionalDetails?.categoryType,
              propertyCategory:
                data.waterConnection.useDetails.propertyCategory?.code ||
                data.waterConnection.useDetails.propertyCategory ||
                data?.additionalDetails?.propertyCategory ||
                waterResult?.additionalDetails?.propertyCategory,
              propertyType:
                data.waterConnection.useDetails.propertyType?.code ||
                data.waterConnection.useDetails.propertyType ||
                data?.additionalDetails?.propertyType ||
                waterResult?.additionalDetails?.propertyType,
              waterConnectionUsageType:
                data.waterConnection.useDetails.WaterConnectionUsageType?.code ||
                data.waterConnection.useDetails.WaterConnectionUsageType ||
                data?.additionalDetails?.waterConnectionUsageType ||
                waterResult?.additionalDetails?.waterConnectionUsageType,
              numberOfDwellingUnits:
                data.waterConnection.useDetails.NumberofDwellingUnits ||
                data?.additionalDetails?.numberOfDwellingUnits ||
                data?.property?.additionalDetails?.numberOfDwellingUnits ||
                data?.cpt?.details?.additionalDetails?.numberOfDwellingUnits ||
                waterResult?.additionalDetails?.numberOfDwellingUnits ||
                "",
              categoryTypeSelectionAnswer:
                data?.waterConnection?.useDetails?.categoryTypeSelectionAnswer ||
                data?.categoryTypeSelectionAnswer ||
                data?.cpt?.details?.additionalDetails?.categoryTypeSelectionAnswer ||
                data?.cpt?.details?.additionalDetails?.categoryTypeSelectionAnswer ||
                waterResult?.additionalDetails?.categoryTypeSelectionAnswer ||
                data?.categoryTypeSelectionAnswer ||
                data?.WaterConnectionResult?.WaterConnection?.[0]?.additionalDetails?.categoryTypeSelectionAnswer ||
                null,
              categoryTypeSelectionQuestionCode: null,
              questions:
                data?.waterConnection?.useDetails?.questions ||
                data?.waterConnection?.questions ||
                data?.useDetails?.questions ||
                data?.additionalDetails?.questions ||
                data?.cpt?.details?.additionalDetails?.questions ||
                data?.waterConnection?.useDetails?.categoryTypeSelectionQuestionCode ||
                data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestionCode ||
                data?.categoryTypeSelectionQuestionCode ||
                waterResult?.additionalDetails?.questions ||
                waterResult?.additionalDetails?.categoryTypeSelectionQuestionCode ||
                [],
            }
          : {}),
      },
      auditDetails: data?.isEditApplication ? data?.auditDetails : waterResult?.auditDetails,
      processInstance: data?.isEditApplication
        ? {
            ...data?.processInstance,
            action: actionToTake,
          }
        : {
            ...waterResult?.processInstance,
            action: "SUBMIT_APPLICATION",
          },
      applicationType: data?.isEditApplication ? data?.applicationType : "MODIFY_WATER_CONNECTION",
      dateEffectiveFrom: convertDateToEpoch(Date.now() + 86400000),
      connectionHolders: data?.isEditApplication
        ? !data?.ConnectionHolderDetails?.[0]?.isOwnerSame
          ? [
              {
                correspondenceAddress: data?.ConnectionHolderDetails?.[0]?.address || "",
                fatherOrHusbandName: data?.ConnectionHolderDetails?.[0]?.guardian || "",
                gender: data?.ConnectionHolderDetails?.[0]?.gender?.code || "",
                mobileNumber: data?.ConnectionHolderDetails?.[0]?.mobileNumber || "",
                name: data?.ConnectionHolderDetails?.[0]?.name || "",
                middleName: data?.ConnectionHolderDetails?.[0]?.middleName || "",
                lastName: data?.ConnectionHolderDetails?.[0]?.lastName || "",
                emailId: data?.ConnectionHolderDetails?.[0]?.emailId || "",
                watsAppMobileNumber: data?.ConnectionHolderDetails?.[0]?.watsAppMobileNumber || "",
                ownerType: data?.ConnectionHolderDetails?.[0]?.specialCategoryType?.code || "",
                relationship: data?.ConnectionHolderDetails?.[0]?.relationship?.code || "",
                sameAsPropertyAddress: data?.ConnectionHolderDetails?.[0]?.sameAsOwnerDetails,
              },
            ]
          : null
        : waterResult?.connectionHolders,
      oldApplication: false,
      channel: Digit.UserService.getUser()?.info?.type?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
      waterSource: (data?.isEditApplication ? data?.waterSource : waterResult?.waterSource) || null,
      meterId: (data?.isEditApplication ? data?.meterId : waterResult?.meterId) || null,
      meterInstallationDate: (data?.isEditApplication ? data?.meterInstallationDate : waterResult?.meterInstallationDate) || null,
      proposedPipeSize: data?.waterConectionDetails?.proposedPipeSize?.code,
      proposedTaps: data?.waterConectionDetails?.proposedTaps,
      pipeSize: (data?.isEditApplication ? data?.pipeSize : waterResult?.pipeSize) || null,
      noOfTaps: (data?.isEditApplication ? data?.noOfTaps : waterResult?.noOfTaps) || null,
      waterSourceSubSource: null,
      waterSubSource: (data?.isEditApplication ? data?.waterSubSource : waterResult?.waterSubSource) || null,
      property: (() => {
        const baseProp =
          data?.cpt?.details && Object.keys(data.cpt.details).length > 0
            ? { ...data.cpt.details }
            : data?.property && Object.keys(data.property).length > 0
              ? { ...data.property }
              : { ...(waterResult?.property || {}) };

        const formAddress = data?.propertyLocationDetails || data?.propertyAddress || {};
        const useDetails = data?.waterConnection?.useDetails || data?.proposedUsageDetails || {};

        return {
          ...baseProp,
          ...(Object.keys(formAddress).length > 0
            ? {
                address: {
                  ...(baseProp?.address || {}),
                  doorNo: formAddress.houseNo || formAddress.doorNo || baseProp?.address?.doorNo,
                  street: formAddress.streetName || formAddress.street || baseProp?.address?.street,
                  landmark: formAddress.landmark || baseProp?.address?.landmark,
                  addressLine1: formAddress.addressLine1 || formAddress.street || baseProp?.address?.addressLine1,
                  addressLine2: formAddress.addressLine2 || baseProp?.address?.addressLine2,
                  pincode: formAddress.pincode || formAddress.pinCode || baseProp?.address?.pincode,
                  assembly:
                    formAddress.actualAssembly ||
                    formAddress.assembly?.name ||
                    formAddress.assembly?.code ||
                    formAddress.assembly ||
                    baseProp?.address?.assembly,
                  ward:
                    formAddress.actualWard ||
                    formAddress.ward?.name ||
                    formAddress.ward?.code ||
                    formAddress.ward ||
                    formAddress.block?.name ||
                    formAddress.block?.code ||
                    formAddress.block ||
                    baseProp?.address?.ward,
                  zone: formAddress.actualZone || formAddress.zone?.name || formAddress.zone?.code || formAddress.zone || baseProp?.address?.zone,
                },
              }
            : {}),
          ...(Object.keys(useDetails).length > 0
            ? {
                landArea: useDetails.plotArea ? Number(useDetails.plotArea) : baseProp?.landArea,
                superBuiltUpArea: useDetails.builtUpArea ? Number(useDetails.builtUpArea) : baseProp?.superBuiltUpArea,
                heightOfTheBuilding: useDetails.heightOfTheBuilding ? Number(useDetails.heightOfTheBuilding) : baseProp?.heightOfTheBuilding,
                noOfDwellingUnits: useDetails.NumberofDwellingUnits
                  ? Number(useDetails.NumberofDwellingUnits)
                  : baseProp?.noOfDwellingUnits ||
                    baseProp?.additionalDetails?.numberOfDwellingUnits ||
                    baseProp?.additionalDetails?.noOfDwellingUnits,
                additionalDetails: {
                  ...(baseProp?.additionalDetails || {}),
                  plotArea: useDetails.plotArea || baseProp?.additionalDetails?.plotArea,
                  builtUpArea: useDetails.builtUpArea || baseProp?.additionalDetails?.builtUpArea,
                  heightOfTheBuilding: useDetails.heightOfTheBuilding || baseProp?.additionalDetails?.heightOfTheBuilding,
                  numberOfDwellingUnits:
                    useDetails.NumberofDwellingUnits ||
                    baseProp?.additionalDetails?.numberOfDwellingUnits ||
                    baseProp?.additionalDetails?.noOfDwellingUnits ||
                    baseProp?.noOfDwellingUnits ||
                    "",
                  yearOfConstruction:
                    useDetails.SelectYearofConstruction?.value ||
                    useDetails.SelectYearofConstruction ||
                    baseProp?.additionalDetails?.yearOfConstruction,
                  categoryType: useDetails.categoryType?.code || useDetails.categoryType || baseProp?.additionalDetails?.categoryType,
                  propertyCategory: useDetails.propertyCategory?.code || useDetails.propertyCategory || baseProp?.additionalDetails?.propertyCategory,
                  propertyType: useDetails.propertyType?.code || useDetails.propertyType || baseProp?.additionalDetails?.propertyType,
                  waterConnectionUsageType:
                    useDetails.WaterConnectionUsageType?.code ||
                    useDetails.WaterConnectionUsageType ||
                    baseProp?.additionalDetails?.waterConnectionUsageType,
                },
              }
            : {}),
        };
      })(),
      dueVerification: data?.isEditApplication ? data?.dueVerification : waterResult?.dueVerification,
      water: data?.applicationType?.includes("WATER") ? true : false,
      sewerage: data?.applicationType?.includes("SEWERAGE") || data?.applicationType?.includes("SW") ? true : false,
      service: data?.isEditApplication ? data?.serviceName?.code : waterResult?.serviceName?.code,
      reviewDocData: [
        // {
        //     "title": "WS_OWNER.IDENTITYPROOF.AADHAAR",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486955487fBbBCkGcdp.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=935dfb4f76083dc3ab7cf0f50aaa0c1c52731e535cf662473118a4118dcc8d87",
        //     "linkText": "View",
        //     "name": "fBbBCkGcdp.png"
        // },
        // {
        //     "title": "WS_OWNER.ADDRESSPROOF.ELECTRICITYBILL",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486960218pBQoKhcLup.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=ed55fd96ec6d54421a6ed4b1734f9a951c54061cbd8bdd4bf3ed676935fc6b2f",
        //     "linkText": "View",
        //     "name": "pBQoKhcLup.png"
        // },
        // {
        //     "title": "WS_ELECTRICITY_BILL",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486965232AirZwKrIUG.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=db098ee216984d9f413eed0bdb42d8b7a3b61794bc9261d92db2476300064323",
        //     "linkText": "View",
        //     "name": "AirZwKrIUG.png"
        // },
        // {
        //     "title": "WS_PLUMBER_REPORT_DRAWING",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486969233XZrstDVnbf.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=6a21266b1aa4352113b115e41dd075b47e20e7989e8b8fee7114957ee26193eb",
        //     "linkText": "View",
        //     "name": "XZrstDVnbf.png"
        // },
        // {
        //     "title": "WS_BUILDING_PLAN_OR_COMPLETION_CERTIFICATE",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486973093GAbDOLwmFf.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=6c6eff841623980714ddb4db3bd69219ae0398675f563c5bc73ed799763d2785",
        //     "linkText": "View",
        //     "name": "GAbDOLwmFf.png"
        // },
        // {
        //     "title": "WS_PROPERTY_TAX_RECIEPT",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486975966JOdiYvhKXM.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=00c949dbb7c66fe67ecee67de401202011ed2fc8c66ec5677230b1a1aa389f9e",
        //     "linkText": "View",
        //     "name": "JOdiYvhKXM.png"
        // }
        ...getAllDocumentsForUpdate(data),
      ],
      proposedWaterClosets: data?.sewerageConnectionDetails?.proposedWaterClosets,
      proposedToilets: data?.sewerageConnectionDetails?.proposedToilets,
      comment: "",
      wfDocuments: [],
      assignee: [],
      action: data?.isEditApplication ? actionToTake : "SUBMIT_APPLICATION",
      assignes: [],
    },
  };
  /* use customiseCreateFormData hook to make some chnages to the water object */
  formdata = Digit?.Customizations?.WS?.customiseEditWSUpdate ? Digit?.Customizations?.WS?.customiseEditWSUpdate(data, formdata) : formdata;

  return formdata;
};

export const convertToEditSWUpdate = (data) => {
  const { signatureFileStoreId, signatureFileName } = getSignatureDetails(data);
  let SewerageResult = data?.SewerageConnectionResult?.SewerageConnections?.[0];
  const actionToTake = data?.workflowAction || "RESUBMIT_APPLICATION";
  let formdata = {
    SewerageConnection: {
      id: data?.isEditApplication ? data?.id : SewerageResult?.id,
      tenantId: data?.isEditApplication ? data?.tenantId : SewerageResult?.tenantId,
      propertyId: data?.isEditApplication ? data?.propertyId : SewerageResult?.propertyId,
      applicationNo: data?.isEditApplication ? data?.applicationNo : SewerageResult?.applicationNo,
      applicationStatus: data?.isEditApplication ? data?.applicationStatus : SewerageResult?.applicationStatus,
      status: data?.isEditApplication ? data?.status : SewerageResult?.status,
      connectionNo: (data?.isEditApplication ? data?.connectionNo : SewerageResult?.connectionNo) || null,
      oldConnectionNo: null,
      documents: getAllDocumentsForUpdate(data),
      plumberInfo: data?.isEditApplication ? data?.plumberInfo : SewerageResult?.plumberInfo || [],
      roadType: null,
      roadCuttingArea: null,
      roadCuttingInfo: [],
      connectionExecutionDate: (data?.isEditApplication ? data?.connectionExecutionDate : SewerageResult?.connectionExecutionDate) || null,
      connectionCategory: null,
      connectionType: (data?.isEditApplication ? data?.connectionType : SewerageResult?.connectionType) || null,
      additionalDetails: {
        ...(SewerageResult?.additionalDetails || {}),
        ...(data?.isEditApplication ? data?.additionalDetails : SewerageResult?.additionalDetails),
        ...(signatureFileStoreId
          ? {
              signatureFileStoreId: signatureFileStoreId,
              signatureFileName: signatureFileName,
              signature: signatureFileStoreId,
              signatureFile: { fileStoreId: signatureFileStoreId, fileName: signatureFileName },
            }
          : {}),
        CompletelySatisfied:
          data?.additionalDetails?.CompletelySatisfied !== undefined
            ? data?.additionalDetails?.CompletelySatisfied
            : SewerageResult?.additionalDetails?.CompletelySatisfied,
        addressType:
          data?.ConnectionDetails?.[0]?.addressType?.code ||
          data?.ConnectionDetails?.[0]?.addressType ||
          (data?.isEditApplication ? data?.additionalDetails?.addressType : SewerageResult?.additionalDetails?.addressType) ||
          "",
        completeAddress:
          data?.ConnectionDetails?.[0]?.completeAddress ||
          (data?.isEditApplication ? data?.additionalDetails?.completeAddress : SewerageResult?.additionalDetails?.completeAddress) ||
          "",
        ...(data?.djbEmployee !== undefined
          ? {
              ...data?.djbEmployee,
              isDjbEmployee: String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true,
              employeeId:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.employeeId || ""
                  : "",
              designation:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.designation || ""
                  : "",
              dor:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true ? data?.djbEmployee?.dor || null : null,
              document:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.document?.fileStoreId || data?.djbEmployee?.document || ""
                  : "",
            }
          : {}),
        ...(data?.disability !== undefined
          ? {
              ...data?.disability,
              isDivyangjan: !!data?.disability?.isDivyangjan,
            }
          : {}),
        ...(data?.rainWaterHarvesting !== undefined
          ? {
              ...data?.rainWaterHarvesting,
              hasRainWaterHarvestingCertificate: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              isRainwaterHarvesting: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              hasAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              hasRainWaterHarvestingAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              applyForAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
            }
          : {}),
        ...(data?.sewerTreatmentPlant !== undefined
          ? {
              ...data?.sewerTreatmentPlant,
              hasSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              isSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStp: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              hasSewerTreatmentPlantAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              applyForStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
            }
          : {}),
        ...(getNormalizedBankDetails(data) ? { ...getNormalizedBankDetails(data), bankDetails: getNormalizedBankDetails(data) } : {}),
        ...(data?.waterConnection?.useDetails
          ? {
              plotArea: data.waterConnection.useDetails.plotArea || data?.additionalDetails?.plotArea || SewerageResult?.additionalDetails?.plotArea,
              plotSize: data.waterConnection.useDetails.plotArea || data?.additionalDetails?.plotSize || SewerageResult?.additionalDetails?.plotSize,
              builtUpArea:
                data.waterConnection.useDetails.builtUpArea || data?.additionalDetails?.builtUpArea || SewerageResult?.additionalDetails?.builtUpArea,
              heightOfTheBuilding:
                data.waterConnection.useDetails.heightOfTheBuilding ||
                data?.additionalDetails?.heightOfTheBuilding ||
                SewerageResult?.additionalDetails?.heightOfTheBuilding,
              categoryType:
                data.waterConnection.useDetails.categoryType?.code ||
                data.waterConnection.useDetails.categoryType ||
                data?.additionalDetails?.categoryType ||
                SewerageResult?.additionalDetails?.categoryType,
              propertyCategory:
                data.waterConnection.useDetails.propertyCategory?.code ||
                data.waterConnection.useDetails.propertyCategory ||
                data?.additionalDetails?.propertyCategory ||
                SewerageResult?.additionalDetails?.propertyCategory,
              propertyType:
                data.waterConnection.useDetails.propertyType?.code ||
                data.waterConnection.useDetails.propertyType ||
                data?.additionalDetails?.propertyType ||
                SewerageResult?.additionalDetails?.propertyType,
              waterConnectionUsageType:
                data.waterConnection.useDetails.WaterConnectionUsageType?.code ||
                data.waterConnection.useDetails.WaterConnectionUsageType ||
                data?.additionalDetails?.waterConnectionUsageType ||
                SewerageResult?.additionalDetails?.waterConnectionUsageType,
              numberOfDwellingUnits:
                data.waterConnection.useDetails.NumberofDwellingUnits ||
                data?.additionalDetails?.numberOfDwellingUnits ||
                data?.property?.additionalDetails?.numberOfDwellingUnits ||
                data?.cpt?.details?.additionalDetails?.numberOfDwellingUnits ||
                SewerageResult?.additionalDetails?.numberOfDwellingUnits ||
                "",
              categoryTypeSelectionQuestion:
                data?.waterConnection?.useDetails?.categoryTypeSelectionQuestion ||
                data?.categoryTypeSelectionQuestion ||
                data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestion ||
                SewerageResult?.additionalDetails?.categoryTypeSelectionQuestion ||
                null,
            }
          : {}),
      },
      auditDetails: data?.isEditApplication ? data?.auditDetails : SewerageResult?.auditDetails,
      processInstance: data?.isEditApplication
        ? {
            ...data?.processInstance,
            action: actionToTake,
          }
        : {
            ...SewerageResult?.processInstance,
            action: "SUBMIT_APPLICATION",
          },
      applicationType: data?.isEditApplication ? data?.applicationType : "MODIFY_WATER_CONNECTION",
      dateEffectiveFrom: convertDateToEpoch(Date.now() + 86400000),
      connectionHolders: data?.isEditApplication
        ? !data?.ConnectionHolderDetails?.[0]?.isOwnerSame
          ? [
              {
                correspondenceAddress: data?.ConnectionHolderDetails?.[0]?.address || "",
                fatherOrHusbandName: data?.ConnectionHolderDetails?.[0]?.guardian || "",
                gender: data?.ConnectionHolderDetails?.[0]?.gender?.code || "",
                mobileNumber: data?.ConnectionHolderDetails?.[0]?.mobileNumber || "",
                name: data?.ConnectionHolderDetails?.[0]?.name || "",
                middleName: data?.ConnectionHolderDetails?.[0]?.middleName || "",
                lastName: data?.ConnectionHolderDetails?.[0]?.lastName || "",
                emailId: data?.ConnectionHolderDetails?.[0]?.emailId || "",
                watsAppMobileNumber: data?.ConnectionHolderDetails?.[0]?.watsAppMobileNumber || "",
                ownerType: data?.ConnectionHolderDetails?.[0]?.specialCategoryType?.code || "",
                relationship: data?.ConnectionHolderDetails?.[0]?.relationship?.code || "",
                sameAsPropertyAddress: data?.ConnectionHolderDetails?.[0]?.sameAsOwnerDetails,
              },
            ]
          : null
        : SewerageResult?.connectionHolders,
      oldApplication: false,
      channel: Digit.UserService.getUser()?.info?.type?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
      waterSource: (data?.isEditApplication ? data?.waterSource : SewerageResult?.waterSource) || null,
      meterId: (data?.isEditApplication ? data?.meterId : SewerageResult?.meterId) || null,
      meterInstallationDate: (data?.isEditApplication ? data?.meterInstallationDate : SewerageResult?.meterInstallationDate) || null,
      proposedPipeSize: data?.waterConectionDetails?.proposedPipeSize?.code,
      proposedTaps: data?.waterConectionDetails?.proposedTaps,
      pipeSize: (data?.isEditApplication ? data?.pipeSize : SewerageResult?.pipeSize) || null,
      noOfTaps: (data?.isEditApplication ? data?.noOfTaps : SewerageResult?.noOfTaps) || null,
      waterSourceSubSource: null,
      waterSubSource: (data?.isEditApplication ? data?.waterSubSource : SewerageResult?.waterSubSource) || null,
      property: (() => {
        const baseProp =
          data?.cpt?.details && Object.keys(data.cpt.details).length > 0
            ? { ...data.cpt.details }
            : data?.property && Object.keys(data.property).length > 0
              ? { ...data.property }
              : { ...(SewerageResult?.property || {}) };

        const formAddress = data?.propertyLocationDetails || data?.propertyAddress || {};
        const useDetails = data?.waterConnection?.useDetails || data?.proposedUsageDetails || {};

        return {
          ...baseProp,
          ...(Object.keys(formAddress).length > 0
            ? {
                address: {
                  ...(baseProp?.address || {}),
                  doorNo: formAddress.houseNo || formAddress.doorNo || baseProp?.address?.doorNo,
                  street: formAddress.streetName || formAddress.street || baseProp?.address?.street,
                  landmark: formAddress.landmark || baseProp?.address?.landmark,
                  addressLine1: formAddress.addressLine1 || formAddress.street || baseProp?.address?.addressLine1,
                  addressLine2: formAddress.addressLine2 || baseProp?.address?.addressLine2,
                  pincode: formAddress.pincode || formAddress.pinCode || baseProp?.address?.pincode,
                  assembly:
                    formAddress.actualAssembly ||
                    formAddress.assembly?.name ||
                    formAddress.assembly?.code ||
                    formAddress.assembly ||
                    baseProp?.address?.assembly,
                  ward:
                    formAddress.actualWard ||
                    formAddress.ward?.name ||
                    formAddress.ward?.code ||
                    formAddress.ward ||
                    formAddress.block?.name ||
                    formAddress.block?.code ||
                    formAddress.block ||
                    baseProp?.address?.ward,
                  zone: formAddress.actualZone || formAddress.zone?.name || formAddress.zone?.code || formAddress.zone || baseProp?.address?.zone,
                },
              }
            : {}),
          ...(Object.keys(useDetails).length > 0
            ? {
                landArea: useDetails.plotArea ? Number(useDetails.plotArea) : baseProp?.landArea,
                superBuiltUpArea: useDetails.builtUpArea ? Number(useDetails.builtUpArea) : baseProp?.superBuiltUpArea,
                heightOfTheBuilding: useDetails.heightOfTheBuilding ? Number(useDetails.heightOfTheBuilding) : baseProp?.heightOfTheBuilding,
                noOfDwellingUnits: useDetails.NumberofDwellingUnits
                  ? Number(useDetails.NumberofDwellingUnits)
                  : baseProp?.noOfDwellingUnits ||
                    baseProp?.additionalDetails?.numberOfDwellingUnits ||
                    baseProp?.additionalDetails?.noOfDwellingUnits,
                additionalDetails: {
                  ...(baseProp?.additionalDetails || {}),
                  plotArea: useDetails.plotArea || baseProp?.additionalDetails?.plotArea,
                  builtUpArea: useDetails.builtUpArea || baseProp?.additionalDetails?.builtUpArea,
                  heightOfTheBuilding: useDetails.heightOfTheBuilding || baseProp?.additionalDetails?.heightOfTheBuilding,
                  numberOfDwellingUnits:
                    useDetails.NumberofDwellingUnits ||
                    baseProp?.additionalDetails?.numberOfDwellingUnits ||
                    baseProp?.additionalDetails?.noOfDwellingUnits ||
                    baseProp?.noOfDwellingUnits ||
                    "",
                  yearOfConstruction:
                    useDetails.SelectYearofConstruction?.value ||
                    useDetails.SelectYearofConstruction ||
                    baseProp?.additionalDetails?.yearOfConstruction,
                  categoryType: useDetails.categoryType?.code || useDetails.categoryType || baseProp?.additionalDetails?.categoryType,
                  propertyCategory: useDetails.propertyCategory?.code || useDetails.propertyCategory || baseProp?.additionalDetails?.propertyCategory,
                  propertyType: useDetails.propertyType?.code || useDetails.propertyType || baseProp?.additionalDetails?.propertyType,
                  waterConnectionUsageType:
                    useDetails.WaterConnectionUsageType?.code ||
                    useDetails.WaterConnectionUsageType ||
                    baseProp?.additionalDetails?.waterConnectionUsageType,
                },
              }
            : {}),
        };
      })(),
      dueVerification: data?.isEditApplication ? data?.dueVerification : SewerageResult?.dueVerification,
      water: data?.applicationType?.includes("WATER") || data?.applicationType?.includes("WS") ? true : false,
      sewerage: data?.applicationType?.includes("SEWERAGE") || data?.applicationType?.includes("SW") ? true : false,
      service: data?.isEditApplication ? data?.serviceName?.code : SewerageResult?.serviceName?.code,
      reviewDocData: [
        // {
        //     "title": "WS_OWNER.IDENTITYPROOF.AADHAAR",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486955487fBbBCkGcdp.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=935dfb4f76083dc3ab7cf0f50aaa0c1c52731e535cf662473118a4118dcc8d87",
        //     "linkText": "View",
        //     "name": "fBbBCkGcdp.png"
        // },
        // {
        //     "title": "WS_OWNER.ADDRESSPROOF.ELECTRICITYBILL",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486960218pBQoKhcLup.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=ed55fd96ec6d54421a6ed4b1734f9a951c54061cbd8bdd4bf3ed676935fc6b2f",
        //     "linkText": "View",
        //     "name": "pBQoKhcLup.png"
        // },
        // {
        //     "title": "WS_ELECTRICITY_BILL",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486965232AirZwKrIUG.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=db098ee216984d9f413eed0bdb42d8b7a3b61794bc9261d92db2476300064323",
        //     "linkText": "View",
        //     "name": "AirZwKrIUG.png"
        // },
        // {
        //     "title": "WS_PLUMBER_REPORT_DRAWING",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486969233XZrstDVnbf.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=6a21266b1aa4352113b115e41dd075b47e20e7989e8b8fee7114957ee26193eb",
        //     "linkText": "View",
        //     "name": "XZrstDVnbf.png"
        // },
        // {
        //     "title": "WS_BUILDING_PLAN_OR_COMPLETION_CERTIFICATE",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486973093GAbDOLwmFf.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=6c6eff841623980714ddb4db3bd69219ae0398675f563c5bc73ed799763d2785",
        //     "linkText": "View",
        //     "name": "GAbDOLwmFf.png"
        // },
        // {
        //     "title": "WS_PROPERTY_TAX_RECIEPT",
        //     "link": "https://egov-rainmaker.s3-ap-south-1.amazonaws.com/pb/WS/April/9/1649486975966JOdiYvhKXM.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA42DEGMQ2NZVNTLNI%2F20220409%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20220409T070847Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=00c949dbb7c66fe67ecee67de401202011ed2fc8c66ec5677230b1a1aa389f9e",
        //     "linkText": "View",
        //     "name": "JOdiYvhKXM.png"
        // }
        ...getAllDocumentsForUpdate(data),
      ],
      proposedWaterClosets: data?.sewerageConnectionDetails?.proposedWaterClosets,
      proposedToilets: data?.sewerageConnectionDetails?.proposedToilets,
      comment: "",
      wfDocuments: [],
      assignee: [],
      action: data?.isEditApplication ? actionToTake : "SUBMIT_APPLICATION",
      assignes: [],
    },
  };
  /* use customiseCreateFormData hook to make some chnages to the water object */
  formdata = Digit?.Customizations?.WS?.customiseEditSWUpdate ? Digit?.Customizations?.WS?.customiseEditSWUpdate(data, formdata) : formdata;
  return formdata;
};

export const convertToSWUpdate = (data) => {
  const { signatureFileStoreId, signatureFileName } = getSignatureDetails(data);
  let formdata = {
    SewerageConnection: {
      ...data?.SewerageConnectionResult?.SewerageConnections?.[0],
      property:
        data?.cpt?.details && Object.keys(data.cpt.details).length > 0
          ? { ...data.cpt.details }
          : data?.property && Object.keys(data.property).length > 0
            ? { ...data.property }
            : data?.SewerageConnectionResult?.SewerageConnections?.[0]?.property,
      connectionType: "Non Metered",
      documents: getAllDocumentsForUpdate(data),
      additionalDetails: {
        ...(data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails || {}),
        ...(data?.additionalDetails || {}),
        questions:
          data?.waterConnection?.useDetails?.questions ||
          data?.waterConnection?.questions ||
          data?.useDetails?.questions ||
          data?.additionalDetails?.questions ||
          data?.cpt?.details?.additionalDetails?.questions ||
          data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails?.questions ||
          [],
        categoryTypeSelectionQuestion:
          data?.waterConnection?.useDetails?.categoryTypeSelectionQuestion ||
          data?.categoryTypeSelectionQuestion ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestion ||
          data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails?.categoryTypeSelectionQuestion ||
          null,
        categoryTypeSelectionAnswer:
          data?.waterConnection?.useDetails?.categoryTypeSelectionAnswer ||
          data?.categoryTypeSelectionAnswer ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionAnswer ||
          data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails?.categoryTypeSelectionAnswer ||
          null,
        categoryTypeSelectionQuestionCode:
          data?.waterConnection?.useDetails?.categoryTypeSelectionQuestionCode ||
          data?.categoryTypeSelectionQuestionCode ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionQuestionCode ||
          data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails?.categoryTypeSelectionQuestionCode ||
          null,
        categoryTypeSelectionFollowUpQuestion:
          data?.waterConnection?.useDetails?.categoryTypeSelectionFollowUpQuestion ||
          data?.categoryTypeSelectionFollowUpQuestion ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
          data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails?.categoryTypeSelectionFollowUpQuestion ||
          null,
        categoryTypeSelectionFollowUpAnswer:
          data?.waterConnection?.useDetails?.categoryTypeSelectionFollowUpAnswer ||
          data?.categoryTypeSelectionFollowUpAnswer ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
          data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails?.categoryTypeSelectionFollowUpAnswer ||
          null,
        categoryTypeSelectionFollowUpQuestionCode:
          data?.waterConnection?.useDetails?.categoryTypeSelectionFollowUpQuestionCode ||
          data?.categoryTypeSelectionFollowUpQuestionCode ||
          data?.cpt?.details?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
          data?.SewerageConnectionResult?.SewerageConnections?.[0]?.additionalDetails?.categoryTypeSelectionFollowUpQuestionCode ||
          null,
        ...(signatureFileStoreId
          ? {
              signatureFileStoreId: signatureFileStoreId,
              signatureFileName: signatureFileName,
              signature: signatureFileStoreId,
              signatureFile: { fileStoreId: signatureFileStoreId, fileName: signatureFileName },
            }
          : {}),
        ...(data?.djbEmployee !== undefined
          ? {
              ...data?.djbEmployee,
              isDjbEmployee: String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true,
              employeeId:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.employeeId || ""
                  : "",
              designation:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.designation || ""
                  : "",
              dor:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true ? data?.djbEmployee?.dor || null : null,
              document:
                String(data?.djbEmployee?.isDjbEmployee) === "true" || data?.djbEmployee?.isDjbEmployee === true
                  ? data?.djbEmployee?.document?.fileStoreId || data?.djbEmployee?.document || ""
                  : "",
            }
          : {}),
        ...(data?.disability !== undefined
          ? {
              ...data?.disability,
              isDivyangjan: !!data?.disability?.isDivyangjan,
            }
          : {}),
        ...(data?.rainWaterHarvesting !== undefined
          ? {
              ...data?.rainWaterHarvesting,
              hasRainWaterHarvestingCertificate: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              isRainwaterHarvesting: !!(data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting),
              hasAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              hasRainWaterHarvestingAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
              applyForAdequacyCertificate: !!(
                (data?.rainWaterHarvesting?.hasCertificate || data?.rainWaterHarvesting?.isRainwaterHarvesting) &&
                (data?.rainWaterHarvesting?.hasAdequacyCertificate ||
                  data?.rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                  data?.rainWaterHarvesting?.applyForAdequacyCertificate)
              ),
            }
          : {}),
        ...(data?.sewerTreatmentPlant !== undefined
          ? {
              ...data?.sewerTreatmentPlant,
              hasSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              isSewerTreatmentPlant: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStp: !!(
                data?.sewerTreatmentPlant?.hasCertificate ||
                data?.sewerTreatmentPlant?.hasStp ||
                data?.sewerTreatmentPlant?.isSewerTreatmentPlant
              ),
              hasStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              hasSewerTreatmentPlantAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
              applyForStpAdequacyCertificate: !!(
                (data?.sewerTreatmentPlant?.hasCertificate ||
                  data?.sewerTreatmentPlant?.hasStp ||
                  data?.sewerTreatmentPlant?.isSewerTreatmentPlant) &&
                (data?.sewerTreatmentPlant?.hasAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForAdequacyCertificate ||
                  data?.sewerTreatmentPlant?.applyForStpAdequacyCertificate)
              ),
            }
          : {}),
        ...(getNormalizedBankDetails(data) ? { ...getNormalizedBankDetails(data), bankDetails: getNormalizedBankDetails(data) } : {}),
      },
      processInstance: {
        action: "SUBMIT_APPLICATION",
      },
    },
  };
  /* use customiseCreateFormData hook to make some chnages to the water object */
  formdata = Digit?.Customizations?.WS?.customiseSWUpdate ? Digit?.Customizations?.WS?.customiseSWUpdate(data, formdata) : formdata;
  return formdata;
};
export const createPayloadOfWSDisconnection = async (data, storeData, service) => {
  const user = Digit.UserService.getUser()?.info?.type;
  let plumberInfo = [];
  if (storeData?.applicationData?.plumberInfo?.length > 0) {
    // let plumberInfoDetails = storeData?.applicationData?.plumberInfo?.[0];
    // if (plumberInfoDetails?.id) delete plumberInfoDetails?.id;
    // plumberInfo = [plumberInfoDetails];

    let plumberInfoData = {};
    if (storeData?.applicationData?.plumberInfo?.[0]?.licenseNo) plumberInfoData.licenseNo = storeData?.applicationData?.plumberInfo?.[0]?.licenseNo;
    if (storeData?.applicationData?.plumberInfo?.[0]?.mobileNumber)
      plumberInfoData.mobileNumber = storeData?.applicationData?.plumberInfo?.[0]?.mobileNumber;
    if (storeData?.applicationData?.plumberInfo?.[0]?.id) plumberInfoData.id = storeData?.applicationData?.plumberInfo?.[0]?.id;
    if (storeData?.applicationData?.plumberInfo?.[0]?.name) plumberInfoData.name = storeData?.applicationData?.plumberInfo?.[0]?.name;
    plumberInfo = [plumberInfoData];
  }

  let wsPayload = {
    WaterConnection: {
      id: storeData?.applicationData?.id,
      applicationNo: storeData?.applicationData?.applicationNo,
      applicationStatus: storeData?.applicationData?.applicationStatus,
      status: storeData?.applicationData?.status,
      connectionNo: storeData?.applicationData?.connectionNo,
      connectionHolders: storeData?.applicationData?.connectionHolders,
      applicationType: "DISCONNECT_WATER_CONNECTION",
      dateEffectiveFrom: convertDateToEpoch(data?.date),
      isdisconnection: true,
      isDisconnectionTemporary: data?.type?.value?.code === "Temporary" || data?.type?.value?.code === "TEMPORARY" ? true : false,
      disconnectionReason:
        data?.reason?.value?.code || data?.reason?.value || data?.reason?.code || data?.reason || storeData?.applicationData?.disconnectionReason,
      documents: data?.documents || storeData?.applicationData?.documents,
      water: true,
      sewerage: false,
      proposedTaps: storeData?.applicationData?.proposedTaps && Number(storeData?.applicationData?.proposedTaps),
      proposedPipeSize: storeData?.applicationData?.proposedPipeSize?.size && Number(storeData?.applicationData?.proposedPipeSize?.size),
      service: "Water",
      property: storeData?.applicationData?.property,
      propertyId: storeData?.applicationData?.propertyId,
      oldConnectionNo: null,
      plumberInfo: plumberInfo?.length > 0 ? plumberInfo : null,
      roadCuttingInfo: storeData?.applicationData?.roadCuttingInfo,
      roadCuttingArea: null,
      roadType: null,
      connectionExecutionDate: storeData?.applicationData?.connectionExecutionDate,
      noOfTaps: storeData?.applicationData?.noOfTaps,
      additionalDetails: storeData?.applicationData?.additionalDetails,
      tenantId: storeData?.applicationData?.tenantId,
      connectionType: storeData?.applicationData?.connectionType || null,
      waterSource: storeData?.applicationData?.waterSource || null,
      processInstance: {
        ...storeData?.applicationData?.processInstance,
        businessService: "DisconnectWSConnection",
        action: "INITIATE",
      },
      channel: user?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
    },
    disconnectRequest: true,
  };

  if (storeData?.applicationData?.connectionType) {
    if (storeData?.applicationData?.meterInstallationDate)
      wsPayload.WaterConnection.meterInstallationDate = storeData?.applicationData?.meterInstallationDate;
    if (storeData?.applicationData?.meterId) wsPayload.WaterConnection.meterId = storeData?.applicationData?.meterId;
  }

  let swPayload = {
    SewerageConnection: {
      id: storeData?.applicationData?.id,
      applicationNo: storeData?.applicationData?.applicationNo,
      applicationStatus: storeData?.applicationData?.applicationStatus,
      status: storeData?.applicationData?.status,
      connectionNo: storeData?.applicationData?.connectionNo,
      connectionHolders: storeData?.applicationData?.connectionHolders,
      applicationType: "DISCONNECT_SEWERAGE_CONNECTION",
      dateEffectiveFrom: convertDateToEpoch(data?.date),
      isdisconnection: true,
      isDisconnectionTemporary: data?.type?.value?.code === "Temporary" ? true : false,
      disconnectionReason:
        data?.reason?.value?.code || data?.reason?.value || data?.reason?.code || data?.reason || storeData?.applicationData?.disconnectionReason,
      documents: data?.documents || storeData?.applicationData?.documents,
      water: false,
      sewerage: true,
      proposedWaterClosets: storeData?.applicationData?.proposedWaterClosets && Number(storeData?.applicationData?.proposedWaterClosets),
      proposedToilets: storeData?.applicationData?.proposedToilets && Number(storeData?.applicationData?.proposedToilets),
      service: "Sewerage",
      property: storeData?.applicationData?.property,
      propertyId: storeData?.applicationData?.propertyId,
      oldConnectionNo: null,
      plumberInfo: plumberInfo?.length > 0 ? plumberInfo : null,
      roadCuttingInfo: storeData?.applicationData?.roadCuttingInfo,
      roadCuttingArea: null,
      roadType: null,
      connectionExecutionDate: storeData?.applicationData?.connectionExecutionDate,
      noOfWaterClosets: storeData?.applicationData?.noOfWaterClosets,
      noOfToilets: storeData?.applicationData?.noOfToilets,
      additionalDetails: storeData?.applicationData?.additionalDetails,
      tenantId: storeData?.applicationData?.tenantId,
      // connectionType: storeData?.applicationData?.connectionType || null,
      connectionType: "Non Metered",
      waterSource: storeData?.applicationData?.waterSource || null,
      processInstance: {
        ...storeData?.applicationData?.processInstance,
        businessService: "DisconnectSWConnection",
        action: "INITIATE",
      },
      channel: user?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
    },
    disconnectRequest: true,
  };

  // if (storeData?.applicationData?.connectionType) {
  //   if (storeData?.applicationData?.meterInstallationDate) swPayload.SewerageConnection.meterInstallationDate = storeData?.applicationData?.meterInstallationDate;
  //   if (storeData?.applicationData?.meterId) swPayload.SewerageConnection.meterId = storeData?.applicationData?.meterId;
  // }

  const isSewerageService =
    (service?.toUpperCase() === "SEWERAGE" || service?.toUpperCase() === "SW") &&
    !storeData?.applicationData?.water &&
    !storeData?.applicationData?.connectionNo?.includes("WS") &&
    !storeData?.applicationData?.applicationNo?.includes("WS");

  let returnObject = isSewerageService ? swPayload : wsPayload;
  /* use customiseCreateFormData hook to make some chnages to the water object */
  returnObject = Digit?.Customizations?.WS?.customiseCreatePayloadOfWSDisconnection
    ? Digit?.Customizations?.WS?.customiseCreatePayloadOfWSDisconnection(data, returnObject, service)
    : returnObject;

  return returnObject;
};
export const createPayloadOfWSReconnection = async (data, storeData, service) => {
  const user = Digit.UserService.getUser()?.info?.type;
  let plumberInfo = [];
  if (storeData?.applicationData?.plumberInfo?.length > 0) {
    // let plumberInfoDetails = storeData?.applicationData?.plumberInfo?.[0];
    // if (plumberInfoDetails?.id) delete plumberInfoDetails?.id;
    // plumberInfo = [plumberInfoDetails];

    let plumberInfoData = {};
    if (storeData?.applicationData?.plumberInfo?.[0]?.licenseNo) plumberInfoData.licenseNo = storeData?.applicationData?.plumberInfo?.[0]?.licenseNo;
    if (storeData?.applicationData?.plumberInfo?.[0]?.mobileNumber)
      plumberInfoData.mobileNumber = storeData?.applicationData?.plumberInfo?.[0]?.mobileNumber;
    if (storeData?.applicationData?.plumberInfo?.[0]?.id) plumberInfoData.id = storeData?.applicationData?.plumberInfo?.[0]?.id;
    if (storeData?.applicationData?.plumberInfo?.[0]?.name) plumberInfoData.name = storeData?.applicationData?.plumberInfo?.[0]?.name;
    plumberInfo = [plumberInfoData];
  }

  let wsPayload = {
    WaterConnection: {
      id: storeData?.applicationData?.id,
      applicationNo: storeData?.applicationData?.applicationNo,
      applicationStatus: storeData?.applicationData?.applicationStatus,
      status: storeData?.applicationData?.status,
      connectionNo: storeData?.applicationData?.connectionNo,
      connectionHolders: storeData?.applicationData?.connectionHolders,
      applicationType: "WATER_RECONNECTION",
      dateEffectiveFrom: convertDateToEpoch(data?.date),
      isdisconnection: false,
      isDisconnectionTemporary: true,
      reconnectionReason:
        data?.reason?.value?.code ||
        (typeof data?.reason?.value === "string" ? data?.reason?.value : null) ||
        (typeof data?.reason === "string" ? data?.reason : null) ||
        data?.reason?.code ||
        "",
      disconnectionReason: "",
      documents: data?.documents,
      water: true,
      sewerage: false,
      proposedTaps: storeData?.applicationData?.proposedTaps && Number(storeData?.applicationData?.proposedTaps),
      proposedPipeSize: storeData?.applicationData?.proposedPipeSize?.size && Number(storeData?.applicationData?.proposedPipeSize?.size),
      service: "Water",
      property: storeData?.applicationData?.property,
      propertyId: storeData?.applicationData?.propertyId,
      oldConnectionNo: null,
      plumberInfo: plumberInfo?.length > 0 ? plumberInfo : null,
      roadCuttingInfo: storeData?.applicationData?.roadCuttingInfo,
      roadCuttingArea: null,
      roadType: null,
      connectionExecutionDate: storeData?.applicationData?.connectionExecutionDate,
      noOfTaps: storeData?.applicationData?.noOfTaps,
      additionalDetails: storeData?.applicationData?.additionalDetails,
      tenantId: storeData?.applicationData?.tenantId,
      connectionType: storeData?.applicationData?.connectionType || null,
      waterSource: storeData?.applicationData?.waterSource || null,
      processInstance: {
        ...storeData?.applicationData?.processInstance,
        action: "INITIATE",
        businessService: "WSReconnection",
      },
      channel: user?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
    },
    disconnectRequest: false,
  };

  if (storeData?.applicationData?.connectionType) {
    if (storeData?.applicationData?.meterInstallationDate)
      wsPayload.WaterConnection.meterInstallationDate = storeData?.applicationData?.meterInstallationDate;
    if (storeData?.applicationData?.meterId) wsPayload.WaterConnection.meterId = storeData?.applicationData?.meterId;
  }

  let swPayload = {
    SewerageConnection: {
      id: storeData?.applicationData?.id,
      applicationNo: storeData?.applicationData?.applicationNo,
      applicationStatus: storeData?.applicationData?.applicationStatus,
      status: storeData?.applicationData?.status,
      connectionNo: storeData?.applicationData?.connectionNo,
      connectionHolders: storeData?.applicationData?.connectionHolders,
      applicationType: "WATER_RECONNECTION",
      dateEffectiveFrom: convertDateToEpoch(data?.date),
      isdisconnection: false,
      isDisconnectionTemporary: true,
      reconnectionReason:
        data?.reason?.value?.code ||
        (typeof data?.reason?.value === "string" ? data?.reason?.value : null) ||
        (typeof data?.reason === "string" ? data?.reason : null) ||
        data?.reason?.code ||
        "",
      disconnectionReason: "",
      documents: data?.documents,
      water: false,
      sewerage: true,
      proposedWaterClosets: storeData?.applicationData?.proposedWaterClosets && Number(storeData?.applicationData?.proposedWaterClosets),
      proposedToilets: storeData?.applicationData?.proposedToilets && Number(storeData?.applicationData?.proposedToilets),
      service: "Sewerage",
      property: storeData?.applicationData?.property,
      propertyId: storeData?.applicationData?.propertyId,
      oldConnectionNo: null,
      plumberInfo: plumberInfo?.length > 0 ? plumberInfo : null,
      roadCuttingInfo: storeData?.applicationData?.roadCuttingInfo,
      roadCuttingArea: null,
      roadType: null,
      connectionExecutionDate: storeData?.applicationData?.connectionExecutionDate,
      noOfWaterClosets: storeData?.applicationData?.noOfWaterClosets,
      noOfToilets: storeData?.applicationData?.noOfToilets,
      additionalDetails: storeData?.applicationData?.additionalDetails,
      tenantId: storeData?.applicationData?.tenantId,
      // connectionType: storeData?.applicationData?.connectionType || null,
      connectionType: "Non Metered",
      waterSource: storeData?.applicationData?.waterSource || null,
      processInstance: {
        ...storeData?.applicationData?.processInstance,
        action: "INITIATE",
        businessService: "SWReconnection",
      },
      channel: user?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
    },
    disconnectRequest: false,
  };

  // if (storeData?.applicationData?.connectionType) {
  //   if (storeData?.applicationData?.meterInstallationDate) swPayload.SewerageConnection.meterInstallationDate = storeData?.applicationData?.meterInstallationDate;
  //   if (storeData?.applicationData?.meterId) swPayload.SewerageConnection.meterId = storeData?.applicationData?.meterId;
  // }

  const isSewerageService =
    (service?.toUpperCase() === "SEWERAGE" || service?.toUpperCase() === "SW") &&
    !storeData?.applicationData?.water &&
    !storeData?.applicationData?.connectionNo?.includes("WS") &&
    !storeData?.applicationData?.applicationNo?.includes("WS");

  let returnObject = isSewerageService ? swPayload : wsPayload;
  /* use customiseCreateFormData hook to make some chnages to the water object */
  // returnObject = Digit?.Customizations?.WS?.customiseCreatePayloadOfWSDisconnection
  //   ? Digit?.Customizations?.WS?.customiseCreatePayloadOfWSDisconnection(data, returnObject, service)
  //   : returnObject;

  return returnObject;
};
export const createPayloadOfWSReSubmitDisconnection = async (data, storeData, service) => {
  const user = Digit.UserService.getUser()?.info?.type;
  let wsPayload = {
    WaterConnection: {
      ...storeData?.applicationData,
      applicationType: "DISCONNECT_WATER_CONNECTION",
      applicationStatus: "RESUBMIT_APPLICATION",
      dateEffectiveFrom: convertDateToEpoch(data?.date),
      isdisconnection: true,
      isDisconnectionTemporary: data?.type?.value?.code === "Temporary" ? true : false,
      disconnectionReason:
        data?.reason?.value?.code || data?.reason?.value || data?.reason?.code || data?.reason || storeData?.applicationData?.disconnectionReason,
      documents: data?.documents || storeData?.applicationData?.documents,
      water: true,
      sewerage: false,
      service: "Water",
      processInstance: {
        ...storeData?.applicationData?.processInstance,
        businessService: "DisconnectWSConnection",
        action: "RESUBMIT_APPLICATION",
      },
      channel: user?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
    },
    disconnectRequest: true,
  };

  if (storeData?.applicationData?.connectionType) {
    if (storeData?.applicationData?.meterInstallationDate)
      wsPayload.WaterConnection.meterInstallationDate = storeData?.applicationData?.meterInstallationDate;
    if (storeData?.applicationData?.meterId) wsPayload.WaterConnection.meterId = storeData?.applicationData?.meterId;
  }

  let swPayload = {
    SewerageConnection: {
      ...storeData?.applicationData,
      applicationType: "DISCONNECT_SEWERAGE_CONNECTION",
      applicationStatus: "RESUBMIT_APPLICATION",
      dateEffectiveFrom: convertDateToEpoch(data?.date),
      isdisconnection: true,
      isDisconnectionTemporary: data?.type?.value?.code === "Temporary" ? true : false,
      disconnectionReason:
        data?.reason?.value?.code || data?.reason?.value || data?.reason?.code || data?.reason || storeData?.applicationData?.disconnectionReason,
      documents: data?.documents || storeData?.applicationData?.documents,
      water: false,
      sewerage: true,
      service: "Sewerage",
      processInstance: {
        ...storeData?.applicationData?.processInstance,
        businessService: "DisconnectSWConnection",
        action: "RESUBMIT_APPLICATION",
      },
      channel: user?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
    },
    disconnectRequest: true,
  };

  // if (storeData?.applicationData?.connectionType) {
  //   if (storeData?.applicationData?.meterInstallationDate) swPayload.SewerageConnection.meterInstallationDate = storeData?.applicationData?.meterInstallationDate;
  //   if (storeData?.applicationData?.meterId) swPayload.SewerageConnection.meterId = storeData?.applicationData?.meterId;
  // }

  const isSewerageService =
    (service?.toUpperCase() === "SEWERAGE" || service?.toUpperCase() === "SW") &&
    !storeData?.applicationData?.water &&
    !storeData?.applicationData?.connectionNo?.includes("WS") &&
    !storeData?.applicationData?.applicationNo?.includes("WS");

  let returnObject = isSewerageService ? swPayload : wsPayload;
  /* use customiseCreateFormData hook to make some chnages to the water object */
  returnObject = Digit?.Customizations?.WS?.customiseCreatePayloadOfWSReSubmitDisconnection
    ? Digit?.Customizations?.WS?.customiseCreatePayloadOfWSReSubmitDisconnection(data, returnObject, service)
    : returnObject;

  return returnObject;
};

export const updatePayloadOfWSDisconnection = async (data, type) => {
  let payload = {
    ...data,
    plumberInfo: data?.plumberInfo?.[0] ? [{ ...data?.plumberInfo?.[0], id: null }] : data?.plumberInfo,
    applicationType: type === "WATER" ? "DISCONNECT_WATER_CONNECTION" : "DISCONNECT_SEWERAGE_CONNECTION",
    processInstance: {
      ...data?.processInstance,
      businessService: type === "WATER" ? "DisconnectWSConnection" : "DisconnectSWConnection",
      action: "SUBMIT_APPLICATION",
    },
  };
  /* use customiseCreateFormData hook to make some chnages to the water object */
  payload = Digit?.Customizations?.WS?.customiseUpdatePayloadOfWSDisconnection
    ? Digit?.Customizations?.WS?.customiseUpdatePayloadOfWSDisconnection(data, payload, type)
    : payload;
  return payload;
};
export const updatePayloadOfWSRestoration = async (data, type) => {
  const payload = await updatePayloadOfWSDisconnection(data, type);
  payload.applicationType = type === "WATER" ? "WATER_RECONNECTION" : "SEWERAGE_RECONNECTION";
  payload.processInstance = {
    ...payload.processInstance,
    businessService: type === "WATER" ? "WSReconnection" : "SWReconnection",
    action: "SUBMIT_APPLICATION",
    moduleName: "ws-services",
  };
  return payload;
};

export const getOwnersforPDF = (property, t) => {
  let interarray = [];
  let finalarray = [];
  property?.owners?.map((ob, index) => {
    interarray = [
      { title: t(`WS_OWNER - ${index}`), value: "" },
      { title: t("WS_CONN_HOLDER_OWN_DETAIL_MOBILE_NO_LABEL"), value: ob?.mobileNumber || "N/A" },
      { title: t("WS_MYCONNECTIONS_OWNER_NAME"), value: ob?.name || "N/A" },
      {
        title: t("WS_OWNER_DETAILS_EMAIL_LABEL"),
        value: ob?.emailId || "N/A",
      },
      {
        title: t("WS_OWN_DETAIL_GENDER_LABEL"),
        value: ob?.gender || "N/A",
      },
      { title: t("WS_OWN_DETAIL_DOB_LABEL"), value: "N/A" },
      { title: t("WS_OWN_DETAIL_FATHER_OR_HUSBAND_NAME"), value: ob?.fatherOrHusbandName || "N/A" },
      { title: t("WS_OWN_DETAIL_RELATION_LABEL"), value: ob?.relationship || "N/A" },
      { title: t("WS_CONN_HOLDER_OWN_DETAIL_CROSADD"), value: ob?.correspondenceAddress || "N/A" },
      { title: t("WS_CONN_HOLDER_OWN_DETAIL_SPECIAL_APPLICANT_LABEL"), value: "none" },
    ];
    finalarray = finalarray.concat(interarray);
  });
  return finalarray;
};

export const getDocumentsForPDF = (app, t) => {
  let finaldocarray = [];
  app?.documents?.map((doc) => {
    finaldocarray.push({
      title: t(doc?.documentType),
      value: doc?.fileName,
    });
  });
};

export const getPDFData = (application, data, tenantInfo, t) => {
  return {
    t: t,
    tenantId: tenantInfo?.code,
    name: `${t(tenantInfo?.i18nKey)} ${t(`ULBGRADE_${tenantInfo?.city?.ulbGrade.toUpperCase().replace(" ", "_").replace(".", "_")}`)}`,
    email: tenantInfo?.emailId,
    phoneNumber: tenantInfo?.contactNumber,
    heading: t(`WS_${application?.applicationType}`),
    breakPageLimit: 4,
    details: [
      {
        title: t("CS_TITLE_APPLICATION_DETAILS"),
        values: [{ title: t("WS_COMMON_APPLICATION_NO_LABEL"), value: application?.applicationNo }],
      },
      {
        title: t("WS_COMMON_PROPERTY_DETAILS"),
        values: [
          { title: t("WS_PROPERTY_ID_LABEL"), value: application?.propertyId || "N/A" },
          { title: t("WS_PROPERTY_TYPE_LABEL"), value: data?.cpt?.details?.propertyType || "N/A" },
          { title: t("WS_PROPERTY_USAGE_TYPE_LABEL"), value: data?.cpt?.details?.usageCategory || "N/A" },
          { title: t("WS_PROPERTY_SUB_USAGE_TYPE_LABEL"), value: "N/A" },
          { title: t("WS_PROP_DETAIL_PLOT_SIZE_LABEL"), value: data?.cpt?.details?.superBuiltUpArea || "N/A" },
          { title: t("WS_PROPERTY_NO_OF_FLOOR_LABEL"), value: data?.cpt?.details?.noOfFloors || "N/A" },
          { title: t("WS_SERV_DETAIL_CONN_RAIN_WATER_HARVESTING_FAC"), value: data?.cpt?.details?.additionalDetails?.isRainwaterHarvesting },
        ],
      },
      {
        title: t("WS_COMMON_PROP_LOC_DETAIL_HEADER"),
        values: [
          { title: t("WS_PROP_DETAIL_CITY"), value: data?.cpt?.details?.address?.city },
          { title: t("WS_PROP_DETAIL_DHNO"), value: data?.cpt?.details?.address?.doorNo },
          { title: t("WS_PROP_DETAIL_BUILD_NAME_LABEL"), value: data?.cpt?.details?.address?.buildingName },
          { title: t("WS_PROP_DETAIL_STREET_NAME"), value: data?.cpt?.details?.address?.street },
          { title: t("WS_PROP_DETAIL_LOCALITY_MOHALLA_LABEL"), value: data?.cpt?.details?.address?.locality?.name },
        ],
      },
      {
        title: t("WS_TASK_PROP_OWN_HEADER"),
        values: getOwnersforPDF(data?.cpt?.details, t),
      },
      {
        ...(application?.applicationType.includes("WATER")
          ? {
              title: t("WS_COMMON_CONNECTION_DETAILS"),
              values: [
                {
                  title: t("WS_APPLY_FOR"),
                  value: application?.applicationType.includes("WATER") ? t("WS_WATER") : t("WS_SEWERAGE"),
                },
                {
                  title: t("WS_CONN_DETAIL_NO_OF_TAPS"),
                  value: application?.proposedTaps,
                },
                {
                  title: t("WS_CONN_DETAIL_PIPE_SIZE"),
                  value: application?.proposedPipeSize,
                },
              ],
            }
          : {
              title: t("WS_COMMON_CONNECTION_DETAILS"),
              values: [
                {
                  title: t("WS_APPLY_FOR"),
                  value: application?.applicationType.includes("WATER") ? t("WS_WATER") : t("WS_SEWERAGE"),
                },
                {
                  title: t("WS_CONN_DETAIL_NO_OF_TOILETS"),
                  value: application?.proposedToilets,
                },
                {
                  title: t("WS_CONN_DETAIL_WATER_CLOSETS"),
                  value: application?.proposedWaterClosets,
                },
              ],
            }),
      },
      {
        title: t("WS_COMMON_CONNECTION_HOLDER_DETAILS_HEADER"),
        values: [
          {
            title: t("WS_CONN_HOLDER_SAME_AS_OWNER_DETAILS"),
            value: application?.connectionHolders == null ? t("CS_YES") : t("CS_NO"),
          },
        ],
      },
      {
        title: t("WS_COMMON_DOCS"),
        values: getDocumentsForPDF(data?.documents, t),
      },
      {
        title: t("WS_COMMON_ADDN_DETAILS"),
        values: [
          {
            title: t("WS_COMMON_TABLE_COL_CONNECTIONTYPE_LABEL"),
            value: application?.connectionType || "NA",
          },
          {
            title: t("WS_SERV_DETAIL_NO_OF_TAPS"),
            value: application?.noOfTaps || "NA",
          },
          {
            title: t("WS_SERV_DETAIL_WATER_SOURCE"),
            value: application?.waterSource || "NA",
          },
          {
            title: t("WS_SERV_DETAIL_WATER_SUB_SOURCE"),
            value: application?.waterSource || "NA",
          },
          {
            title: t("WS_SERV_DETAIL_PIPE_SIZE"),
            value: application?.pipeSize || "NA",
          },
        ],
      },
      {
        title: t("WS_COMMON_PLUMBER_DETAILS"),
        values: [
          {
            title: t("WS_ADDN_DETAILS_PLUMBER_PROVIDED_BY"),
            value: application?.plumberInfo?.providedBy || "NA",
          },
          {
            title: t("WS_ADDN_DETAILS_PLUMBER_LICENCE_NO_LABEL"),
            value: application?.plumberInfo?.licenseNo || "NA",
          },
          {
            title: t("WS_ADDN_DETAILS_PLUMBER_NAME_LABEL"),
            value: application?.plumberInfo?.name || "NA",
          },
          {
            title: t("WS_ADDN_DETAILS_PLUMBER_MOB_NO_LABEL"),
            value: application?.plumberInfo?.mobileNumber || "NA",
          },
        ],
      },
      {
        title: t("WS_ROAD_CUTTING_CHARGE"),
        values: [
          {
            title: t("WS_ADDN_DETAIL_ROAD_TYPE"),
            value: application?.roadType || "NA",
          },
          {
            title: t("WS_ADDN_DETAILS_AREA_LABEL"),
            value: application?.roadCuttingArea || "NA",
          },
        ],
      },
      {
        title: t("WS_ACTIVATION_DETAILS"),
        values: [
          {
            title: t("WS_SERV_DETAIL_CONN_EXECUTION_DATE"),
            value: application?.connectionExecutionDate || "NA",
          },
          {
            title: t("WS_SERV_DETAIL_METER_ID"),
            value: application?.meterId || "NA",
          },
          {
            title: t("WS_ADDN_DETAIL_METER_INSTALL_DATE"),
            value: application?.meterInstallationDate || "NA",
          },
        ],
      },
    ],
  };
};
export const checkForEmployee = (roles) => {
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const userInfo = Digit.UserService.getUser();
  let rolesArray = [];

  const rolearray = userInfo?.info?.roles.filter((item) => {
    for (let i = 0; i < roles.length; i++) {
      if (item.code == roles[i] && item.tenantId === tenantId) rolesArray.push(true);
    }
  });

  return rolesArray?.length;
};

export const getBusinessService = (data, applicationDetails) => {
  const appType = data?.applicationType || applicationDetails?.applicationData?.applicationType || applicationDetails?.applicationType;
  if (appType?.includes("RECONNECT") || data?.serviceType?.includes("RECONNECT") || data?.businessService?.includes("Reconnection")) {
    return data?.service === "SEWERAGE" || data?.serviceType === "SEWERAGE" ? "SWReconnection" : "WSReconnection";
  }
  if (appType?.includes("MUTATION") || data?.serviceType?.includes("MUTATION") || data?.businessService === "WS.MUTATION") {
    return data?.service === "SEWERAGE" || data?.serviceType === "SEWERAGE" ? "SW.MUTATION" : "WS.MUTATION";
  }
  if (appType?.includes("DISCONNECT") || data?.serviceType?.includes("DISCONNECT") || data?.businessService === "WS.DISCONNECTION") {
    return data?.service === "SEWERAGE" || data?.serviceType === "SEWERAGE" ? "SW.DISCONNECTION" : "WS.DISCONNECTION";
  }
  if (data?.service == "WATER") return "WS.ONE_TIME_FEE";
  else return "SW.ONE_TIME_FEE";
};

export const convertApplicationData = (data, serviceType, modify = false, editByConfig = false, t) => {
  data?.propertyDetails?.owners?.forEach((owner) => {
    if (owner?.permanentAddress) owner.correspondenceAddress = owner?.permanentAddress;
  });

  let ConnectionDetails = [
    {
      water: serviceType === "WATER" ? true : false,
      sewerage: serviceType === "WATER" ? false : true,
      applicationNo: data?.applicationData?.applicationNo,
      serviceName: serviceType,
      proposedTaps: Number(data?.applicationData?.proposedTaps) || "",
      proposedPipeSize: data?.applicationData?.proposedPipeSize
        ? {
            i18nKey: data?.applicationData?.proposedPipeSize,
            code: data?.applicationData?.proposedPipeSize,
            size: data?.applicationData?.proposedPipeSize,
          }
        : "",
      proposedToilets: data?.applicationData?.proposedToilets || "",
      proposedWaterClosets: data?.applicationData?.proposedWaterClosets || "",
    },
  ];

  const ConnectionHolderDetails =
    data?.applicationData?.connectionHolders?.length > 0
      ? [
          {
            sameAsOwnerDetails: false,
            uuid: data?.applicationData?.connectionHolders?.[0]?.uuid,
            name: data?.applicationData?.connectionHolders?.[0]?.name || "",
            middleName: data?.applicationData?.connectionHolders?.[0]?.middleName || "",
            lastName: data?.applicationData?.connectionHolders?.[0]?.lastName || "",
            mobileNumber: data?.applicationData?.connectionHolders?.[0]?.mobileNumber || "",
            emailId: data?.applicationData?.connectionHolders?.[0]?.emailId || "",
            watsAppMobileNumber: data?.applicationData?.connectionHolders?.[0]?.watsAppMobileNumber || "",
            isWatsappSameAsMobile:
              data?.applicationData?.connectionHolders?.[0]?.mobileNumber &&
              data?.applicationData?.connectionHolders?.[0]?.mobileNumber === data?.applicationData?.connectionHolders?.[0]?.watsAppMobileNumber
                ? true
                : false,
            guardian: data?.applicationData?.connectionHolders?.[0]?.fatherOrHusbandName || "",
            address: data?.applicationData?.connectionHolders?.[0]?.correspondenceAddress || "",
            gender: data?.applicationData?.connectionHolders?.[0]?.gender
              ? {
                  code: data?.applicationData?.connectionHolders?.[0]?.gender,
                  i18nKey: data?.applicationData?.connectionHolders?.[0]?.gender,
                }
              : "",
            relationship: data?.applicationData?.connectionHolders?.[0]?.relationship
              ? {
                  code: data?.applicationData?.connectionHolders?.[0]?.relationship,
                  i18nKey: data?.applicationData?.connectionHolders?.[0]?.relationship,
                }
              : "",
            ownerType: data?.applicationData?.connectionHolders?.[0]?.ownerType
              ? {
                  code: data?.applicationData?.connectionHolders?.[0]?.ownerType,
                  i18nKey: data?.applicationData?.connectionHolders?.[0]?.ownerType,
                }
              : "",

            documentId: "",
            documentType: "",
            file: "",
          },
        ]
      : [
          {
            sameAsOwnerDetails: true,
            name: "",
            middleName: "",
            lastName: "",
            gender: "",
            mobileNumber: "",
            guardian: "",
            relationship: "",
            address: "",
            ownerType: "",
            documentId: "",
            documentType: "",
            file: "",
          },
        ];

  let documents = [];
  if (data?.applicationData?.documents) {
    data.applicationData.documents.forEach((data) => {
      documents.push({
        active: true,
        code: data?.documentType,
        i18nKey: data?.documentType?.replaceAll(".", "_"),
        documentType: data?.documentType,
        id: data.id,
        documentUid: data?.documentUid,
        fileStoreId: data?.fileStoreId,
        isVerified: data?.isVerified,
      });
    });
  }
  let DocumentsRequired =
    {
      documents: documents,
    } || [];

  let cpt = {};
  cpt["details"] = data?.propertyDetails || {};

  let payload = {};

  const sourceSubDataValue = data?.applicationData?.waterSource ? stringReplaceAll(data?.applicationData?.waterSource?.toUpperCase(), " ", "_") : "";
  const sourceSubDataFilter = sourceSubDataValue ? stringReplaceAll(sourceSubDataValue?.toUpperCase(), ".", "_") : "";

  const connectionDetails =
    serviceType === "WATER"
      ? {
          connectionType: data?.applicationData?.connectionType
            ? {
                code: data?.applicationData?.connectionType,
                i18nKey: t(`WS_CONNECTIONTYPE_${stringReplaceAll(data?.applicationData?.connectionType?.toUpperCase(), " ", "_")}`),
              }
            : "",
          waterSource: data?.applicationData?.waterSource
            ? {
                code: data?.applicationData?.waterSource,
                i18nKey: t(
                  `WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(data?.applicationData?.waterSource?.split(".")[0]?.toUpperCase(), " ", "_")}`,
                ),
              }
            : "",
          sourceSubData: data?.applicationData?.waterSource
            ? {
                code: data?.applicationData?.waterSource,
                i18nKey: t(`WS_SERVICES_MASTERS_WATERSOURCE_${sourceSubDataFilter}`),
              }
            : "",
          pipeSize: data?.applicationData?.pipeSize
            ? {
                code: data?.applicationData?.pipeSize,
                i18nKey: data?.applicationData?.pipeSize,
                size: data?.applicationData?.pipeSize,
              }
            : "",
          noOfTaps: data?.applicationData?.noOfTaps || "",
        }
      : {
          noOfWaterClosets: data?.applicationData?.noOfWaterClosets || "",
          noOfToilets: data?.applicationData?.noOfToilets || "",
        };

  if (modify) {
    const activationDetails = [
      {
        meterId: data?.applicationData?.meterId ? Number(data?.applicationData?.meterId) : "",
        meterInstallationDate: data?.applicationData?.meterInstallationDate
          ? convertEpochToDateDMY(data?.applicationData?.meterInstallationDate, true)
          : null,
        meterInitialReading: data?.applicationData?.additionalDetails?.initialMeterReading
          ? Number(data?.applicationData?.additionalDetails?.initialMeterReading)
          : "",
        connectionExecutionDate: data?.applicationData?.connectionExecutionDate
          ? convertEpochToDateDMY(data?.applicationData?.connectionExecutionDate, true)
          : null,
      },
    ];

    if (window.location.href.includes("modify-application-edit"))
      activationDetails[0].dateEffectiveFrom = data?.applicationData?.dateEffectiveFrom
        ? convertEpochToDateDMY(data?.applicationData?.dateEffectiveFrom, true)
        : null;

    const sourceSubDataValue = data?.applicationData?.waterSource
      ? stringReplaceAll(data?.applicationData?.waterSource?.toUpperCase(), " ", "_")
      : "";
    const sourceSubDataFilter = sourceSubDataValue ? stringReplaceAll(sourceSubDataValue?.toUpperCase(), ".", "_") : "";

    const connectionDetails =
      serviceType === "WATER"
        ? {
            connectionType: data?.applicationData?.connectionType
              ? {
                  code: data?.applicationData?.connectionType,
                  i18nKey: t(`WS_CONNECTIONTYPE_${stringReplaceAll(data?.applicationData?.connectionType?.toUpperCase(), " ", "_")}`),
                }
              : "",
            waterSource: data?.applicationData?.waterSource
              ? {
                  code: data?.applicationData?.waterSource,
                  i18nKey: t(
                    `WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(data?.applicationData?.waterSource?.split(".")[0]?.toUpperCase(), " ", "_")}`,
                  ),
                }
              : "",
            sourceSubData: data?.applicationData?.waterSource
              ? {
                  code: data?.applicationData?.waterSource,
                  i18nKey: t(`WS_SERVICES_MASTERS_WATERSOURCE_${sourceSubDataFilter}`),
                }
              : "",
            pipeSize: data?.applicationData?.pipeSize
              ? {
                  code: data?.applicationData?.pipeSize,
                  i18nKey: data?.applicationData?.pipeSize,
                }
              : "",
            noOfTaps: data?.applicationData?.noOfTaps || "",
          }
        : {
            noOfWaterClosets: data?.applicationData?.noOfWaterClosets || "",
            noOfToilets: data?.applicationData?.noOfToilets || "",
          };
    if (window.location.href.includes("modify-application-edit")) {
      DocumentsRequired = { documents: documents };
    } else {
      DocumentsRequired = { documents: [] };
    }

    payload = {
      ConnectionDetails: ConnectionDetails,
      connectionDetails: [connectionDetails],
      ConnectionHolderDetails: ConnectionHolderDetails,
      activationDetails: activationDetails,
      DocumentsRequired: DocumentsRequired,
      cpt: cpt,
      InfoLabel: "InfoLabel",
    };
  } else {
    payload = {
      ConnectionDetails: ConnectionDetails,
      ConnectionHolderDetails: ConnectionHolderDetails,
      DocumentsRequired: DocumentsRequired,
      cpt: cpt,
      InfoLabel: "InfoLabel",
    };

    let plumberDetails = [
      {
        detailsProvidedBy: data?.applicationData?.additionalDetails?.detailsProvidedBy
          ? {
              i18nKey: data?.applicationData?.additionalDetails?.detailsProvidedBy,
              code: data?.applicationData?.additionalDetails?.detailsProvidedBy,
              size: data?.applicationData?.additionalDetails?.detailsProvidedBy,
            }
          : "",
        plumberName: data?.applicationData?.plumberInfo?.[0].name,
        plumberMobileNo: data?.applicationData?.plumberInfo?.[0].mobileNumber,
        plumberLicenseNo: data?.applicationData?.plumberInfo?.[0].licenseNo,
      },
    ];

    let roadCuttingDetails = data?.applicationData?.roadCuttingInfo
      ? data?.applicationData?.roadCuttingInfo?.map((rc, index) => {
          return rc.id
            ? {
                key: index + "_" + Date.now(),
                id: rc?.id,
                roadType: {
                  i18nKey: `WS_ROADTYPE_` + rc?.roadType,
                  code: rc?.roadType,
                },
                area: rc?.roadCuttingArea,
                status: rc?.status,
              }
            : {
                key: index + "_" + Date.now(),
                roadType: {
                  i18nKey: `WS_ROADTYPE_` + rc?.roadType,
                  code: rc?.roadType,
                },
                area: rc?.roadCuttingArea,
                status: rc?.status,
              };
        })
      : [
          {
            key: 99999 + "_" + Date.now(),
            id: null,
            roadType: {
              i18nKey: "",
              code: "",
            },
            area: "",
            status: "",
          },
        ];

    if (editByConfig) {
      payload.connectionDetails = [connectionDetails];
      payload.plumberDetails = plumberDetails;
      payload.roadCuttingDetails = roadCuttingDetails;
    }
  }

  sessionStorage.setItem("Digit.PT_CREATE_EMP_WS_NEW_FORM", JSON.stringify(payload));
  sessionStorage.setItem("WS_EDIT_APPLICATION_DETAILS", JSON.stringify(data));

  return payload;
};

export const mapExistingDocIdsToPayload = (uploadingDocs = [], existingDocs = []) => {
  if (!Array.isArray(uploadingDocs) || uploadingDocs.length === 0) return uploadingDocs;
  if (!Array.isArray(existingDocs) || existingDocs.length === 0) return uploadingDocs;

  return uploadingDocs.map((doc) => {
    if (doc?.id) return doc;

    const uploadType = doc?.documentType;
    if (!uploadType) return doc;

    const normUpload = String(uploadType).trim().toUpperCase();
    const uploadParts = normUpload.split(".");
    const uploadCode = uploadParts[uploadParts.length - 1];

    const matchedDoc = existingDocs.find((exDoc) => {
      if (!exDoc?.id || !exDoc?.documentType) return false;

      const normExisting = String(exDoc.documentType).trim().toUpperCase();
      const existingParts = normExisting.split(".");
      const existingCode = existingParts[existingParts.length - 1];

      if (normExisting === normUpload) return true;
      if (existingCode === uploadCode) return true;
      if (normExisting.endsWith("." + normUpload) || normUpload.endsWith("." + normExisting)) return true;
      if (normExisting.includes(normUpload) || normUpload.includes(normExisting)) return true;

      return false;
    });

    if (matchedDoc && matchedDoc.id) {
      return {
        ...doc,
        id: matchedDoc.id,
      };
    }

    return doc;
  });
};

export const convertEditApplicationDetails = async (data, appData, actionData) => {
  data?.cpt?.details?.owners?.forEach((owner) => {
    if (owner?.permanentAddress) owner.correspondenceAddress = owner?.permanentAddress;
  });

  const existingDocs = appData?.applicationData?.documents || appData?.documents || [];
  let docs = data?.DocumentsRequired?.documents || [];
  if (docs && docs.length > 0 && existingDocs && existingDocs.length > 0) {
    docs = mapExistingDocIdsToPayload(docs, existingDocs);
  }

  let payload = {
    ...appData.applicationData,
    propertyId: data?.cpt?.details?.propertyId,
    proposedTaps: data?.ConnectionDetails?.[0]?.proposedTaps && Number(data?.ConnectionDetails?.[0]?.proposedTaps),
    proposedPipeSize: data?.ConnectionDetails?.[0]?.proposedPipeSize?.size && Number(data?.ConnectionDetails?.[0]?.proposedPipeSize?.size),
    proposedWaterClosets: data?.ConnectionDetails?.[0]?.proposedWaterClosets && Number(data?.ConnectionDetails?.[0]?.proposedWaterClosets),
    proposedToilets: data?.ConnectionDetails?.[0]?.proposedToilets && Number(data?.ConnectionDetails?.[0]?.proposedToilets),
    connectionHolders: !data?.ConnectionHolderDetails?.[0]?.sameAsOwnerDetails
      ? [
          {
            ...appData?.applicationData?.connectionHolders?.[0],
            correspondenceAddress: data?.ConnectionHolderDetails?.[0]?.address || "",
            fatherOrHusbandName: data?.ConnectionHolderDetails?.[0]?.guardian || "",
            gender: data?.ConnectionHolderDetails?.[0]?.gender?.code || "",
            mobileNumber: data?.ConnectionHolderDetails?.[0]?.mobileNumber || "",
            name: data?.ConnectionHolderDetails?.[0]?.name || "",
            middleName: data?.ConnectionHolderDetails?.[0]?.middleName || "",
            lastName: data?.ConnectionHolderDetails?.[0]?.lastName || "",
            emailId: data?.ConnectionHolderDetails?.[0]?.emailId || "",
            watsAppMobileNumber: data?.ConnectionHolderDetails?.[0]?.watsAppMobileNumber || "",
            ownerType: data?.ConnectionHolderDetails?.[0]?.ownerType?.code || "",
            relationship: data?.ConnectionHolderDetails?.[0]?.relationship?.code || "",
            sameAsPropertyAddress: data?.ConnectionHolderDetails?.[0]?.sameAsOwnerDetails,
          },
        ]
      : null,
    property: data?.cpt?.details,
    processInstance: {
      action: actionData ? actionData : "RESUBMIT_APPLICATION",
    },
    action: actionData ? actionData : "RESUBMIT_APPLICATION",
    documents: docs,
  };

  return payload;
};

export const convertDisonnectApplicationData = (data, serviceType, editByConfig = false, t) => {
  const temp = "TEMPORARY",
    perm = "PERMANENT";

  let disConnectionDetails = [
    {
      consumerNumber: data?.applicationData?.applicationNo,
      disConnectionType: data?.applicationData?.isDisconnectionTemporary ? temp : perm,
      disConnectionReason: data?.applicationData?.disconnectionReason || "",
      disConnectionProposeDate: data?.applicationData?.dateEffectiveFrom
        ? convertEpochToDateDMY(data?.applicationData?.dateEffectiveFrom, true)
        : null,
    },
  ];

  let documents = [];
  if (data?.applicationData?.documents) {
    data.applicationData.documents.forEach((data) => {
      documents.push({
        active: true,
        code: data?.documentType,
        i18nKey: data?.documentType?.replaceAll(".", "_"),
        documentType: data?.documentType,
        id: data.id,
        documentUid: data?.documentUid,
        fileStoreId: data?.fileStoreId,
        isVerified: data?.isVerified,
      });
    });
  }
  let DocumentsRequired = { documents: documents };

  let payload = {};
  payload.disConnectionDetails = disConnectionDetails;
  payload.DocumentsRequired = DocumentsRequired;

  if (editByConfig) {
    let plumberDetails = [
      {
        detailsProvidedBy: data?.applicationData?.additionalDetails?.detailsProvidedBy
          ? {
              i18nKey: data?.applicationData?.additionalDetails?.detailsProvidedBy,
              code: data?.applicationData?.additionalDetails?.detailsProvidedBy,
              size: data?.applicationData?.additionalDetails?.detailsProvidedBy,
            }
          : "",
        plumberName: data?.applicationData?.plumberInfo?.[0].name,
        plumberMobileNo: data?.applicationData?.plumberInfo?.[0].mobileNumber,
        plumberLicenseNo: data?.applicationData?.plumberInfo?.[0].licenseNo,
        applicationNo: data?.applicationData?.applicationNo,
      },
    ];
    payload.plumberDetails = plumberDetails;
  }

  sessionStorage.setItem("Digit.PT_CREATE_EMP_WS_NEW_FORM", JSON.stringify(payload));
  sessionStorage.setItem("WS_EDIT_APPLICATION_DETAILS", JSON.stringify(data));

  return payload;
};

export const convertDisonnectEditApplicationDetails = async (data, appData, actionData) => {
  const docs = sessionStorage.getItem("DISCONNECTION_EDIT_DOCS");
  const docsData = docs ? JSON.parse(docs) : "";
  const documentsData = [];

  docsData?.map((data) => {
    const doc = appData?.applicationData?.documents?.filter(
      (appDoc) =>
        `${appDoc?.documentType?.split(".")?.[0]}.${appDoc?.documentType?.split(".")?.[1]}` ==
        `${data?.documentType?.split(".")?.[0]}.${data?.documentType?.split(".")?.[1]}`,
    );
    let document =
      doc?.length > 0
        ? {
            auditDetails: null,
            documentType: data?.documentType,
            documentUid: doc?.[0]?.documentUid,
            fileStoreId: data?.fileStoreId,
            id: doc?.[0]?.id,
            status: "ACTIVE",
          }
        : data;
    documentsData.push(document);
  });

  const plumberInfo = [
    {
      licenseNo: data?.plumberDetails?.[0]?.plumberLicenseNo,
      mobileNumber: data?.plumberDetails?.[0]?.plumberMobileNo,
      name: data?.plumberDetails?.[0]?.plumberName,
      id: appData?.applicationData?.plumberInfo?.[0]?.id,
    },
  ];

  let payload = {
    ...appData.applicationData,
    documents: documentsData?.length > 0 ? documentsData : data?.DocumentsRequired?.documents,
    isDisconnectionTemporary: data?.disConnectionDetails?.[0]?.disConnectionType == "TEMPORARY" ? true : false,
    disconnectionReason: data?.disConnectionDetails?.[0]?.disConnectionReason || "",
    dateEffectiveFrom: await getConvertedDate(data?.disConnectionDetails?.[0]?.disConnectionProposeDate),
    processInstance: {
      action: actionData ? actionData : "RESUBMIT_APPLICATION",
    },
    action: actionData ? actionData : "RESUBMIT_APPLICATION",
  };
  if (data?.plumberDetails?.[0]?.detailsProvidedBy?.code) {
    payload.additionalDetails.detailsProvidedBy = data?.plumberDetails?.[0]?.detailsProvidedBy?.code;
    if (data?.plumberDetails?.[0]?.detailsProvidedBy?.code == "ULB") {
      payload.plumberInfo = plumberInfo;
    }
  }

  return payload;
};

export const getConvertedDate = async (dateOfTime) => {
  const splitStr = dateOfTime?.split("-");
  const dateOfTimeReversedArr = splitStr?.reverse();
  const dateOfTimeReversed = dateOfTimeReversedArr?.join("-");
  let dateOfReplace = stringReplaceAll(dateOfTimeReversed, "/", "-");
  let formattedDate = "";
  if (dateOfReplace.split("-")[2] > 1900) {
    formattedDate = `${dateOfReplace.split("-")[2]}-${dateOfReplace.split("-")[1]}-${dateOfReplace.split("-")[0]}`;
  } else {
    formattedDate = `${dateOfReplace.split("-")[0]}-${dateOfReplace.split("-")[2]}-${dateOfReplace.split("-")[1]}`;
  }
  const convertedDate = await convertDateToEpoch(formattedDate);
  return convertedDate;
};

export const convertModifyApplicationDetails = async (data, appData, actionData = "INITIATE") => {
  data?.cpt?.details?.owners?.forEach((owner) => {
    if (owner?.permanentAddress) owner.correspondenceAddress = owner?.permanentAddress;
  });

  let formData = { ...appData.applicationData };
  if (data?.cpt?.details?.propertyId) formData.propertyId = data?.cpt?.details?.propertyId;
  if (data?.connectionDetails?.[0]?.connectionType?.code) formData.connectionType = data?.connectionDetails?.[0]?.connectionType?.code;
  if (data?.connectionDetails?.[0]?.waterSource?.code) formData.waterSource = data?.connectionDetails?.[0]?.waterSource?.code;
  if (data?.connectionDetails?.[0]?.pipeSize?.size) formData.pipeSize = data?.connectionDetails?.[0]?.pipeSize?.size;
  if (data?.connectionDetails?.[0]?.noOfTaps) formData.noOfTaps = data?.connectionDetails?.[0]?.noOfTaps;

  if (data?.connectionDetails?.[0]?.noOfWaterClosets) formData.noOfWaterClosets = data?.connectionDetails?.[0]?.noOfWaterClosets;
  if (data?.connectionDetails?.[0]?.noOfToilets) formData.noOfToilets = data?.connectionDetails?.[0]?.noOfToilets;

  if (data?.activationDetails?.[0]?.meterId) formData.meterId = data?.activationDetails?.[0]?.meterId;
  if (data?.activationDetails?.[0]?.meterInstallationDate)
    formData.meterInstallationDate = await getConvertedDate(data?.activationDetails?.[0]?.meterInstallationDate);
  if (data?.activationDetails?.[0]?.meterInitialReading)
    formData.additionalDetails.initialMeterReading = data?.activationDetails?.[0]?.meterInitialReading;
  if (data?.activationDetails?.[0]?.connectionExecutionDate)
    formData.connectionExecutionDate = await getConvertedDate(data?.activationDetails?.[0]?.connectionExecutionDate);

  if (data?.activationDetails?.[0]?.dateEffectiveFrom)
    formData.dateEffectiveFrom = await getConvertedDate(data?.activationDetails?.[0]?.dateEffectiveFrom);

  if (data?.DocumentsRequired?.documents?.length) formData.documents = data?.DocumentsRequired?.documents;
  else formData.documents = null;

  const existingDocs = appData?.applicationData?.documents || appData?.documents || [];
  if (formData.documents && formData.documents.length > 0 && existingDocs && existingDocs.length > 0) {
    formData.documents = mapExistingDocIdsToPayload(formData.documents, existingDocs);
  }

  if (!data?.ConnectionHolderDetails?.[0]?.sameAsOwnerDetails) {
    formData.connectionHolders = [
      {
        ...appData?.applicationData?.connectionHolders?.[0],
        correspondenceAddress: data?.ConnectionHolderDetails?.[0]?.address || "",
        fatherOrHusbandName: data?.ConnectionHolderDetails?.[0]?.guardian || "",
        gender: data?.ConnectionHolderDetails?.[0]?.gender?.code || "",
        mobileNumber: data?.ConnectionHolderDetails?.[0]?.mobileNumber || "",
        name: data?.ConnectionHolderDetails?.[0]?.name || "",
        middleName: data?.ConnectionHolderDetails?.[0]?.middleName || "",
        lastName: data?.ConnectionHolderDetails?.[0]?.lastName || "",
        emailId: data?.ConnectionHolderDetails?.[0]?.emailId || "",
        watsAppMobileNumber: data?.ConnectionHolderDetails?.[0]?.watsAppMobileNumber || "",
        ownerType: data?.ConnectionHolderDetails?.[0]?.ownerType?.code || "",
        relationship: data?.ConnectionHolderDetails?.[0]?.relationship?.code || "",
        sameAsPropertyAddress: data?.ConnectionHolderDetails?.[0]?.sameAsOwnerDetails,
      },
    ];
  }
  formData.processInstance = { action: actionData };
  formData.action = actionData;
  formData.channel = Digit.UserService.getUser()?.info?.type?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER";

  sessionStorage.setItem("WS_DOCUMENTS_INOF", JSON.stringify(data?.DocumentsRequired?.documents || []));
  sessionStorage.setItem("WS_PROPERTY_INOF", JSON.stringify(data?.cpt?.details));

  return formData;
};

export const downloadPdf = (blob, fileName) => {
  if (window.mSewaApp && window.mSewaApp.isMsewaApp() && window.mSewaApp.downloadBase64File) {
    var reader = new FileReader();
    reader.readAsDataURL(blob);
    reader.onloadend = function () {
      var base64data = reader.result;
      window.mSewaApp.downloadBase64File(base64data, fileName);
    };
  } else {
    const link = document.createElement("a");
    // create a blobURI pointing to our Blob
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    // some browser needs the anchor to be in the doc
    document.body.append(link);
    link.click();
    link.remove();
    // in case the Blob uses a lot of memory
    setTimeout(() => URL.revokeObjectURL(link.href), 7000);
  }
};
export const downloadAndOpenPdf = async (connectionNo, filters) => {
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const response = await Digit.WSService.generateBillPdf({ tenantId, filters });
  const responseStatus = parseInt(response.status, 10);
  if (responseStatus === 201 || responseStatus === 200) {
    downloadPdf(new Blob([response.data], { type: "application/pdf" }), `BILL-${connectionNo}.pdf`);
  }
};

export const ifUserRoleExists = (role) => {
  const userInfo = Digit.UserService.getUser();
  const roleCodes = userInfo?.info?.roles ? userInfo?.info?.roles.map((role) => role.code) : [];
  if (roleCodes.indexOf(role) > -1) {
    return true;
  } else return false;
};

export const checkForNotNull = (value = "") => {
  return value && value != null && value != undefined && value != "" ? true : false;
};

export const checkForNA = (value = "") => {
  return value && value != null && value !== undefined && value !== "" && value !== "Image" ? value : " NA";
};

export const WSCalculationPayload = (data, tenantId) => {
  const useDetails = data?.useDetails || data || {};

  const payload = {
    connectionType: data?.connectionType || "METERED",
    colonyCategory: useDetails?.colonyName?.code || useDetails?.colonyCategory || "",
    categoryType: useDetails?.categoryType?.code || "",
    propertyCategory: useDetails?.propertyCategory?.code || "",
    propertyType: useDetails?.propertyType?.code || "",
    usageCategory: useDetails?.propertyCategory?.code || "",
    waterConnectionUsageType: useDetails?.WaterConnectionUsageType?.code || "",
    landArea: useDetails?.plotArea ? Number(useDetails.plotArea) : 0,
    builtUpArea: useDetails?.builtUpArea ? Number(useDetails.builtUpArea) : 0,
    farArea: useDetails?.farArea ? Number(useDetails.farArea) : 0,
    heightOfTheBuilding: useDetails?.heightOfTheBuilding ? Number(useDetails.heightOfTheBuilding) : 0,
    numberOfFloors: useDetails?.noOfFloors?.code ? Number(useDetails.noOfFloors.code) : 0,
    numberOfStudents: useDetails?.numberOfStudents ? Number(useDetails.numberOfStudents) : 0,
    numberOfBeds: useDetails?.numberOfBeds ? Number(useDetails.numberOfBeds) : 0,
    servantQuarterArea: useDetails?.servantQuarterArea ? Number(useDetails.servantQuarterArea) : 0,
    is12ABCertificate: useDetails?.is12ABCertificate ? true : false,
  };

  if (useDetails?.NumberofRooms) payload.numberOfRooms = Number(useDetails.NumberofRooms);
  if (useDetails?.NumberofDwellingUnits) payload.numberOfDwellingUnits = Number(useDetails.NumberofDwellingUnits);
  if (useDetails?.servantQuarterArea) payload.servantQuarterArea = Number(useDetails.servantQuarterArea);
  const questionsList = useDetails?.questions || useDetails?.questionAnswers || useDetails?.propertyQuestions;
  if (Array.isArray(questionsList) && questionsList.length > 0) {
    payload.questions = questionsList
      .filter((q) => q && q.answer !== undefined && q.answer !== null && String(q.answer).trim() !== "")
      .map((q) => ({
        questionCode: q.questionCode || q.question || "",
        answer: String(q.answer).trim(),
      }));
  }

  return payload;
};

export const getServiceTypeDisplay = (app, t) => {
  if (!app) return t ? t("CS_NA") : "NA";

  if (app?.isBillAmendment) {
    return t
      ? t(`WS_APPLICATION_TYPE_${app?.applicationType}`, app?.serviceType === "SEWERAGE" ? "Sewerage Bill Amendment" : "Water Bill Amendment")
      : app?.serviceType === "SEWERAGE"
        ? "Sewerage Bill Amendment"
        : "Water Bill Amendment";
  }

  let addDetails = app?.additionalDetails;
  if (typeof addDetails === "string") {
    try {
      addDetails = JSON.parse(addDetails);
    } catch (e) {
      addDetails = {};
    }
  }

  let srv = addDetails?.serviceType || addDetails?.connectionDetails?.serviceType || addDetails?.appDetails?.serviceType || app?.serviceType;

  if (typeof srv === "string" && srv.trim().startsWith("{")) {
    try {
      srv = JSON.parse(srv);
    } catch (e) {}
  }

  if (srv) {
    if (typeof srv === "object") {
      const code = srv?.code || "";
      const i18nKey = srv?.i18nKey || (code ? `WS_APPLICATION_TYPE_${code}` : "");
      let fallbackName = srv?.name ? srv.name.trim() : "";

      if (!fallbackName && code) {
        if (code === "WATER_SEWERAGE_CONNECTION" || code === "WATER_AND_SEWERAGE") {
          fallbackName = "Water and Sewerage Connection";
        } else if (code === "NEW_WATER_CONNECTION" || code === "WATER_CONNECTION") {
          fallbackName = "Water Connection";
        } else if (code === "NEW_SEWERAGE_CONNECTION" || code === "SEWERAGE_CONNECTION") {
          fallbackName = "Sewerage Connection";
        } else {
          fallbackName = code.replace(/_/g, " ");
        }
      }

      if (t && i18nKey) {
        const translated = t(i18nKey, fallbackName || undefined);
        if (translated && translated !== i18nKey) {
          return translated;
        }
      }

      if (fallbackName) {
        return fallbackName;
      }
      if (code) {
        return code.replace(/_/g, " ");
      }
    } else if (typeof srv === "string") {
      const srvUpper = srv.toUpperCase();
      let fallbackName = "";
      if (srvUpper === "WATER_SEWERAGE_CONNECTION" || srvUpper === "WATER_AND_SEWERAGE" || srvUpper === "BOTH") {
        fallbackName = "Water and Sewerage Connection";
      } else if (srvUpper === "NEW_WATER_CONNECTION" || srvUpper === "WATER" || srvUpper === "WATER_CONNECTION") {
        fallbackName = "Water Connection";
      } else if (srvUpper === "NEW_SEWERAGE_CONNECTION" || srvUpper === "SEWERAGE" || srvUpper === "SEWERAGE_CONNECTION") {
        fallbackName = "Sewerage Connection";
      } else {
        fallbackName = srv.replace(/_/g, " ");
      }

      const i18nKey = `WS_APPLICATION_TYPE_${srvUpper}`;
      if (t) {
        const translated = t(i18nKey, fallbackName);
        if (translated && translated !== i18nKey) {
          return translated;
        }
      }
      return fallbackName || (t ? t(i18nKey) : srv);
    }
  }

  // Fallback to applicationType
  if (app?.applicationType) {
    const key = `WS_APPLICATION_TYPE_${app.applicationType}`;
    let fallback = "";
    if (app.applicationType === "NEW_WATER_CONNECTION") fallback = "Water Connection";
    else if (app.applicationType === "NEW_SEWERAGE_CONNECTION") fallback = "Sewerage Connection";
    else fallback = app.applicationType.replace(/_/g, " ");
    return t ? t(key, fallback) : fallback;
  }

  return t ? t("CS_NA") : "NA";
};

/* The reason the code service gives for a refusal, in its different shapes */
export const getOtpErrorText = (error, fallback) => {
  const body = error?.response?.data || error?.data;
  return body?.error?.fields?.[0]?.message || body?.error?.message || body?.Errors?.[0]?.message || fallback;
};

/**
 * Sends a code to the mobile number of a consumer.
 * The consumer mostly has a citizen account already, and "register" is refused for an account of the
 * same type. Asking as EMPLOYEE, as the new connection page does, sends the code in both cases.
 */
export const sendConsumerOtp = async (mobileNumber) => {
  const stateId = Digit.ULBService.getStateId();
  const response = await Digit.UserService.sendOtp({ otp: { mobileNumber, tenantId: stateId, type: "register", userType: "EMPLOYEE" } }, stateId);
  if (response?.error) throw response;
  return response;
};
