import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { convertEpochToDate, printBill, printReciept, printRecieptMobile, stringReplaceAll } from "../../../utils";

/* Water and sewerage numbers contain "/", which the payment page expects as "+" */
const getPaymentLink = ({ businessService, consumerCode, tenantId, payerName }) => {
  const isWaterOrSewerage = /^(WS|SW)(\.|$)/.test(businessService);
  const code = encodeURIComponent(isWaterOrSewerage ? stringReplaceAll(consumerCode, "/", "+") : consumerCode);
  const query = new URLSearchParams({ workflow: isWaterOrSewerage ? "WNS" : "mcollect", tenantId, ConsumerName: payerName || "" });
  return `/digit-ui/citizen/payment/my-bills/${businessService}/${code}?${query}`;
};

const BillAction = ({ bill }) => {
  const { t } = useTranslation();
  const { status, businessService, consumerCode, totalAmount } = bill;

  if (!(totalAmount > 0)) return null;
  if (status === "PAID") {
    const openReceipt = Digit.Utils.browser.isMobile() ? printRecieptMobile : printReciept;
    return (
      <button type="button" className="bill-card__action" onClick={() => openReceipt(businessService, consumerCode)}>
        {t("ABG_DOWNLOAD_RECEIPT")}
      </button>
    );
  }
  if (status === "ACTIVE")
    return (
      <Link className="bill-card__action bill-card__action--primary" to={getPaymentLink(bill)}>
        {t("ABG_PAY")}
      </Link>
    );
  if (["CANCELLED", "EXPIRED"].includes(status))
    return (
      <Link className="bill-card__action" to={getPaymentLink(bill)}>
        {t("ABG_GENERATE_NEW_BILL")}
      </Link>
    );
  return null;
};

const BillCard = ({ bill }) => {
  const { t } = useTranslation();
  const { billNumber, businessService, consumerCode, payerName, billDate, totalAmount, status } = bill;
  const rows = [
    [t("ABG_CONSUMER_ID_LABEL"), consumerCode],
    [t("ABG_COMMON_TABLE_COL_CONSUMER_NAME"), payerName || t("CS_NA")],
    [t("ABG_COMMON_TABLE_COL_BILL_DATE"), billDate ? convertEpochToDate(billDate) : t("CS_NA")],
  ];

  return (
    <article className="bill-card">
      <div className="bill-card__head">
        <button type="button" className="bill-card__number" onClick={() => printBill(businessService, consumerCode)}>
          {billNumber}
        </button>
        <span className={`bill-card__status bill-card__status--${status?.toLowerCase()}`}>{t(status)}</span>
      </div>
      <dl className="bill-card__rows">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="bill-card__foot">
        <p className="bill-card__amount">₹{Number(totalAmount || 0).toLocaleString("en-IN")}</p>
        <BillAction bill={bill} />
      </div>
    </article>
  );
};

export default BillCard;
