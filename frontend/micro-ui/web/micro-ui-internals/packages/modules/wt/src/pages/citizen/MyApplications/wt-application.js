import React from "react";
import { useTranslation } from "react-i18next";
import { DocumentIcon, RecordCard, TankerIcon } from "@djb25/digit-ui-react-components";
import { APPLICATION_PATH } from "../../../utils";

const DONE = ["TANKER_DELIVERED", "TREE_PRUNING_SERVICE_COMPLETED", "MOBILE_TOILET_DELIVERED"];
const STOPPED = ["REJECT", "REJECTED", "CANCELLED"];

/* The booking number starts with the code of its service; a water tanker when it is anything else */
const SERVICES = {
  MT: { path: "mobileToilet", label: "MOBILE_TOILET", Icon: <DocumentIcon /> },
  TP: { path: "treePruning", label: "TREE_PRUNING", Icon: <DocumentIcon /> },
  WT: { path: "waterTanker", label: "WATER_TANKER", Icon: <TankerIcon /> },
};

const getTone = (status) => {
  if (DONE.includes(status)) return "positive";
  return STOPPED.includes(status) ? "negative" : "pending";
};

const WTApplication = ({ application, tenantId }) => {
  const { t } = useTranslation();
  const { address, applicantDetail, bookingNo = "", bookingStatus, localityCode } = application;
  const service = SERVICES[bookingNo.split("-")[0].toUpperCase()] || SERVICES.WT;

  const locality = localityCode || address?.localityCode;
  const place = address?.locality && address.locality !== locality ? address.locality : locality && t(`${tenantId.toUpperCase().replace(".", "_")}_REVENUE_${locality}`, locality);

  return (
    <RecordCard
      Icon={service.Icon}
      type={t(service.label)}
      title={bookingNo || t("CS_NA")}
      status={bookingStatus && t(bookingStatus)}
      tone={getTone(bookingStatus)}
      details={[
        { label: t("APPLICANT_NAME"), value: applicantDetail?.name || t("CS_NA") },
        { label: t("MOBILE_NUMBER"), value: applicantDetail?.mobileNumber || t("CS_NA") },
        { label: t("LOCALITY"), value: place || t("CS_NA") },
      ]}
      link={`${APPLICATION_PATH}/citizen/wt/booking/${service.path}/${bookingNo}/${application.tenantId || tenantId}`}
      linkLabel={t("WT_VIEW_DETAILS", "View details")}
    />
  );
};

export default WTApplication;
