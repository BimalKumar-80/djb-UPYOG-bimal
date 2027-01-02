import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { DropIcon, RecordCard } from "@djb25/digit-ui-react-components";
import { formatAmount, getAddress, getAddressPrivacy, getConsumerNames, getServiceTypeDisplay } from "../../../utils";

const DAY = 24 * 60 * 60 * 1000;
const DONE = ["APPROVED", "ACTIVE", "CONNECTION_ACTIVATED", "DISCONNECTION_EXECUTED"];
const STOPPED = ["REJECTED", "INACTIVE"];
const PAYABLE = ["PENDING_FOR_PAYMENT", "PENDING_FOR_FINAL_PAYMENT", "PENDING_FOR_ADDITIONAL_PAYMENT"];

const getTone = (status) => {
  if (DONE.includes(status)) return "positive";
  return STOPPED.includes(status) ? "negative" : "pending";
};

const isMutation = ({ additionalDetails, applicationType }) =>
  Boolean(applicationType?.includes("MUTATION") || additionalDetails?.reasonForNameChange || additionalDetails?.relationshipWithExistingConsumer);

const isDisconnection = ({ applicationNo, applicationType }) => Boolean(applicationNo?.includes("DC") || applicationType?.includes("DISCONNECT"));

const isReconnection = ({ applicationNo, applicationType }) => Boolean(applicationType?.includes("RECONNECT") || applicationNo?.includes("RC"));

const getBillingService = (application, service) => {
  const prefix = service === "SEWERAGE" ? "SW" : "WS";
  if (isDisconnection(application)) return `${prefix}.DISCONNECTION`;
  if (isReconnection(application)) return `${prefix}Reconnection`;
  return isMutation(application) ? `${prefix}.MUTATION` : `${prefix}.ONE_TIME_FEE`;
};

const getPaymentLink = (application, service) => {
  const { applicationNo, connectionHolders, property, tenantId } = application;
  const names = (connectionHolders?.length ? connectionHolders : property?.owners)?.map(({ name }) => name).join(",");

  return {
    pathname: `/digit-ui/citizen/payment/my-bills/${getBillingService(application, service)}/${applicationNo.replaceAll("/", "+")}`,
    search: `?workflow=WNS&tenantId=${tenantId}&ConsumerName=${encodeURIComponent(names || "")}&isDisoconnectFlow=${applicationNo.includes("DC")}&consumerCode=${applicationNo}`,
  };
};

const getVerificationLink = ({ applicationNo, tenantId }, service) => ({
  pathname: "/digit-ui/citizen/ws/mutation-application/verification",
  search: `?applicationNumber=${encodeURIComponent(applicationNo)}&tenantId=${tenantId || "dl.djb"}&service=${service}`,
});

/* One application of the citizen, with the step that waits for the citizen */
const WSApplication = ({ application, service, mobileNumber, onScheduleDisconnection }) => {
  const { t } = useTranslation();
  const { additionalDetails, applicationNo, applicationStatus, auditDetails, connectionNo, dueVerification, isBillAmendment, property, sla } = application;

  const slaDays = Math.round(sla / DAY);
  const dues = (dueVerification || []).map(({ dueAmount }) => dueAmount).filter(Boolean);
  const appointment = additionalDetails?.disconnectionAppointment;

  const renderNextStep = () => {
    if (isBillAmendment) return null;

    if (applicationStatus === "INITIATED" && isMutation(application))
      return (
        <Link className="record-card__action" to={getVerificationLink(application, service)} state={{ applicationData: application }}>
          {t("WS_VERIFY_WITH_OTP", "Verify with OTP")}
        </Link>
      );

    if (applicationStatus === "PENDING_FOR_DISCONNECTION_EXECUTION" && isDisconnection(application))
      return (
        <button type="button" className="record-card__action" onClick={() => onScheduleDisconnection(application)}>
          {appointment?.status === "SCHEDULED" || appointment?.isConfirmed
            ? t("WS_RESCHEDULE_DISCONNECTION", "Reschedule Disconnection")
            : t("WS_SCHEDULE_DISCONNECTION", "Schedule Disconnection")}
        </button>
      );

    if (PAYABLE.includes(applicationStatus) || applicationStatus?.includes("PENDING_FOR_INFRA_PAYMENT"))
      return (
        <Link className="record-card__action" to={getPaymentLink(application, service)} state={{ fromMyApplications: true }}>
          {t("MAKE_PAYMENT")}
        </Link>
      );

    return null;
  };

  return (
    <RecordCard
      Icon={<DropIcon />}
      accent={service.toLowerCase()}
      type={getServiceTypeDisplay(application, t)}
      title={applicationNo}
      status={applicationStatus && t(`CS_${applicationStatus}`, applicationStatus)}
      tone={getTone(applicationStatus)}
      details={[
        connectionNo && { label: t("WS_MYCONNECTIONS_CONSUMER_NO"), value: connectionNo },
        !isBillAmendment && { label: t("WS_CONSUMER_NAME"), value: getConsumerNames(application) || t("CS_NA") },
        !isBillAmendment && {
          label: t("WS_PROPERTY_ADDRESS"),
          value: getAddress(property?.address, t) || t("CS_NA"),
          privacy: getAddressPrivacy(property, { tenantId: application.tenantId || "dl.djb", mobileNumber }),
        },
        auditDetails?.createdTime && {
          label: t("WS_APPLIED_ON", "Applied On"),
          value: new Date(auditDetails.createdTime).toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }),
        },
        getTone(applicationStatus) === "pending" && slaDays && { label: t("WS_TIME_LEFT", "Time Left"), value: t("WS_SLA_DAYS", "{{days}} days", { days: slaDays }) },
        dues.length > 0 && { label: t("WS_DUE_AMOUNT", "Due Amount"), value: dues.map(formatAmount).join(", ") },
      ]}
      link={
        isBillAmendment
          ? `/digit-ui/citizen/ws/bill-amendment/application-details?applicationNumber=${encodeURI(applicationNo)}`
          : `/digit-ui/citizen/ws/connection/application/${encodeURI(applicationNo)}`
      }
      linkLabel={t("WS_VIEW_DETAILS_LABEL")}
    >
      {renderNextStep()}
    </RecordCard>
  );
};

export default WSApplication;
