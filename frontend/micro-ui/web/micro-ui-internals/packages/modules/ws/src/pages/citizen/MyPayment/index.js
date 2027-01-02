import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { EmptyState, Loader, RecordCard, RupeeSymbol } from "@djb25/digit-ui-react-components";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";
import { convertEpochToDate, DownloadReceipt, formatAmount, getConsumerNames } from "../../../utils";

const getCodes = (connections) => connections?.map(({ connectionNo }) => connectionNo).filter(Boolean).join(",") || "";

/* The payments made on the water and sewerage connections of the signed-in citizen, newest first */
const WSMyPayments = ({ onCountChange }) => {
  const { t } = useTranslation();
  const tenantId = "dl.djb";
  const user = Digit.UserService.getUser()?.info;
  const mobileNumber = user?.userName?.match(/^[0-9]{10}$/) ? user.userName : user?.mobileNumber;
  const filters = { tenantId, mobileNumber, searchType: "CONNECTION" };

  const { isLoading: isWaterLoading, data: water } = Digit.Hooks.ws.useMyApplicationSearch({ filters }, { filters });
  const { isLoading: isSewerageLoading, data: sewerage } = Digit.Hooks.ws.useMyApplicationSearch({ filters, BusinessService: "SW" }, { filters });
  const waterCodes = getCodes(water?.WaterConnection);
  const sewerageCodes = getCodes(sewerage?.SewerageConnections);

  const { isLoading: isWaterPaymentLoading, data: waterPayments } = Digit.Hooks.ws.useMypaymentWS(
    { tenantId, filters: { consumerCodes: waterCodes }, BusinessService: "WS" },
    { enabled: Boolean(waterCodes) },
  );
  const { isLoading: isSeweragePaymentLoading, data: seweragePayments } = Digit.Hooks.ws.useMypaymentWS(
    { tenantId, filters: { consumerCodes: sewerageCodes }, BusinessService: "SW" },
    { enabled: Boolean(sewerageCodes) },
  );

  const isLoading = isWaterLoading || isSewerageLoading || isWaterPaymentLoading || isSeweragePaymentLoading;
  const connections = [...(water?.WaterConnection || []), ...(sewerage?.SewerageConnections || [])];
  const payments = [...(waterPayments?.Payments || []), ...(seweragePayments?.Payments || [])].sort((a, b) => b.transactionDate - a.transactionDate);

  useEffect(() => {
    onCountChange?.(isLoading ? null : payments.length);
    return () => onCountChange?.(null);
  }, [isLoading, payments.length, onCountChange]);

  const renderPayment = (payment) => {
    const { bill, businessService, receiptDate, receiptNumber, totalAmountPaid } = payment.paymentDetails?.[0] || {};
    const connection = connections.find(({ connectionNo }) => connectionNo === bill?.consumerCode);

    return (
      <RecordCard
        key={payment.id}
        Icon={<RupeeSymbol />}
        accent={businessService === "SW" ? "sewerage" : "water"}
        type={t(`WS_SERVICE_TYPE_${businessService}`)}
        title={bill?.consumerCode}
        status={payment.paymentStatus && t(`WS_PAYMENT_STATUS_${payment.paymentStatus}`, t(payment.paymentStatus))}
        tone={payment.paymentStatus === "CANCELLED" || payment.paymentStatus === "DISHONOURED" ? "negative" : "positive"}
        details={[
          { label: t("WS_CONSUMER_NAME"), value: getConsumerNames(connection || {}) || payment.payerName || t("CS_NA") },
          { label: t("WS_RECEIPT_NO_LABEL"), value: receiptNumber || t("CS_NA") },
          { label: t("WS_RECEIPT_DATE_LABEL"), value: convertEpochToDate(receiptDate) || t("CS_NA") },
        ]}
        amountLabel={t("CS_PAYMENT_AMOUNT_DUE_WITHOUT_SYMBOL")}
        amount={formatAmount(totalAmountPaid)}
      >
        <button
          type="button"
          className="record-card__action"
          onClick={() => DownloadReceipt(payment, bill?.consumerCode, payment.tenantId, businessService === "SW" ? "SW" : "WS")}
        >
          {t("WS_DOWNLOAD_RECEIPT")}
        </button>
      </RecordCard>
    );
  };

  return (
    <div className="record-page">
      <WSInfoLabel t={t} />
      <section className="record-page__head">
        <div>
          <h1 className="record-page__title">{t("ACTION_TEST_MY_PAYMENTS")}</h1>
          <p className="record-page__text">{t("WS_HOME_MY_PAYMENTS_DESC", "See your payments and receipts")}</p>
        </div>
      </section>

      {isLoading && <Loader type="list" />}

      {!isLoading && payments.length === 0 && (
        <EmptyState title={t("CS_EMPTY_PAYMENTS", "No payments found")} text={t("CS_EMPTY_PAYMENTS_HINT", "Your payments and receipts will appear here.")} />
      )}

      {!isLoading && payments.length > 0 && <div className="record-page__list">{payments.map(renderPayment)}</div>}
    </div>
  );
};

export default WSMyPayments;
