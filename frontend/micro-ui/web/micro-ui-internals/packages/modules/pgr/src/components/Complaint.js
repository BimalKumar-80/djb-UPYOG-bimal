import React from "react";
import { useTranslation } from "react-i18next";
import { ComplaintIcon, RecordCard } from "@djb25/digit-ui-react-components";
import { LOCALIZATION_KEY } from "../constants/Localization";

const TONES = { RESOLVED: "positive", CLOSEDAFTERRESOLUTION: "positive", REJECTED: "negative", CLOSEDAFTERREJECTION: "negative" };

/* One complaint of the citizen */
const Complaint = ({ data, path }) => {
  const { t } = useTranslation();
  const { applicationStatus, auditDetails, serviceCode, serviceRequestId } = data;

  return (
    <RecordCard
      Icon={<ComplaintIcon />}
      type={TONES[applicationStatus] ? t("CS_COMMON_CLOSED") : t("CS_COMMON_OPEN")}
      title={t(`SERVICEDEFS.${serviceCode.toUpperCase()}`)}
      status={t(`${LOCALIZATION_KEY.CS_COMMON}_${applicationStatus}`)}
      tone={TONES[applicationStatus] || "pending"}
      details={[
        { label: t(`${LOCALIZATION_KEY.CS_COMMON}_COMPLAINT_NO`), value: serviceRequestId },
        { label: t("CS_COMPLAINT_FILED_DATE"), value: Digit.DateUtils.ConvertTimestampToDate(auditDetails.createdTime) },
      ]}
      link={`${path}/complaints/${serviceRequestId}`}
      linkLabel={t("CS_COMMON_VIEW")}
    />
  );
};

export default Complaint;
