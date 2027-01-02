import React from "react";
import { useTranslation } from "react-i18next";
import { RecordCard, SepticTankIcon } from "@djb25/digit-ui-react-components";
import { getPropertyTypeLocale } from "../../../utils";

const DONE = ["COMPLETED", "CITIZEN_FEEDBACK_PENDING"];
const STOPPED = ["REJECTED", "CANCELED", "CANCELLED"];

const getTone = (status) => {
  if (DONE.includes(status)) return "positive";
  return STOPPED.includes(status) ? "negative" : "pending";
};

/* One desludging request of the citizen */
const MyApplication = ({ application }) => {
  const { t } = useTranslation();
  const { address, applicationNo, applicationStatus, auditDetails, citizen, propertyUsage, serviceCategory, tenantId } = application;

  return (
    <RecordCard
      Icon={<SepticTankIcon />}
      type={serviceCategory || t("CS_TITLE_FSM")}
      title={applicationNo}
      status={applicationStatus && t([`CS_COMMON_FSM_${applicationStatus}`, `CS_COMMON_${applicationStatus}`], applicationStatus)}
      tone={getTone(applicationStatus)}
      details={[
        citizen?.name && { label: t("CS_APPLICATION_DETAILS_APPLICANT_NAME"), value: citizen.name },
        propertyUsage && { label: t("CS_APPLICATION_DETAILS_PROPERTY_TYPE"), value: t(getPropertyTypeLocale(propertyUsage)) },
        (address?.locality?.name || address?.landmark) && { label: t("CS_APPLICATION_DETAILS_MOHALLA"), value: address.locality?.name || address.landmark },
        auditDetails?.createdTime && {
          label: t("CS_APPLICATION_DETAILS_APPLICATION_DATE"),
          value: new Date(auditDetails.createdTime).toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }),
        },
      ]}
      link={`/digit-ui/citizen/fsm/application-details/${applicationNo}`}
      linkState={{ tenantId }}
      linkLabel={t("CS_COMMON_VIEW")}
    />
  );
};

export default MyApplication;
