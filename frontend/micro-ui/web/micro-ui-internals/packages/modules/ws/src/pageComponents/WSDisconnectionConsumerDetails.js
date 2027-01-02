import React, { useState } from "react";
import { Card, CardHeader, CardSubHeader, CardLabel, LinkButton, Row, StatusTable, SubmitBar, TextInput, Toast } from "@djb25/digit-ui-react-components";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getOtpErrorText, sendConsumerOtp } from "../utils";

const OTP_LENGTH = 6;

const getMaskedName = (name) =>
  name
    ? name
        .split("")
        .map((char, i) => (i % 2 === 1 && char !== " " ? "*" : char))
        .join("")
    : "NA";

const getMaskedPhone = (phone) => (phone?.length >= 4 ? `******${phone.slice(-4)}` : "NA");

const isWaterConnection = (connection, applicationData) =>
  connection?.water === true ||
  connection?.service?.toLowerCase() === "water" ||
  connection?.connectionNo?.includes("WS") ||
  connection?.applicationNo?.includes("WS") ||
  applicationData?.serviceType === "WATER" ||
  !connection?.connectionNo?.includes("SW");

const WSDisconnectionConsumerDetails = ({ flow = "disconnection" }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [otp, setOtp] = useState("");
  const [showToast, setShowToast] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const applicationData = Digit.SessionStorage.get("WS_DISCONNECTION") || {};
  const connection = location.state?.connection || applicationData?.applicationData || {};
  const isReconnection = flow === "reconnection";

  const holder = connection?.connectionHolders?.[0] || {};
  const mobileNumber = holder?.mobileNumber || connection?.mobileNumber || "";

  const address = connection?.property?.address || connection?.address || {};
  const addressText = [address?.houseNo || address?.doorNo, address?.buildingName, address?.street, address?.locality?.name, t(address?.city), address?.pincode]
    .filter(Boolean)
    .join(", ");

  const handleResendOtp = async () => {
    try {
      await sendConsumerOtp(mobileNumber);
      setShowToast({ key: "success", message: t("WS_DISCONNECTION_OTP_RESENT", "The OTP has been sent again") });
    } catch (err) {
      setShowToast({ key: "error", message: getOtpErrorText(err, t("WS_DISCONNECTION_OTP_SEND_FAILED", "The OTP could not be sent. Please try again.")) });
    }
  };

  const handleVerify = async () => {
    setIsLoading(true);
    try {
      await Digit.UserService.validateOtp({
        otp: { otp, mobileNumber, identity: mobileNumber, tenantId: Digit.ULBService.getStateId(), userType: Digit.UserService.getType().toUpperCase() },
      });

      Digit.SessionStorage.set("WS_DISCONNECTION", {
        ...applicationData,
        applicationData: connection,
        connectionNo: connection?.connectionNo,
        serviceType: isWaterConnection(connection, applicationData)
          ? "WATER"
          : connection?.additionalDetails?.serviceType?.code || applicationData?.serviceType || "WATER",
      });
      navigate(location.pathname.replace("consumer-details", isReconnection ? "new-restoration" : "application-form"), { state: { connection } });
    } catch (err) {
      setShowToast({ key: "error", message: getOtpErrorText(err, t("WS_DISCONNECTION_OTP_VERIFY_FAILED", "The OTP could not be verified. Please try again.")) });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <React.Fragment>
      <Card>
        <CardHeader>{t("WS_DISCONNECTION_VERIFY_HEADER", "Verify your connection")}</CardHeader>
        <StatusTable>
          <Row label={t("WS_DISCONNECTION_CONNECTION_NUMBER", "Connection Number")} text={connection?.connectionNo || t("NA")} />
          <Row label={t("WS_DISCONNECTION_OWNER_NAME", "Owner Name")} text={getMaskedName(holder?.name)} />
          <Row label={t("WS_DISCONNECTION_PROPERTY_ADDRESS", "Property Address")} text={addressText || t("NA")} />
          <Row label={t("WS_DISCONNECTION_STATUS", "Connection Status")} text={connection?.applicationStatus ? t(`CS_${connection.applicationStatus}`) : t("NA")} />
          <Row label={t("WS_DISCONNECTION_METER_NUMBER", "Meter Number")} text={connection?.meterId || connection?.additionalDetails?.meterId || t("NA")} />
          <Row label={t("WS_DISCONNECTION_REGISTERED_MOBILE", "Registered Mobile")} text={getMaskedPhone(mobileNumber)} />
        </StatusTable>

        <CardSubHeader>{t("WS_DISCONNECTION_OTP_HEADER", "Enter the OTP")}</CardSubHeader>
        <form
          className="otp-step"
          onSubmit={(e) => {
            e.preventDefault();
            if (otp.length === OTP_LENGTH && !isLoading) handleVerify();
          }}
        >
          <CardLabel>
            {t("WS_DISCONNECTION_OTP_SENT_TO", "OTP sent to")} +91 {getMaskedPhone(mobileNumber)} <span className="astericColor">*</span>
          </CardLabel>
          <TextInput
            name="otp"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH))}
            placeholder={t("WS_DISCONNECTION_OTP_PLACEHOLDER", "6-digit OTP")}
            maxlength={OTP_LENGTH}
          />
          <LinkButton label={t("WS_DISCONNECTION_OTP_RESEND", "Send the OTP again")} onClick={handleResendOtp} />
          <SubmitBar
            label={isLoading ? t("WS_DISCONNECTION_VERIFYING", "Checking...") : t("WS_DISCONNECTION_VERIFY", "Verify and Continue")}
            submit="submit"
            disabled={isLoading || otp.length < OTP_LENGTH}
          />
        </form>
      </Card>

      {showToast && (
        <Toast error={showToast.key === "error"} label={showToast.message} onClose={() => setShowToast(null)} isDleteBtn={true} />
      )}
    </React.Fragment>
  );
};

export default WSDisconnectionConsumerDetails;
