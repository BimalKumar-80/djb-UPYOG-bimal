import {
  Card,
  CardHeader,
  CardSubHeader,
  Row,
  StatusTable,
  SubmitBar,
  LinkButton,
  EditIcon,
  GenericFileIcon,
  Modal,
  ActionBar,
} from "@djb25/digit-ui-react-components";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { checkForNA } from "../../../utils";
import WSDeclaration from "../../../pageComponents/WSDeclaration";

const ActionButton = ({ onClick }) => {
  return (
    <LinkButton
      label={<EditIcon style={{ marginTop: "-10px", float: "right", position: "relative", bottom: "10px" }} />}
      className="check-page-link-button"
      onClick={onClick}
    />
  );
};

const maskDocNumber = (val) => {
  if (!val || val === "NA") return val || "";
  const str = String(val).trim();
  if (!str || str === "NA") return str;
  if (str.length <= 4) return str;
  return "*".repeat(str.length - 4) + str.slice(-4);
};

const openFilePDF = (fileId) => {
  Digit.UploadServices.Filefetch([fileId], Digit.ULBService.getStateId())
    .then((res) => {
      const concatenatedUrls = res?.data?.fileStoreIds?.[0]?.url;
      if (concatenatedUrls) {
        const urlArray = concatenatedUrls.split(",");
        const fileUrl = urlArray[0];
        if (fileUrl) {
          window.open(fileUrl, "_blank");
        }
      }
    })
    .catch((error) => console.error("Error fetching file:", error));
};

const CheckPage = ({ data, onSubmit, onEdit }) => {
  const { t } = useTranslation();
  const [showDocModal, setShowDocModal] = useState(false);
  const [docFileUrl, setDocFileUrl] = useState("");
  const [docFileType, setDocFileType] = useState("");
  const [declarationData, setDeclarationData] = useState(data?.declarationData || {});
  const [formState, setFormState] = useState(JSON.parse(sessionStorage.getItem("FORMSTATE_ERRORS")) || {});
  const isCitizen = Digit.UserService.getType()?.toUpperCase() === "CITIZEN";

  const handleViewDocument = async (fileStoreId) => {
    if (fileStoreId) {
      if (typeof fileStoreId === "object" && fileStoreId.type) {
        const fileURL = URL.createObjectURL(fileStoreId);
        setDocFileUrl(fileURL);
        if (fileStoreId.type.includes("pdf")) {
          setDocFileType("pdf");
        } else {
          setDocFileType("image");
        }
        setShowDocModal(true);
      } else {
        try {
          const res = await Digit.UploadServices.FileFetchbyid(fileStoreId, Digit.ULBService.getStateId());
          if (res?.data) {
            const blob =
              res.data instanceof Blob
                ? res.data
                : new Blob([res.data], { type: res.headers["content-type"] || res.headers["Content-Type"] || "image/jpeg" });
            const fileURL = URL.createObjectURL(blob);
            setDocFileUrl(fileURL);
            const contentType = res.headers["content-type"] || res.headers["Content-Type"] || "";
            if (contentType.toLowerCase().includes("pdf")) {
              setDocFileType("pdf");
            } else {
              setDocFileType("image");
            }
            setShowDocModal(true);
          }
        } catch (err) {
          console.error("Failed to fetch file URL via FileFetchbyid", err);
        }
      }
    }
  };

  const cpt = data?.cpt?.details || {};
  let propertyAddress = data?.propertyAddress || {};
  if (Object.keys(propertyAddress).length === 0) {
    propertyAddress = cpt?.address || {};
  }
  const additionalDetails = cpt?.additionalDetails || {};

  const baseAssembly =
    propertyAddress?.assembly?.name ||
    propertyAddress?.assembly?.code ||
    propertyAddress?.assembly ||
    cpt?.address?.assembly ||
    cpt?.details?.address?.assembly ||
    additionalDetails?.assembly ||
    "";
  const baseWard =
    propertyAddress?.block?.name ||
    propertyAddress?.block?.code ||
    propertyAddress?.block ||
    propertyAddress?.ward?.name ||
    propertyAddress?.ward?.code ||
    propertyAddress?.ward ||
    cpt?.address?.ward ||
    cpt?.address?.block ||
    cpt?.details?.address?.ward ||
    cpt?.details?.address?.block ||
    additionalDetails?.ward ||
    "";
  const baseZone =
    propertyAddress?.zone?.name ||
    propertyAddress?.zone?.code ||
    propertyAddress?.zone ||
    cpt?.address?.zone ||
    cpt?.details?.address?.zone ||
    additionalDetails?.zone ||
    "";

  const getValidActualValue = (actualVal, baseVal) => {
    if (!actualVal) return null;
    const str = String(typeof actualVal === "object" ? actualVal?.name || actualVal?.code || "" : actualVal).trim();
    const baseStr = String(typeof baseVal === "object" ? baseVal?.name || baseVal?.code || "" : baseVal).trim();
    if (!str || str === "NA" || str === "null" || str === "undefined") return null;
    if (baseStr && str.toUpperCase() === baseStr.toUpperCase()) return null;
    return str;
  };

  const validActualAssembly = getValidActualValue(propertyAddress?.actualAssembly, baseAssembly);
  const validActualWard = getValidActualValue(propertyAddress?.actualWard, baseWard);
  const validActualZone = getValidActualValue(propertyAddress?.actualZone, baseZone);
  const useDetails = data?.useDetails?.useDetails || data?.useDetails || {};

  const rawNumberOfFloors =
    propertyAddress?.numberOfFloors ||
    propertyAddress?.noOfFloors ||
    additionalDetails?.numberOfFloors ||
    additionalDetails?.noOfFloors ||
    cpt?.additionalDetails?.numberOfFloors ||
    cpt?.additionalDetails?.noOfFloors ||
    useDetails?.numberOfFloors ||
    useDetails?.noOfFloors ||
    cpt?.numberOfFloors ||
    cpt?.noOfFloors ||
    data?.cpt?.details?.additionalDetails?.numberOfFloors ||
    data?.cpt?.details?.additionalDetails?.noOfFloors ||
    data?.cpt?.details?.noOfFloors;

  const rawTotalNoOfFloors =
    propertyAddress?.totalNoOfFloors ||
    propertyAddress?.totalFloors ||
    additionalDetails?.totalNoOfFloors ||
    additionalDetails?.totalFloors ||
    cpt?.additionalDetails?.totalNoOfFloors ||
    cpt?.additionalDetails?.totalFloors ||
    useDetails?.totalNoOfFloors ||
    useDetails?.totalFloors ||
    cpt?.totalNoOfFloors ||
    cpt?.totalFloors ||
    data?.cpt?.details?.additionalDetails?.totalNoOfFloors ||
    data?.cpt?.details?.additionalDetails?.totalFloors ||
    cpt?.noOfFloors ||
    additionalDetails?.noOfFloors;

  const getFloorDisplay = (floor) => {
    if (floor === undefined || floor === null || floor === "") return t("CS_NA");
    if (typeof floor === "object") {
      const val = floor?.name || floor?.i18nKey || floor?.code;
      return val ? t(val) : t("CS_NA");
    }
    const str = String(floor);
    const directTranslation = t(str);
    if (directTranslation && directTranslation !== str) return directTranslation;
    const ptTranslation = t(`COMMON_MASTERS_FLOOR_${str}`);
    if (ptTranslation && ptTranslation !== `COMMON_MASTERS_FLOOR_${str}`) return ptTranslation;
    const propTaxTranslation = t(`PROPERTYTAX_FLOOR_${str}`);
    if (propTaxTranslation && propTaxTranslation !== `PROPERTYTAX_FLOOR_${str}`) return propTaxTranslation;
    if (str.includes("_")) {
      return str
        .toLowerCase()
        .split("_")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    }
    return str;
  };

  const getTotalFloorsDisplay = (total) => {
    if (total === undefined || total === null || total === "") return t("CS_NA");
    if (typeof total === "object") {
      const val = total?.name || total?.code || total?.value;
      return val ? String(val) : t("CS_NA");
    }
    return String(total);
  };

  let connectionDetails = data?.ConnectionDetails?.[0] || data?.ConnectionDetails || data?.connectionDetails?.[0] || data?.connectionDetails || {};
  if (Array.isArray(connectionDetails)) {
    connectionDetails = connectionDetails[0] || {};
  }
  let holderDetails =
    data?.ConnectionHolderDetails?.[0] || data?.ConnectionHolderDetails || data?.connectionHolderDetails?.[0] || data?.connectionHolderDetails || {};
  if (Array.isArray(holderDetails)) {
    holderDetails = holderDetails[0] || {};
  }
  const bankDetails = data?.bankDetails?.bankDetails || data?.bankDetails || data?.additionalDetails?.bankDetails || data?.additionalDetails || {};
  const documents = data?.DocumentsRequired?.documents || data?.documents?.documents || [];
  const declaration = data?.declarationData || data?.declaration || {};
  const djbEmployee = data?.djbEmployee?.djbEmployee || data?.djbEmployee || {};
  const disability = data?.disability?.disability || data?.disability || data?.additionalDetails || {};
  const rainWaterHarvesting = data?.rainWaterHarvesting?.rainWaterHarvesting || data?.rainWaterHarvesting || data?.additionalDetails || {};
  const sewerTreatmentPlant = data?.sewerTreatmentPlant?.sewerTreatmentPlant || data?.sewerTreatmentPlant || data?.additionalDetails || {};

  return (
    <React.Fragment>
      <Card className="overflow-y-scroll" style={{ height: "fit-content", minHeight: "100%", flex: 1, overflowY: "visible" }}>
        <CardHeader>{t("WS_COMMON_SUMMARY")}</CardHeader>
          <CardSubHeader>{t("WS_COMMON_CONNECTION_DETAIL")}</CardSubHeader>
          <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
            <Row
              label={t("WS_SERVICE_TYPE")}
              text={`${t(
                checkForNA(connectionDetails?.serviceType?.i18nKey || connectionDetails?.serviceType?.code || connectionDetails?.serviceType)
              )}`}
              actionButton={<ActionButton onClick={onEdit} />}
            />
            {/* <Row
              label={t("WS_CONNECTION_TYPE")}
              text={`${t(
                checkForNA(connectionDetails?.connectionType?.i18nKey || connectionDetails?.connectionType?.code || connectionDetails?.connectionType)
              )}`}
            /> */}
            {/* <Row
              label={t("WS_WATER_DEMAND_TYPE")}
              text={`${t(
                checkForNA(
                  connectionDetails?.waterDemandType?.i18nKey || connectionDetails?.waterDemandType?.code || connectionDetails?.waterDemandType
                )
              )}`}
            /> */}
            <Row
              label={t("WS_APPLICANT_TYPE")}
              text={`${t(
                checkForNA(connectionDetails?.applicantType?.i18nKey || connectionDetails?.applicantType?.code || connectionDetails?.applicantType)
              )}`}
            />
            <Row
              label={t("WS_Billing_Address_Type")}
              text={`${t(
                checkForNA(
                  connectionDetails?.addressType?.i18nKey ||
                    connectionDetails?.addressType?.name ||
                    (typeof connectionDetails?.addressType?.code === "string"
                      ? connectionDetails.addressType.code === "PERMANENT"
                        ? "Permanent"
                        : connectionDetails.addressType.code === "CORRESPONDENCE"
                        ? "Correspondence"
                        : connectionDetails.addressType.code
                      : null) ||
                    (typeof connectionDetails?.addressType === "string"
                      ? connectionDetails.addressType === "PERMANENT"
                        ? "Permanent"
                        : connectionDetails.addressType === "CORRESPONDENCE"
                        ? "Correspondence"
                        : connectionDetails.addressType
                      : null) ||
                    data?.additionalDetails?.addressType
                )
              )}`}
            />
            {(() => {
              const addrTypeStr =
                (typeof connectionDetails?.addressType === "string"
                  ? connectionDetails.addressType
                  : connectionDetails?.addressType?.code || connectionDetails?.addressType?.name) ||
                data?.additionalDetails?.addressType ||
                "";
              const compAddrStr = connectionDetails?.completeAddress || data?.additionalDetails?.completeAddress || "";
              if (
                compAddrStr &&
                compAddrStr !== addrTypeStr &&
                ["PERMANENT", "CORRESPONDENCE", "Permanent", "Correspondence"].includes(addrTypeStr)
              ) {
                return <Row label={t("Complete Address")} text={`${checkForNA(compAddrStr)}`} />;
              }
              return null;
            })()}
            {/* <Row
              label={t("WS_SERVICE_TYPE")}
              text={`${t(
                checkForNA(connectionDetails?.domesticType?.i18nKey || connectionDetails?.domesticType?.code || connectionDetails?.domesticType)
              )}`}
            /> */}
            {/* {connectionDetails?.domesticType?.code === "ORGANIZATION" && (
              <React.Fragment>
                <Row
                  label={t("WS_DEPARTMENT_TYPE")}
                  text={`${t(
                    checkForNA(
                      connectionDetails?.departmentType?.i18nKey || connectionDetails?.departmentType?.code || connectionDetails?.departmentType
                    )
                  )}`}
                />
                <Row label={t("WS_ORGANIZATION_DEPARTMENT_NAME")} text={`${t(checkForNA(connectionDetails?.institutionName))}`} />
                <Row label={t("WS_NATURE_OF_WORK")} text={`${t(checkForNA(connectionDetails?.natureOfWork))}`} />
                {connectionDetails?.orgDeptDocument && (
                  <Row
                    label={t("WS_ORG_DEPT_DOCUMENT")}
                    text={
                      <span
                        style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#f47738" }}
                        onClick={() => openFilePDF(connectionDetails?.orgDeptDocument)}
                      >
                        <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                      </span>
                    }
                  />
                )}
              </React.Fragment>
            )} */}
          </StatusTable>

          {(() => {
            const appType = connectionDetails?.applicantType;
            const val = typeof appType === "object" ? appType?.code || appType?.name || appType?.i18nKey || "" : String(appType || "");
            const isAuthRep = String(val).toLowerCase().includes("authorized") || String(val).toLowerCase().includes("representative");
            const holderHeader = isAuthRep
              ? t("WS_APPLICANT_DETAILS_AUTHORIZED_REPRESENTATIVE")
              : t("WS_CONNECTION_HOLDER_DETAILS");

            return (
              <React.Fragment>
                <CardSubHeader>{holderHeader}</CardSubHeader>
                <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                  <Row label={t("WS_OWN_DETAIL_NAME")} text={`${t(checkForNA(holderDetails?.name))}`} actionButton={<ActionButton onClick={onEdit} />} />
                  <Row label={t("WS_OWN_DETAIL_MIDDLE_NAME")} text={`${t(checkForNA(holderDetails?.middleName))}`} />
                  <Row label={t("WS_OWN_DETAIL_LAST_NAME")} text={`${t(checkForNA(holderDetails?.lastName))}`} />
                  <Row
                    label={t("WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL")}
                    text={`${t(checkForNA(holderDetails?.gender?.i18nKey || holderDetails?.gender?.code || holderDetails?.gender))}`}
                  />
                  {/* <Row label={t("WS_OWN_DETAIL_GUARDIAN_LABEL")} text={`${t(checkForNA(holderDetails?.guardian))}`} /> */}
                  {/* <Row
                    label={t("WS_CONN_HOLDER_OWN_DETAIL_RELATION_LABEL")}
                    text={`${t(checkForNA(holderDetails?.relationship?.i18nKey || holderDetails?.relationship?.code || holderDetails?.relationship))}`}
                  /> */}
                  <Row label={t("CORE_COMMON_MOBILE_NUMBER")} text={`${t(checkForNA(holderDetails?.mobileNumber))}`} />
                  <Row label={t("CORE_COMMON_WHATSAPP_MOBILE_NUMBER")} text={`${t(checkForNA(holderDetails?.watsAppMobileNumber))}`} />
                  <Row label={t("WS_EMAIL_ID")} text={`${t(checkForNA(holderDetails?.emailId))}`} />
                </StatusTable>

                {!isAuthRep && (
                  <React.Fragment>
                    <CardSubHeader>{t("WS_DIVYANGJAN_INFORMATION") && t("WS_DIVYANGJAN_INFORMATION") !== "WS_DIVYANGJAN_INFORMATION" ? t("WS_DIVYANGJAN_INFORMATION") : "Divyangjan Information"}</CardSubHeader>
                    <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                      <Row
                        label={t("WS_DIVYANGJAN_INFORMATION") && t("WS_DIVYANGJAN_INFORMATION") !== "WS_DIVYANGJAN_INFORMATION" ? t("WS_DIVYANGJAN_INFORMATION") : "Divyangjan Information"}
                        text={disability?.isDivyangjan ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                        actionButton={<ActionButton onClick={onEdit} />}
                      />
                    </StatusTable>

                    {(() => {
                      const djbDoc =
                        djbEmployee?.document ||
                        (documents || []).find((d) => {
                          const dt = (d?.documentType || "").toUpperCase();
                          return dt.includes("DJB_EMPLOYEE") || dt.includes("EMPLOYEE_ID");
                        });

                      return (
                        <React.Fragment>
                          <CardSubHeader>{t("WS_DJB_EMPLOYEE_INFORMATION") && t("WS_DJB_EMPLOYEE_INFORMATION") !== "WS_DJB_EMPLOYEE_INFORMATION" ? t("WS_DJB_EMPLOYEE_INFORMATION") : "DJB Employee Information"}</CardSubHeader>
                          <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                            <Row
                              label={t("WS_DJB_EMPLOYEE_INFORMATION") && t("WS_DJB_EMPLOYEE_INFORMATION") !== "WS_DJB_EMPLOYEE_INFORMATION" ? t("WS_DJB_EMPLOYEE_INFORMATION") : "DJB Employee Information"}
                              text={`${djbEmployee?.isDjbEmployee ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}`}
                              actionButton={<ActionButton onClick={onEdit} />}
                            />
                            {(djbEmployee?.isDjbEmployee || djbEmployee?.employeeId || djbEmployee?.designation || djbDoc) && (
                              <React.Fragment>
                                <Row label={t("WS_EMPLOYEE_ID")} text={`${t(checkForNA(djbEmployee?.employeeId || djbDoc?.documentNumber || djbDoc?.documentUid))}`} />
                                <Row label={t("WS_EMPLOYEE_DESIGNATION")} text={`${t(checkForNA(djbEmployee?.designation))}`} />
                                {(djbDoc?.fileStoreId || djbDoc?.documentUid || (typeof djbDoc === "string" && djbDoc.trim()) || djbEmployee?.document) && (
                                  <Row
                                    label={t("WS_UPLOAD_EMPLOYEE_ID_DOC") || "Upload Employee ID Document*"}
                                    text={
                                      <span
                                        style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#f47738" }}
                                        onClick={() => openFilePDF(djbDoc?.fileStoreId || djbDoc?.documentUid || (typeof djbDoc === "string" ? djbDoc : djbEmployee?.document))}
                                      >
                                        <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                                      </span>
                                    }
                                  />
                                )}
                              </React.Fragment>
                            )}
                          </StatusTable>
                        </React.Fragment>
                      );
                    })()}
                  </React.Fragment>
                )}
              </React.Fragment>
            );
          })()}

          {(() => {
            const rwhDoc = (documents || []).find((d) => {
              const dt = (d?.documentType || "").toUpperCase();
              return dt.includes("RAIN") || dt.includes("HARVEST");
            });
            const hasRwh = rainWaterHarvesting?.hasCertificate || rainWaterHarvesting?.isRainwaterHarvesting;

            return (
              <React.Fragment>
                <CardSubHeader>{t("WS_RAIN_WATER_HARVESTING_INFORMATION") && t("WS_RAIN_WATER_HARVESTING_INFORMATION") !== "WS_RAIN_WATER_HARVESTING_INFORMATION" ? t("WS_RAIN_WATER_HARVESTING_INFORMATION") : "Rain Water Harvesting Information"}</CardSubHeader>
                <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                  <Row
                    label={t("Rain Water Harvesting Certificate")}
                    text={hasRwh ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                    actionButton={<ActionButton onClick={onEdit} />}
                  />
                  {hasRwh && (
                    <React.Fragment>
                      <Row
                        label={t("Having Rain water harvesting Adequacy certificate?")}
                        text={
                          rainWaterHarvesting?.hasAdequacyCertificate ||
                          rainWaterHarvesting?.hasRainWaterHarvestingAdequacyCertificate ||
                          rainWaterHarvesting?.applyForAdequacyCertificate
                            ? t("CORE_COMMON_YES")
                            : t("CORE_COMMON_NO")
                        }
                      />
                      {(() => {
                        const validity =
                          rainWaterHarvesting?.validityDate ||
                          rainWaterHarvesting?.validityUpTo ||
                          rainWaterHarvesting?.rwhValidityUpTo ||
                          rainWaterHarvesting?.date ||
                          rwhDoc?.validityDate ||
                          rwhDoc?.validityUpTo ||
                          rwhDoc?.additionalDetails?.validityDate;
                        return validity ? (
                          <Row label={t("Validity up to date")} text={checkForNA(validity)} />
                        ) : null;
                      })()}
                      {rwhDoc && (
                        <React.Fragment>
                          <Row
                            label={t("Rain Water Harvesting Certificate*")}
                            text={
                              rwhDoc?.name ||
                              (rwhDoc?.documentType
                                ? rwhDoc.documentType.split(".").pop().replace(/_/g, " ").toUpperCase()
                                : "RAIN WATER HARVESTING CERTIFICATE")
                            }
                          />
                          <Row
                            label={t("Document Number")}
                            text={maskDocNumber(
                              rwhDoc?.documentUid ||
                              rwhDoc?.documentNumber ||
                              rainWaterHarvesting?.rainWaterHarvestingDocumentNumber ||
                              rainWaterHarvesting?.documentNumber ||
                              "NA"
                            )}
                          />
                          {(rwhDoc?.fileStoreId || rwhDoc?.documentUid) && (
                            <Row
                              label={t("Upload Document*")}
                              text={
                                <span
                                  style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#f47738" }}
                                  onClick={() => openFilePDF(rwhDoc.fileStoreId || rwhDoc.documentUid)}
                                >
                                  <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                                </span>
                              }
                            />
                          )}
                        </React.Fragment>
                      )}
                    </React.Fragment>
                  )}
                </StatusTable>
              </React.Fragment>
            );
          })()}

          {(() => {
            const stpDoc = (documents || []).find((d) => {
              const dt = (d?.documentType || "").toUpperCase();
              return dt.includes("SEWER") || dt.includes("STP");
            });
            const hasStp = sewerTreatmentPlant?.hasCertificate || sewerTreatmentPlant?.hasStp || sewerTreatmentPlant?.isSewerTreatmentPlant;

            return (
              <React.Fragment>
                <CardSubHeader>{t("WS_SEWER_TREATMENT_PLANT_INFORMATION") && t("WS_SEWER_TREATMENT_PLANT_INFORMATION") !== "WS_SEWER_TREATMENT_PLANT_INFORMATION" ? t("WS_SEWER_TREATMENT_PLANT_INFORMATION") : "Sewer Treatment Plant (STP) Information"}</CardSubHeader>
                <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                  <Row
                    label={t("Sewer Treatment Plant (STP)")}
                    text={hasStp ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO")}
                    actionButton={<ActionButton onClick={onEdit} />}
                  />
                  {hasStp && (
                    <React.Fragment>
                      <Row
                        label={t("Having STP certificate issued by DPCC?")}
                        text={
                          sewerTreatmentPlant?.hasAdequacyCertificate ||
                          sewerTreatmentPlant?.hasStpAdequacyCertificate ||
                          sewerTreatmentPlant?.hasSewerTreatmentPlantAdequacyCertificate ||
                          sewerTreatmentPlant?.applyForAdequacyCertificate ||
                          sewerTreatmentPlant?.applyForStpAdequacyCertificate
                            ? t("CORE_COMMON_YES")
                            : t("CORE_COMMON_NO")
                        }
                      />
                      {(() => {
                        const validity =
                          sewerTreatmentPlant?.validityDate ||
                          sewerTreatmentPlant?.stpValidityDate ||
                          sewerTreatmentPlant?.sewerTreatmentPlantValidityDate ||
                          sewerTreatmentPlant?.stpValidityUpTo ||
                          sewerTreatmentPlant?.date ||
                          stpDoc?.validityDate ||
                          stpDoc?.validityUpTo ||
                          stpDoc?.additionalDetails?.validityDate;
                        return validity ? (
                          <Row label={t("Validity up to date")} text={checkForNA(validity)} />
                        ) : null;
                      })()}
                      {stpDoc && (
                        <React.Fragment>
                          <Row
                            label={t("Sewer Treatment Plant (STP) Certificate*")}
                            text={
                              stpDoc?.name ||
                              (stpDoc?.documentType
                                ? stpDoc.documentType.split(".").pop().replace(/_/g, " ").toUpperCase()
                                : "SEWER TREATMENT PLANT (STP) CERTIFICATE")
                            }
                          />
                          <Row
                            label={t("Document Number")}
                            text={maskDocNumber(
                              stpDoc?.documentUid ||
                              stpDoc?.documentNumber ||
                              sewerTreatmentPlant?.sewerTreatmentPlantDocumentNumber ||
                              sewerTreatmentPlant?.documentNumber ||
                              "NA"
                            )}
                          />
                          {(stpDoc?.fileStoreId || stpDoc?.documentUid) && (
                            <Row
                              label={t("Upload Document*")}
                              text={
                                <span
                                  style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#f47738" }}
                                  onClick={() => openFilePDF(stpDoc.fileStoreId || stpDoc.documentUid)}
                                >
                                  <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                                </span>
                              }
                            />
                          )}
                        </React.Fragment>
                      )}
                    </React.Fragment>
                  )}
                </StatusTable>
              </React.Fragment>
            );
          })()}

          <CardSubHeader>{t("PT_LOCATION_DETAILS")}</CardSubHeader>
          <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
            {/* <Row
              label={t("WS_ZRO_LOCATION")}
              text={`${t(
                checkForNA(
                  propertyAddress?.zro?.name ||
                    propertyAddress?.zro ||
                    propertyAddress?.zroLocation ||
                    additionalDetails?.zroLocation ||
                    propertyAddress?.additionalDetails?.zroLocation
                )
              )}`}
              actionButton={<ActionButton onClick={onEdit} />}
            /> */}
            <Row
              label={t("COMMON_ADDRESS_TYPE")}
              text={`${t(checkForNA(propertyAddress?.addressType?.i18nKey || propertyAddress?.addressType?.code || propertyAddress?.addressType))}`}
              actionButton={<ActionButton onClick={onEdit} />}
            />
            <Row
              label={t("CORE_COMMON_PROFILE_CITY")}
              text={`${t(checkForNA(propertyAddress?.city?.name || propertyAddress?.city?.code || propertyAddress?.city))}`}
            />
            <Row label={t("PINCODE")} text={`${t(checkForNA(propertyAddress?.pincode || propertyAddress?.pinCode))}`} />
            <Row
              label={t("LOCALITY")}
              text={`${t(checkForNA(propertyAddress?.locality?.name || propertyAddress?.locality?.code || propertyAddress?.locality))}`}
            />
            <Row
              label={t("SubLocality")}
              text={`${t(checkForNA(propertyAddress?.subLocality?.name || propertyAddress?.subLocality?.code || propertyAddress?.subLocality))}`}
            />
            <Row label={t("STREET_NAME")} text={`${t(checkForNA(propertyAddress?.streetName || propertyAddress?.street))}`} />

            <Row label={t("HOUSE_NO")} text={`${t(checkForNA(propertyAddress?.houseNo || propertyAddress?.doorNo))}`} />
            <Row label={t("WS_NUMBER_OF_FLOORS")} text={`${getFloorDisplay(rawNumberOfFloors)}`} />
            <Row label={t("WS_TOTAL_NUMBER_OF_FLOORS_IN_THE_BUILDING")} text={`${getTotalFloorsDisplay(rawTotalNoOfFloors)}`} />
            <Row label={t("ADDRESS_LINE2")} text={`${t(checkForNA(propertyAddress?.addressLine2))}`} />
            <Row label={t("LANDMARK")} text={`${t(checkForNA(propertyAddress?.landmark))}`} />

            <Row label={t("LATITUDE_GEOTAG")} text={`${t(checkForNA(propertyAddress?.latitude))}`} />
            <Row label={t("LONGITUDE_GEOTAG")} text={`${t(checkForNA(propertyAddress?.longitude))}`} />
            <Row
              label={t("COMMON_ASSEMBLY")}
              text={`${t(
                checkForNA(
                  propertyAddress?.assembly?.name ||
                    propertyAddress?.assembly?.code ||
                    propertyAddress?.assembly ||
                    cpt?.address?.assembly ||
                    additionalDetails?.assembly
                )
              )}`}
            />

            <Row
              label={t("COMMON_WARD")}
              text={`${t(
                checkForNA(
                  propertyAddress?.block?.name ||
                    propertyAddress?.block?.code ||
                    propertyAddress?.block ||
                    propertyAddress?.ward?.name ||
                    propertyAddress?.ward?.code ||
                    propertyAddress?.ward ||
                    cpt?.address?.ward ||
                    cpt?.address?.block ||
                    additionalDetails?.ward
                )
              )}`}
            />
            <Row
              label={t("COMMON_ZONE")}
              text={`${t(
                checkForNA(
                  propertyAddress?.zone?.name || propertyAddress?.zone?.code || propertyAddress?.zone || cpt?.address?.zone || additionalDetails?.zone
                )
              )}`}
            />

            {validActualAssembly ? (
              <Row
                label={
                  t("COMMON_CURRENT_ASSEMBLY") &&
                  t("COMMON_CURRENT_ASSEMBLY") !== "Assembly" &&
                  t("COMMON_CURRENT_ASSEMBLY") !== "COMMON_CURRENT_ASSEMBLY"
                    ? t("COMMON_CURRENT_ASSEMBLY")
                    : "Actual Assembly"
                }
                text={`${t(validActualAssembly)}`}
              />
            ) : null}

            {validActualWard ? (
              <Row
                label={
                  t("COMMON_CURRENT_WARD") && t("COMMON_CURRENT_WARD") !== "Ward" && t("COMMON_CURRENT_WARD") !== "COMMON_CURRENT_WARD"
                    ? t("COMMON_CURRENT_WARD")
                    : "Actual Ward"
                }
                text={`${t(validActualWard)}`}
              />
            ) : null}

            {validActualZone ? (
              <Row
                label={
                  t("COMMON_CURRENT_ZONE") && t("COMMON_CURRENT_ZONE") !== "Zone" && t("COMMON_CURRENT_ZONE") !== "COMMON_CURRENT_ZONE"
                    ? t("COMMON_CURRENT_ZONE")
                    : "Actual Zone"
                }
                text={`${t(validActualZone)}`}
              />
            ) : null}
          </StatusTable>

          <CardSubHeader>{t("WS_PROPERTY_AND_WATER_CONNECTION_USE_DETAILS")}</CardSubHeader>
          <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
            <Row
              label={t("WS_CATEGORY_TYPE")}
              text={`${t(checkForNA(useDetails?.categoryType?.i18nKey || useDetails?.categoryType?.code || useDetails?.categoryType))}`}
              actionButton={<ActionButton onClick={onEdit} />}
            />
            <Row
              label={t("WS_PROPERTY_CATEGORY")}
              text={`${t(checkForNA(useDetails?.propertyCategory?.i18nKey || useDetails?.propertyCategory?.code || useDetails?.propertyCategory))}`}
            />
            <Row
              label={t("WS_PROPERTY_TYPE")}
              text={`${t(checkForNA(useDetails?.propertyType?.i18nKey || useDetails?.propertyType?.code || useDetails?.propertyType))}`}
            />
            <Row
              label={t("WS_WATER_CONNECTION_USAGE_TYPE")}
              text={`${t(
                checkForNA(
                  useDetails?.WaterConnectionUsageType?.i18nKey ||
                    useDetails?.WaterConnectionUsageType?.code ||
                    useDetails?.WaterConnectionUsageType ||
                    useDetails?.waterConnectionUsageType?.i18nKey ||
                    useDetails?.waterConnectionUsageType?.code ||
                    useDetails?.waterConnectionUsageType
                )
              )}`}
            />

            <Row label={t("WS_PLOT_AREA")} text={`${t(checkForNA(useDetails?.plotArea))}`} />
            <Row label={t("WS_BUILT_UP_AREA")} text={`${t(checkForNA(useDetails?.builtUpArea))}`} />
            {useDetails?.heightOfTheBuilding && (
              <Row label={t("WS_HEIGHT_OF_THE_BUILDING(meters)")} text={`${t(checkForNA(useDetails?.heightOfTheBuilding))}`} />
            )}
            <Row
              label={t("WS_SELECT_YEAR_OF_CONSTRUCTION")}
              text={`${t(
                checkForNA(
                  useDetails?.SelectYearofConstruction?.i18nKey ||
                    useDetails?.SelectYearofConstruction?.value ||
                    useDetails?.SelectYearofConstruction?.code ||
                    useDetails?.SelectYearofConstruction ||
                    useDetails?.constructionYear?.i18nKey ||
                    useDetails?.constructionYear?.code ||
                    useDetails?.constructionYear
                )
              )}`}
            />
            {String(
              useDetails?.propertyCategory?.code ||
                useDetails?.propertyCategory?.name ||
                useDetails?.propertyCategory ||
                cpt?.additionalDetails?.propertyCategory?.code ||
                cpt?.additionalDetails?.propertyCategory ||
                cpt?.propertyType?.propertyCategory ||
                cpt?.usageCategory ||
                ""
            )
              .toUpperCase()
              .includes("RESIDENTIAL") ? (
              <Row
                label={t("WS_NUMBER_OF_DWELLING_UNITS")}
                text={`${t(checkForNA(useDetails?.NumberofDwellingUnits || useDetails?.noOfDwellingUnits))}`}
              />
            ) : null}
            {(Array.isArray(useDetails?.questions || cpt?.additionalDetails?.questions)
              ? useDetails?.questions || cpt?.additionalDetails?.questions
              : []
            ).map((q, idx) => {
              const qText = typeof q === "object" ? q?.question || q?.questionText || q?.title || `Question ${idx + 1}` : `Question ${idx + 1}`;
              const aText =
                typeof q === "object" ? (typeof q?.answer === "object" ? q?.answer?.name || q?.answer?.value || q?.answer?.code : q?.answer) : q;
              const trimmedQ = String(qText || "").trim();
              const displayLabel = trimmedQ.toLowerCase().startsWith("question") ? trimmedQ : `${trimmedQ}`;
              return <Row key={`question_${idx}`} label={displayLabel} text={`${t(checkForNA(aText))}`} />;
            })}
            {(useDetails?.isInfraChargesPaid || cpt?.additionalDetails?.isInfraChargesPaid) && (
              <Row
                label={t("WS_INFRA_CHARGES_PREVIOUSLY_PAID")}
                text={
                  (useDetails?.isInfraChargesPaid || cpt?.additionalDetails?.isInfraChargesPaid) === "YES"
                    ? t("CS_COMMON_YES") || "Yes"
                    : t("CS_COMMON_NO") || "No"
                }
              />
            )}
            {(useDetails?.isInfraChargesPaid || cpt?.additionalDetails?.isInfraChargesPaid) === "NO" &&
              (useDetails?.isPreviousWaterConnectionExist || cpt?.additionalDetails?.isPreviousWaterConnectionExist) && (
                <Row
                  label={t("WS_PREVIOUS_WATER_CONNECTION_EXIST")}
                  text={
                    (useDetails?.isPreviousWaterConnectionExist || cpt?.additionalDetails?.isPreviousWaterConnectionExist) === "YES"
                      ? t("CS_COMMON_YES") || "Yes"
                      : t("CS_COMMON_NO") || "No"
                  }
                />
              )}
          </StatusTable>

          {/* Mixed Occupancy Details Table - Only shown for Institutional property when mixed occupancy rows exist */}
          {(() => {
            const propCatCode = String(
              useDetails?.propertyCategory?.code ||
                useDetails?.propertyCategory?.name ||
                useDetails?.propertyCategory ||
                cpt?.additionalDetails?.propertyCategory?.code ||
                cpt?.additionalDetails?.propertyCategory ||
                cpt?.propertyType?.propertyCategory ||
                cpt?.usageCategory ||
                ""
            ).toUpperCase().trim();
            const isInst = propCatCode === "INSTITUTIONAL";
            const mixedRows =
              (Array.isArray(useDetails?.mixedOccupancyDetails) && useDetails.mixedOccupancyDetails.length > 0 && useDetails.mixedOccupancyDetails) ||
              (Array.isArray(cpt?.additionalDetails?.mixedOccupancyDetails) && cpt.additionalDetails.mixedOccupancyDetails.length > 0 && cpt.additionalDetails.mixedOccupancyDetails) ||
              [];

            if (!isInst || mixedRows.length === 0) return null;

            return (
              <div style={{ marginTop: "20px", marginBottom: "30px" }}>
                <CardSubHeader>{t("WS_MIXED_OCCUPANCY_DETAILS") || "Mixed Occupancy Details"}</CardSubHeader>
                <div style={{ overflowX: "auto", border: "1px solid #e0e0e0", borderRadius: "4px", marginTop: "10px" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "14px" }}>
                    <thead>
                      <tr style={{ backgroundColor: "#f3f4f6", borderBottom: "2px solid #e5e7eb" }}>
                        <th style={{ padding: "10px 14px", width: "40px" }}>{t("CS_COMMON_S_NO") || "S.No."}</th>
                        <th style={{ padding: "10px 14px" }}>{t("WS_PROPERTY_TYPE") || "Property Type"}</th>
                        <th style={{ padding: "10px 14px" }}>{t("WS_BUILT_UP_AREA") || "Built-up Area (sq. meter)"}</th>
                        <th style={{ padding: "10px 14px" }}>{t("WS_HEIGHT_OF_THE_BUILDING_METERS") || "Height of the Building (meter)"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mixedRows.map((row, idx) => (
                        <tr
                          key={`mixed_summary_row_emp_${idx}`}
                          style={{ borderBottom: "1px solid #f0f0f0", backgroundColor: idx % 2 === 0 ? "#ffffff" : "#fafafa" }}
                        >
                          <td style={{ padding: "10px 14px" }}>{idx + 1}</td>
                          <td style={{ padding: "10px 14px", fontWeight: "600", color: "#0b0c0c" }}>
                            {row.propertyTypeName || row.propertyType?.name || row.propertyTypeCode}
                          </td>
                          <td style={{ padding: "10px 14px" }}>{row.builtUpArea} sq. meter</td>
                          <td style={{ padding: "10px 14px" }}>{row.heightOfTheBuilding} meter</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          <CardSubHeader>{t("WS_BANK_DETAILS")}</CardSubHeader>
          <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
            <Row label={t("WS_NAME_OF_BANK")} text={`${t(checkForNA(bankDetails?.bankName))}`} actionButton={<ActionButton onClick={onEdit} />} />
            <Row label={t("WS_NAME_OF_BRANCH")} text={`${t(checkForNA(bankDetails?.bankBranchName || bankDetails?.branchName))}`} />
            <Row label={t("WS_IFSC_CODE")} text={`${t(checkForNA(bankDetails?.ifscCode))}`} />
            <Row label={t("WS_BANK_ACCOUNT_NO")} text={`${t(checkForNA(bankDetails?.bankAccountNumber || bankDetails?.accountNumber))}`} />
          </StatusTable>

          {(() => {
            const filteredDocs = (documents || []).filter((doc) => {
              const dt = (doc?.documentType || "").toUpperCase();
              return (
                !dt.includes("DJB_EMPLOYEE") &&
                !dt.includes("EMPLOYEE_ID") &&
                !dt.includes("SEWER") &&
                !dt.includes("STP") &&
                !dt.includes("RAIN") &&
                !dt.includes("HARVEST")
              );
            });

            if (!filteredDocs || filteredDocs.length === 0) return null;

            return (
              <React.Fragment>
                <CardSubHeader>{t("WS_DOCUMENTS")}</CardSubHeader>
                <StatusTable style={{ marginTop: "10px", marginBottom: "30px" }}>
                  {filteredDocs.map((doc, index) => (
                    <React.Fragment key={index}>
                      <Row
                        label={t(
                          doc?.i18nKey ||
                            doc?.documentType?.replaceAll(".", "_")
                        )}
                        text={checkForNA(maskDocNumber(doc?.documentUid || doc?.documentNumber))}
                        actionButton={index === 0 ? <ActionButton onClick={onEdit} /> : null}
                      />
                      <Row
                        text={
                          <span
                            style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "#f47738" }}
                            onClick={() => openFilePDF(doc?.fileStoreId || doc?.documentUid)}
                          >
                            <GenericFileIcon /> {t("CS_COMMON_VIEW")}
                          </span>
                        }
                      />
                    </React.Fragment>
                  ))}
                </StatusTable>
              </React.Fragment>
            );
          })()}

          <WSDeclaration
            config={{ key: "declarationData" }}
            onSelect={(key, val) => setDeclarationData(val)}
            formData={{ declarationData: declarationData }}
            userType="employee"
            isInsideCard={true}
          />
      </Card>

      {(() => {
        const isSubmitDisabled = !declarationData?.agree;

        return (
          <ActionBar>
            <SubmitBar
              label={t("CS_COMMON_SUBMIT")}
              onSubmit={() => {
                if (isSubmitDisabled) return;
                onSubmit({ ...data, declarationData });
              }}
              style={{ width: "150px" }}
              disabled={isSubmitDisabled}
            />
          </ActionBar>
        );
      })()}
      {showDocModal && (
        <Modal
          open={showDocModal}
          headerBarMain={t("WS_VIEW_DOCUMENT") || "View Document"}
          headerBarEnd={
            <div className="icon-bg-secondary" onClick={() => setShowDocModal(false)} style={{ cursor: "pointer", padding: "5px" }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF" width="24" height="24">
                <path d="M0 0h24v24H0V0z" fill="none" />
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
              </svg>
            </div>
          }
          center
          actionCancelOnSubmit={() => setShowDocModal(false)}
          actionCancelLabel={t("CS_COMMON_CLOSE") || "Close"}
          popupStyles={{ width: "80%", maxWidth: "800px" }}
        >
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", minHeight: "300px" }}>
            {docFileType === "pdf" ? (
              <iframe src={docFileUrl} title="Document Preview" width="100%" height="500px" style={{ border: "none" }} />
            ) : (
              <img
                src={docFileUrl}
                alt="Document Preview"
                style={{ maxWidth: "100%", maxHeight: "500px", objectFit: "contain", borderRadius: "4px" }}
              />
            )}
          </div>
        </Modal>
      )}
    </React.Fragment>
  );
};

export default CheckPage;
