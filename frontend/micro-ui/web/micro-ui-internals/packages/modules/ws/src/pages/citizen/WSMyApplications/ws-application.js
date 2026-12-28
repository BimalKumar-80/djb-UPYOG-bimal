import { Card, KeyNote, SubmitBar, Loader } from "@djb25/digit-ui-react-components";
import React from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { getAddress } from "../../../utils/index";
import _ from "lodash";
import { stringReplaceAll, convertEpochToDate, getServiceTypeDisplay } from "../../../utils";

const WSApplication = ({ application, onScheduleDisconnection }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const user = Digit.UserService.getUser();
  const userMobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber;
  let encodeApplicationNo = encodeURI(application.applicationNo);
  // let workflowDetails = Digit.Hooks.useWorkflowDetails({
  //    tenantId: application?.tenantId,
  //    id: application?.applicationNo,
  //    moduleCode: "WS",
  //    config: {
  //      enabled: !!application?.applicationNo
  //    }
  //  });

  let filter1 = { tenantId: application.tenantId, applicationNumber: application.applicationNo };
  const { isLoading, isError, error, data } = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: filter1, BusinessService: application.applicationNo?.includes("SW") ? "SW" : "WS" },
    { filters: filter1, privacy: Digit.Utils.getPrivacyObject(), enabled: !application?.isBillAmendment },
  );
  const {
    isLoading: isPTLoading,
    isError: isPTError,
    error: PTerror,
    data: PTData,
  } = Digit.Hooks.pt.usePropertySearch(
    { tenantId: application?.tenantId, filters: { propertyIds: application?.propertyId } },
    {
      filters: { propertyIds: application?.propertyId },
      privacy: Digit.Utils.getPrivacyObject(),
      enabled: !application?.isBillAmendment && !!application?.propertyId,
    },
  );
  const isMutation =
    application?.applicationType?.includes("MUTATION") ||
    Boolean(application?.additionalDetails?.reasonForNameChange) ||
    Boolean(application?.additionalDetails?.relationshipWithExistingConsumer);
  const isReconnection = application?.applicationType?.includes("RECONNECT") || application?.applicationNo?.includes("RC");
  const businessService =
    application?.applicationNo?.includes("SW") || application?.serviceType === "SEWERAGE"
      ? application?.applicationNo?.includes("DC") || application?.applicationType?.includes("DISCONNECT")
        ? "SW.DISCONNECTION"
        : isReconnection
          ? "SWReconnection"
          : isMutation
            ? "SW.MUTATION"
            : "SW.ONE_TIME_FEE"
      : application?.applicationNo?.includes("DC") || application?.applicationType?.includes("DISCONNECT")
        ? "WS.DISCONNECTION"
        : isReconnection
          ? "WSReconnection"
          : isMutation
            ? "WS.MUTATION"
            : "WS.ONE_TIME_FEE";
  const fetchBillParams = { consumerCode: application?.applicationNo };
  if (isLoading) {
    return <Loader />;
  }
  return (
    <Card>
      <KeyNote keyValue={t("WS_MYCONNECTIONS_APPLICATION_NO")} note={application?.applicationNo} />
      <KeyNote keyValue={t("WS_MYCONNECTIONS_CONSUMER_NO")} note={application?.connectionNo || "-"} />
      <KeyNote keyValue={t("WS_SERVICE_NAME")} note={getServiceTypeDisplay(application, t)} />
      <KeyNote
        keyValue={t("WS_CONSUMER_NAME")}
        note={
          application?.isBillAmendment && application?.connectionNo
            ? `${t("WS_CONSUMER_CODE")}: ${application?.connectionNo}`
            : application?.connectionHolders?.map((owner) => owner.name).join(",") ||
              application?.property?.owners
                ?.sort((a, b) => a?.additionalDetails?.ownerSequence - b?.additionalDetails?.ownerSequence)
                .map((owner) => owner.name)
                .join(",") ||
              t("CS_NA")
        }
      />
      {/* <KeyNote keyValue={t("WS_PROPERTY_ID")} note={application?.propertyId || t("CS_NA")} /> */}
      <KeyNote keyValue={t("WS_STATUS")} note={t(`CS_${application?.applicationStatus}`, application?.applicationStatus) || t("CS_NA")} />
      <KeyNote
        keyValue={t("WS_SLA")}
        note={Math.round(application?.sla / (24 * 60 * 60 * 1000)) ? `${Math.round(application?.sla / (24 * 60 * 60 * 1000))} Days` : t("CS_NA")}
      />
      {!application?.isBillAmendment && (
        <KeyNote
          keyValue={t("WS_PROPERTY_ADDRESS")}
          note={getAddress(application?.property?.address, t)}
          privacy={{
            uuid: application?.property?.owners?.[0]?.uuid,
            fieldName: ["doorNo", "street", "landmark"],
            model: "Property",
            showValue: true,
            loadData: {
              serviceName: "/property-services/property/_search",
              requestBody: {},
              requestParam: { tenantId: application?.tenantId || "dl.djb", mobileNumber: userMobileNumber },
              jsonPath: "Properties[0].address.street",
              isArray: false,
              d: (res) => {
                let resultString =
                  (_.get(res, "Properties[0].address.doorNo") ? `${_.get(res, "Properties[0].address.doorNo")}, ` : "") +
                  (_.get(res, "Properties[0].address.street") ? `${_.get(res, "Properties[0].address.street")}, ` : "") +
                  (_.get(res, "Properties[0].address.landmark") ? `${_.get(res, "Properties[0].address.landmark")}` : "");
                return resultString;
              },
            },
          }}
        />
      )}
      <Link
        to={
          application?.isBillAmendment
            ? `/digit-ui/citizen/ws/bill-amendment/application-details?applicationNumber=${encodeApplicationNo}`
            : `/digit-ui/citizen/ws/connection/application/${encodeApplicationNo}`
        }
      >
        <SubmitBar label={t("WS_VIEW_DETAILS_LABEL")} />
      </Link>
      {application?.applicationStatus === "INITIATED" && isMutation ? (
        <div style={{ marginTop: "10px" }}>
          <SubmitBar
            label={t("Verify through OTP")}
            onSubmit={() => {
              const serviceParam = application?.applicationNo?.includes("SW") || application?.serviceType === "SEWERAGE" ? "SEWERAGE" : "WATER";
              navigate(
                {
                  pathname: `/digit-ui/citizen/ws/mutation-application/verification`,
                  search: `?applicationNumber=${encodeURIComponent(application?.applicationNo)}&tenantId=${application?.tenantId || "dl.djb"}&service=${serviceParam}`,
                },
                { state: { applicationData: application } },
              );
            }}
          />
        </div>
      ) : null}
      {(application?.applicationNo?.includes("DC") || application?.applicationType?.includes("DISCONNECT")) &&
      application?.applicationStatus === "PENDING_FOR_DISCONNECTION_EXECUTION" ? (
        <div style={{ marginTop: "10px" }}>
          <SubmitBar
            label={
              application?.additionalDetails?.disconnectionAppointment?.status === "SCHEDULED" ||
              application?.additionalDetails?.disconnectionAppointment?.isConfirmed
                ? t("Reschedule Disconnection")
                : t("Schedule Disconnection")
            }
            onSubmit={() => {
              if (onScheduleDisconnection) {
                onScheduleDisconnection(application);
              }
            }}
          />
        </div>
      ) : null}
      {application?.applicationStatus === "PENDING_FOR_PAYMENT" ||
      application?.applicationStatus === "PENDING_FOR_FINAL_PAYMENT" ||
      application?.applicationStatus === "PENDING_FOR_ADDITIONAL_PAYMENT" ||
      application?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_ZRO" ||
      application?.applicationStatus === "PENDING_FOR_INFRA_PAYMENT_EE" ||
      application?.applicationStatus?.includes?.("PENDING_FOR_INFRA_PAYMENT") ? (
        <div style={{ marginTop: "10px" }}>
          <SubmitBar
            label={t("MAKE_PAYMENT")}
            onSubmit={() => {
              navigate(
                {
                  pathname: `/digit-ui/citizen/payment/my-bills/${businessService}/${stringReplaceAll(application?.applicationNo, "/", "+") || stringReplaceAll(application?.applicationNo, "/", "+")}`,
                  search: `?workflow=WNS&tenantId=${application?.tenantId}&ConsumerName=${application?.connectionHolders?.map((owner) => owner.name).join(",") || application?.connectionHolders?.map((owner) => owner.name).join(",") || PTData?.Properties?.[0]?.owners?.map((owner) => owner.name).join(",")}&isDisoconnectFlow=${application?.applicationNo?.includes("DC") ? true : false}&consumerCode=${application?.applicationNo}`,
                },
                { state: {} },
              );
            }}
          />
        </div>
      ) : null}
    </Card>
  );
};

export default WSApplication;
