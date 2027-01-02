import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowForward, DropIcon, KeyNote } from "@djb25/digit-ui-react-components";
import { getAddress } from "../../../utils/index";

const getNames = (people) => people?.map(({ name }) => name).join(", ");

const getOwnerNames = (owners = []) =>
  getNames([...owners].sort((a, b) => a?.additionalDetails?.ownerSequence - b?.additionalDetails?.ownerSequence));

const getStreetAddress = (response) => {
  const { doorNo, street, landmark } = response?.Properties?.[0]?.address || {};
  return [doorNo, street, landmark].filter(Boolean).join(", ");
};

/* One water or sewerage connection of the citizen */
const WSConnection = ({ connection, mobileNumber }) => {
  const { t } = useTranslation();
  const { applicationNo, applicationType, connectionHolders, connectionNo, property, service, status, tenantId } = connection;

  return (
    <article className="connection-card">
      <div className="connection-card__head">
        <span className={`connection-card__icon connection-card__icon--${service.toLowerCase()}`} aria-hidden="true">
          <DropIcon />
        </span>
        <div className="connection-card__name">
          <p className="connection-card__service">{t(`WS_MY_CONNECTIONS_${service}`)}</p>
          <h2 className="connection-card__number">{connectionNo || t("CS_NA")}</h2>
        </div>
        {status && (
          <span className={`connection-card__status connection-card__status--${status.toLowerCase()}`}>{t(status.toUpperCase(), status)}</span>
        )}
      </div>

      <div className="connection-card__details">
        <KeyNote keyValue={t("WS_CONSUMER_NAME")} note={getNames(connectionHolders) || getOwnerNames(property?.owners) || t("CS_NA")} />
        <KeyNote
          keyValue={t("WS_MYCONNECTION_ADDRESS")}
          note={getAddress(property?.address, t) || t("CS_NA")}
          privacy={{
            uuid: property?.owners?.[0]?.uuid,
            fieldName: ["doorNo", "street", "landmark"],
            model: "Property",
            showValue: true,
            loadData: {
              serviceName: "/property-services/property/_search",
              requestBody: {},
              requestParam: { tenantId, mobileNumber },
              jsonPath: "Properties[0].address.street",
              isArray: false,
              d: getStreetAddress,
            },
          }}
        />
        <KeyNote keyValue={t("WS_SERVICE_NAME_LABEL")} note={applicationType ? t(`WS_APPLICATION_TYPE_${applicationType}`) : t("CS_NA")} />
        <KeyNote keyValue={t("WS_MYCONNECTIONS_APPLICATION_NO")} note={applicationNo || t("CS_NA")} />
      </div>

      <Link className="connection-card__link" to={`/digit-ui/citizen/ws/connection/details/${encodeURI(applicationNo)}`}>
        {t("WS_VIEW_DETAILS_LABEL")}
        <ArrowForward />
      </Link>
    </article>
  );
};

export default WSConnection;
