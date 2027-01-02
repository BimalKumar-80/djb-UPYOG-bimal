import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { DropIcon, EmptyState, Loader, RecordCard } from "@djb25/digit-ui-react-components";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";
import { formatAmount, getAddress, getAddressPrivacy } from "../../../utils";

/* The latest bill of each water and sewerage connection of the signed-in citizen */
const WNSMyBills = ({ onCountChange }) => {
  const { t } = useTranslation();
  const tenantId = "dl.djb";
  const user = Digit.UserService.getUser()?.info;
  const mobileNumber = user?.userName?.match(/^[0-9]{10}$/) ? user.userName : user?.mobileNumber;

  const filters = { tenantId, mobileNumber, searchType: "CONNECTION" };
  const config = { privacy: Digit.Utils.getPrivacyObject() };
  const waterBills = Digit.Hooks.ws.useMyBillsWaterSearch({ tenantId, filters, BusinessService: "WS", t }, config);
  const sewerageBills = Digit.Hooks.ws.useMyBillsSewarageSearch({ tenantId, filters, BusinessService: "SW", t }, config);

  /* The searches give nothing until their answer is there */
  const isLoading = waterBills === undefined || sewerageBills === undefined;
  const bills = [...(waterBills || []), ...(sewerageBills || [])].filter(({ ConsumerNumber, hasBill }) => ConsumerNumber && hasBill !== false);

  useEffect(() => {
    onCountChange?.(isLoading ? null : bills.length);
    return () => onCountChange?.(null);
  }, [isLoading, bills.length, onCountChange]);

  const renderBill = ({ bill, AmountDue, BillingPeriod, ConsumerName, ConsumerNumber, DueDate, property, ServiceName }) => {
    const service = ConsumerNumber.split("/")[0];
    const isPaid = Number(AmountDue) <= 0;

    return (
      <RecordCard
        key={ConsumerNumber}
        Icon={<DropIcon />}
        accent={service === "SW" ? "sewerage" : "water"}
        type={ServiceName}
        title={ConsumerNumber}
        status={isPaid ? t("WS_BILL_NOTHING_DUE", "Nothing to pay") : t("WS_BILL_TO_PAY", "To be paid")}
        tone={isPaid ? "positive" : "pending"}
        details={[
          { label: t("WNS_CONSUMER_NAME_LABEL"), value: ConsumerName },
          bill?.billNumber && { label: t("WS_BILL_NUMBER", "Bill Number"), value: bill.billNumber },
          { label: t("WNS_BILLING_PERIOD"), value: BillingPeriod },
          !isPaid && { label: t("WNS_VIEW_BILL_DUE_DATE_LABEL"), value: DueDate },
          {
            label: t("WNS_MYCONNECTION_ADDRESS"),
            value: getAddress(property?.address, t) || t("CS_NA"),
            privacy: getAddressPrivacy(property, { tenantId, propertyIds: property?.propertyId }),
          },
        ]}
        amountLabel={t("WNS_COMMON_TABLE_COL_AMT_DUE_LABEL")}
        amount={formatAmount(AmountDue)}
        link={`/digit-ui/citizen/payment/my-bills/${service}/${ConsumerNumber.replaceAll("/", "+")}?workflow=WNS&tenantId=${tenantId}&ConsumerName=${encodeURIComponent(ConsumerName)}`}
        linkLabel={isPaid ? t("WS_VIEW_DETAILS_LABEL") : t("WS_VIEW_DETAILS_AND_PAY")}
      />
    );
  };

  return (
    <div className="record-page">
      <WSInfoLabel t={t} />
      <section className="record-page__head">
        <div>
          <h1 className="record-page__title">{t("ACTION_TEST_WNS_MY_BILLS")}</h1>
          <p className="record-page__text">{t("WS_HOME_MY_BILLS_DESC", "See and pay your water bills")}</p>
        </div>
      </section>

      {isLoading && <Loader type="list" />}

      {!isLoading && bills.length === 0 && (
        <EmptyState title={t("CS_BILLS_TEXT_NO_BILLS_FOUND")} text={t("CS_EMPTY_BILLS_HINT", "Your bills will appear here once they are generated.")} />
      )}

      {!isLoading && bills.length > 0 && <div className="record-page__list">{bills.map(renderBill)}</div>}
    </div>
  );
};

export default WNSMyBills;
