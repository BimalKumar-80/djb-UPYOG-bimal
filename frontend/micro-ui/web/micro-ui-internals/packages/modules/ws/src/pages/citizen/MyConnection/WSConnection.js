import React from "react";
import { useTranslation } from "react-i18next";
import { DropIcon, RecordCard } from "@djb25/digit-ui-react-components";
import { getAddress, getAddressPrivacy, getConsumerNames } from "../../../utils/index";

/* One water or sewerage connection of the citizen */
const WSConnection = ({ connection, mobileNumber }) => {
  const { t } = useTranslation();
  const { applicationNo, applicationType, connectionNo, property, service, status, tenantId } = connection;

  return (
    <RecordCard
      Icon={<DropIcon />}
      accent={service.toLowerCase()}
      type={t(`WS_MY_CONNECTIONS_${service}`)}
      title={connectionNo || t("CS_NA")}
      status={status && t(status.toUpperCase(), status)}
      tone={status?.toUpperCase() === "ACTIVE" ? "positive" : "neutral"}
      details={[
        { label: t("WS_CONSUMER_NAME"), value: getConsumerNames(connection) || t("CS_NA") },
        {
          label: t("WS_MYCONNECTION_ADDRESS"),
          value: getAddress(property?.address, t) || t("CS_NA"),
          privacy: getAddressPrivacy(property, { tenantId, mobileNumber }),
        },
        { label: t("WS_SERVICE_NAME_LABEL"), value: applicationType ? t(`WS_APPLICATION_TYPE_${applicationType}`) : t("CS_NA") },
        { label: t("WS_MYCONNECTIONS_APPLICATION_NO"), value: applicationNo || t("CS_NA") },
      ]}
      link={`/digit-ui/citizen/ws/connection/details/${encodeURI(applicationNo)}`}
      linkLabel={t("WS_VIEW_DETAILS_LABEL")}
    />
  );
};

export default WSConnection;
