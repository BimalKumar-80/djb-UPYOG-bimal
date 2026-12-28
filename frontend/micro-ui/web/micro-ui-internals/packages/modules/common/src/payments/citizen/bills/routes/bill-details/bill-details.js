import { Card, CardSubHeader, Header, KeyNote, Loader, RadioButtons, SubmitBar, TextInput } from "@djb25/digit-ui-react-components";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import ArrearSummary from "./arrear-summary";
import BillSumary from "./bill-summary";
import { stringReplaceAll } from "./utils";
import TimerServices from "../../../timer-Services/timerServices";
import { timerEnabledForBusinessService } from "./utils";

const BillDetails = ({ paymentRules, businessService }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, pathname, search } = useLocation();
  const userInfo = Digit.UserService.getUser();
  let { consumerCode } = useParams();
  const { workflow: wrkflow, tenantId: _tenantId, authorization, ConsumerName } = Digit.Hooks.useQueryParams();
  const [bill, setBill] = useState(state?.bill);
  const tenantId = state?.tenantId || _tenantId || Digit.UserService.getUser().info?.tenantId;
  const propertyId = state?.propertyId;
  const applicationNumber = state?.applicationNumber;
  const [Time, setTime] = useState(0);

  if (wrkflow === "WNS" && consumerCode.includes("?")) consumerCode = consumerCode.substring(0, consumerCode.indexOf("?"));
  const { data, isLoading } = state?.bill
    ? { isLoading: false }
    : Digit.Hooks.useFetchPayment({
      tenantId,
      businessService,
      consumerCode: wrkflow === "WNS" ? stringReplaceAll(consumerCode, "+", "/") : consumerCode,
    });

  let Useruuid = data?.Bill?.[0]?.userId || "";
  let requestCriteria = [
    "/user/_search",
    {},
    { data: { uuid: [Useruuid] } },
    { recordId: Useruuid, plainRequestFields: ["mobileNumber"] },
    {
      enabled: Boolean(Useruuid && userInfo?.access_token && data?.Bill?.[0]?.mobileNumber?.includes("*")),
      cacheTime: 100,
    },
  ];

  const { isLoading: isUserLoading, data: userData, revalidate } = Digit.Hooks.useCustomAPIHook(...requestCriteria);

  const { isLoading: isFSMLoading, isError, error, data: application, error: errorApplication } = Digit.Hooks.fsm.useApplicationDetail(
    t,
    tenantId,
    consumerCode,
    { enabled: pathname.includes("FSM") ? true : false },
    "CITIZEN"
  );

  let { minAmountPayable, isAdvanceAllowed } = paymentRules;
  minAmountPayable = wrkflow === "WNS" ? 100 : minAmountPayable;
  const billDetails = bill?.billDetails?.sort((a, b) => b.fromPeriod - a.fromPeriod)?.[0] || [];
  const Arrears =
    bill?.billDetails
      ?.sort((a, b) => b.fromPeriod - a.fromPeriod)
      ?.reduce((total, current, index) => (index === 0 ? total : total + current.amount), 0) || 0;

  const { key, label } = Digit.Hooks.useApplicationsForBusinessServiceSearch({ businessService }, { enabled: false });
  const isNewConnection =
    businessService?.includes("ONE_TIME_FEE") ||
    bill?.businessService?.includes("ONE_TIME_FEE") ||
    pathname?.includes("ONE_TIME_FEE") ||
    window?.location?.href?.includes("ONE_TIME_FEE") ||
    bill?.billDetails?.[0]?.billAccountDetails?.some((head) => head?.taxHeadCode?.includes("ONE_TIME_FEE"));

  const isMutation =
    businessService?.includes("MUTATION") ||
    bill?.businessService?.includes("MUTATION") ||
    pathname?.includes("MUTATION") ||
    window?.location?.href?.includes("MUTATION");

  const isDisconnection =
    businessService?.includes("DISCONNECTION") ||
    bill?.businessService?.includes("DISCONNECTION") ||
    pathname?.includes("DISCONNECTION") ||
    window?.location?.href?.includes("DISCONNECTION");

  const hideBillingPeriod = isNewConnection || isMutation || isDisconnection;

  const normalizedConsumerCode = stringReplaceAll(consumerCode || "", "+", "/");
  const isApplicationNo =
    normalizedConsumerCode.includes("_AP") ||
    normalizedConsumerCode.includes("_APPLICATION") ||
    normalizedConsumerCode.startsWith("WS_") ||
    normalizedConsumerCode.startsWith("SW_");

  const isWSOrSW =
    !isNewConnection &&
    !isApplicationNo &&
    (businessService === "WS" ||
      businessService === "SW" ||
      ((wrkflow === "WNS" || businessService?.startsWith?.("WS") || businessService?.startsWith?.("SW")) &&
        !businessService?.includes("ONE_TIME_FEE")));

  const serviceType = businessService === "SW" || normalizedConsumerCode?.includes("SW") ? "SEWERAGE" : "WATER";
  const { data: connectionSearchData } = Digit.Hooks.ws.useOldValue(
    {
      tenantId,
      filters: { connectionNumber: normalizedConsumerCode, searchType: "CONNECTION", isConnectionSearch: true },
      businessService: serviceType,
    },
    {
      enabled: isWSOrSW && !!normalizedConsumerCode,
      staleTime: 60000,
    }
  );

  const { data: mutationSearchData } = Digit.Hooks.ws.useOldValue(
    {
      tenantId,
      filters: { applicationNumber: normalizedConsumerCode },
      businessService: serviceType,
    },
    {
      enabled: isMutation && !!normalizedConsumerCode,
      staleTime: 60000,
    }
  );
  const mutationAppObj =
    mutationSearchData?.WaterConnection?.[0] || mutationSearchData?.SewerageConnections?.[0];
  const mutationKNumber =
    state?.connectionNo ||
    bill?.additionalDetails?.connectionNo ||
    mutationAppObj?.connectionNo;

  const stateConnection = state?.connection || state?.applicationData || (state?.status ? state : null);
  const connectionList = connectionSearchData?.WaterConnection || connectionSearchData?.SewerageConnections || [];
  const connectionObj =
    connectionList?.find((c) => c?.connectionNo === normalizedConsumerCode) ||
    connectionList?.[0] ||
    stateConnection;

  const connStatus = String(connectionObj?.status || "").toUpperCase();
  const connAppStatus = String(connectionObj?.applicationStatus || "").toUpperCase();
  const isConnectionActive = Boolean(
    isWSOrSW &&
    connectionObj &&
    (connStatus === "ACTIVE" || connAppStatus === "ACTIVE" || connAppStatus === "CONNECTION_ACTIVATED") &&
    connStatus !== "INACTIVE" &&
    connAppStatus !== "DISCONNECTION_EXECUTED" &&
    connAppStatus !== "CONNECTION_DISCONNECTED"
  );

  const getBillingPeriod = () => {
    const { fromPeriod, toPeriod } = billDetails;
    if (fromPeriod && toPeriod) {
      let from, to;
      if (wrkflow === "mcollect" || wrkflow === "WNS") {
        from =
          new Date(fromPeriod).getDate().toString() +
          " " +
          Digit.Utils.date.monthNames[new Date(fromPeriod).getMonth()]?.toString() +
          " " +
          new Date(fromPeriod).getFullYear().toString();
        to = new Date(toPeriod).getDate() + " " + Digit.Utils.date.monthNames[new Date(toPeriod).getMonth()] + " " + new Date(toPeriod).getFullYear();
        return from + " - " + to;
      }
      from = new Date(billDetails.fromPeriod).getFullYear().toString();
      to = new Date(billDetails.toPeriod).getFullYear().toString();
      if (from === to) {
        if (window.location.href.includes("BPA")) {
          if (new Date(data?.Bill?.[0]?.billDate).getMonth() + 1 < 4) {
            let newfrom = (parseInt(from) - 1).toString();
            return "FY " + newfrom + "-" + to;
          } else {
            let newTo = (parseInt(to) + 1).toString();
            return "FY " + from + "-" + newTo;
          }
        } else return "FY " + from;
      }
      return "FY " + from + "-" + to;
    } else return "N/A";
  };

  const getBillBreakDown = () => billDetails?.billAccountDetails || [];

  const getTotal = () => bill?.totalAmount || 0;
  const getAdvanceAmount = () => application?.pdfData?.advanceAmount;

  const [paymentType, setPaymentType] = useState(t("CS_PAYMENT_FULL_AMOUNT"));
  const [amount, setAmount] = useState(getTotal());
  const [paymentAllowed, setPaymentAllowed] = useState(true);
  const [formError, setError] = useState("");
  const kc = window.keycloak;

  if (authorization === "true" && !kc?.authenticated) {
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = `/digit-ui/user/login?from=${encodeURIComponent(pathname + search)}`;
    window.location.href = `/digit-ui/user/login?from=${encodeURIComponent(pathname + search)}`;
  }
  useEffect(() => {
    window.scroll({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (paymentType == t("CS_PAYMENT_FULL_AMOUNT")) setAmount(getTotal());
  }, [paymentType, bill]);

  useEffect(() => {
    let changeAdvanceAllowed = isAdvanceAllowed;
    if (isAdvanceAllowed && wrkflow === "WNS") changeAdvanceAllowed = false;
    const allowPayment = minAmountPayable && amount >= minAmountPayable && !changeAdvanceAllowed && amount <= getTotal() && !formError;
    if (paymentType != t("CS_PAYMENT_FULL_AMOUNT")) setPaymentAllowed(allowPayment);
    else setPaymentAllowed(true);
  }, [paymentType, amount]);

  useEffect(() => {
    if (
      !isFSMLoading &&
      (application?.pdfData?.applicationStatus === "PENDING_APPL_FEE_PAYMENT_CITIZEN" ||
        application?.pdfData?.applicationStatus === "PENDING_APPL_FEE_PAYMENT")
    ) {
      setPaymentAllowed(true);
      setPaymentType(t("CS_PAYMENT_ADV_COLLECTION"));
    }
  });

  useEffect(() => {
    if (!bill && data) {
      let requiredBill = data.Bill.filter((e) => e.consumerCode == (wrkflow === "WNS" ? stringReplaceAll(consumerCode, "+", "/") : consumerCode))[0];
      setBill(requiredBill);
    }
  }, [isLoading]);

  const onSubmit = () => {
    let paymentAmount =
      paymentType === t("CS_PAYMENT_FULL_AMOUNT")
        ? businessService === "FSM.TRIP_CHARGES"
          ? application?.pdfData?.advanceAmount
          : getTotal()
        : amount || businessService === "FSM.TRIP_CHARGES"
          ? application?.pdfData?.advanceAmount
          : amount;
    if (window.location.href.includes("mcollect")) {
      navigate(`/digit-ui/citizen/payment/collect/${businessService}/${consumerCode}?workflow=mcollect`, {
        state: {
          paymentAmount,
          tenantId: billDetails.tenantId,
        },
      });
    } else if (wrkflow === "WNS") {
      navigate(
        `/digit-ui/citizen/payment/billDetails/${businessService}/${consumerCode}/${paymentAmount}?workflow=WNS&tenantId=${billDetails.tenantId || tenantId}&ConsumerName=${ConsumerName}`,
        {
          state: {
            paymentAmount,
            tenantId: billDetails.tenantId || tenantId,
            name: bill.payerName,
            mobileNumber: bill.mobileNumber && bill.mobileNumber?.includes("*") ? userData?.user?.[0]?.mobileNumber : bill.mobileNumber,
          },
        }
      );
    } else if (businessService === "PT") {
      navigate(`/digit-ui/citizen/payment/billDetails/${businessService}/${consumerCode}/${paymentAmount}`, {
        state: {
          paymentAmount,
          tenantId: billDetails.tenantId || tenantId,
          name: bill.payerName,
          mobileNumber: bill.mobileNumber && bill.mobileNumber?.includes("*") ? userData?.user?.[0]?.mobileNumber : bill.mobileNumber,
        },
      });
    } else if (timerEnabledForBusinessService(businessService)) {
      navigate(`/digit-ui/citizen/payment/collect/${businessService}/${consumerCode}`, {
        state: {
          paymentAmount,
          tenantId: billDetails.tenantId,
          propertyId: propertyId,
          timerValue: state?.timerValue,
          SlotSearchData: state?.SlotSearchData,
        },
      });
    } else {
      navigate(`/digit-ui/citizen/payment/collect/${businessService}/${consumerCode}`, {
        state: { paymentAmount, tenantId: billDetails.tenantId, propertyId: propertyId },
      });
    }
  };

  const onChangeAmount = (value) => {
    setError("");
    if (isNaN(value) || value.includes(".")) {
      setError("AMOUNT_INVALID");
    } else if (!isAdvanceAllowed && value > getTotal()) {
      setError("CS_ADVANCED_PAYMENT_NOT_ALLOWED");
    } else if (value < minAmountPayable) {
      setError("CS_CANT_PAY_BELOW_MIN_AMOUNT");
    }
    setAmount(value);
  };

  if (isLoading || isFSMLoading) return <Loader />;

  return (
    <React.Fragment>
      <Card>
        <div>
          {wrkflow === "WNS" ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginBottom: "20px" }}>
              {isMutation ? (
                <React.Fragment>
                  <KeyNote keyValue={t("SRN No.")} note={normalizedConsumerCode} />
                  <KeyNote keyValue={t("Consumer No. (K No.)")} note={mutationKNumber || t("CS_NA")} />
                </React.Fragment>
              ) : (
                <KeyNote keyValue={t(label)} note={stringReplaceAll(consumerCode, "+", "/")} />
              )}
              {billDetails?.currentBillNo && <KeyNote keyValue={t("CS_BILL_NO")} note={billDetails?.currentBillNo} />}
              {!hideBillingPeriod && <KeyNote keyValue={t("CS_PAYMENT_BILLING_PERIOD")} note={getBillingPeriod()} />}
              <KeyNote keyValue={t("WS_CONSUMER_NAME")} note={ConsumerName} />
            </div>
          ) : (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <KeyNote
                  keyValue={t(businessService == "PT.MUTATION" ? "PDF_STATIC_LABEL_MUATATION_NUMBER_LABEL" : label)}
                  note={consumerCode}
                />
                {timerEnabledForBusinessService(businessService) && (
                  <CardSubHeader
                    style={{
                      textAlign: "right",
                      fontSize: "24px",
                    }}
                  >
                    <TimerServices
                      businessService={businessService}
                      setTime={setTime}
                      timerValues={state?.timerValue}
                      t={t}
                      SlotSearchData={state?.SlotSearchData}
                    />
                  </CardSubHeader>
                )}
              </div>
              {businessService !== "PT.MUTATION" && businessService !== "FSM.TRIP_CHARGES" && !hideBillingPeriod && (
                <KeyNote keyValue={t("CS_PAYMENT_BILLING_PERIOD")} note={getBillingPeriod()} />
              )}
            </div>
          )}
          {businessService === "FSM.TRIP_CHARGES" ? (
            <div>
              <KeyNote keyValue={t("ES_PAYMENT_DETAILS_TOTAL_AMOUNT")} note={application?.pdfData?.totalAmount} />
              <KeyNote keyValue={t("ES_PAYMENT_DETAILS_ADV_AMOUNT")} note={application?.pdfData?.advanceAmount} />
              {application?.pdfData?.applicationStatus !== "PENDING_APPL_FEE_PAYMENT_CITIZEN" ||
                application?.pdfData?.applicationStatus !== "PENDING_APPL_FEE_PAYMENT" ? (
                <KeyNote keyValue={t("FSM_DUE_AMOUNT_TO_BE_PAID")} note={application?.pdfData?.totalAmount - application?.pdfData?.advanceAmount} />
              ) : null}
            </div>
          ) : (
            <BillSumary billAccountDetails={getBillBreakDown()} total={getTotal()} businessService={businessService} arrears={Arrears} />
          )}
         <ArrearSummary bill={bill} businessService={businessService} />
        </div>

        <div className="bill-payment-amount">
          <hr className="underline" />
          <CardSubHeader>{t("CS_COMMON_PAYMENT_AMOUNT")}</CardSubHeader>
          {businessService === "FSM.TRIP_CHARGES" ? null : (
            <RadioButtons
              selectedOption={paymentType}
              onSelect={setPaymentType}
              options={
                paymentRules.partPaymentAllowed &&
                  application?.pdfData?.paymentPreference !== "POST_PAY" &&
                  application?.pdfData?.applicationStatus === "PENDING_APPL_FEE_PAYMENT_CITIZEN"
                  ? [t("CS_PAYMENT_ADV_COLLECTION")]
                  : [t("CS_PAYMENT_FULL_AMOUNT")]
              }
            />
          )}

          <div style={{ position: "relative", marginTop: "16px", marginBottom: "24px" }}>
            <span
              className="payment-amount-front"
              style={{ border: `1px solid ${paymentType === t("CS_PAYMENT_FULL_AMOUNT") ? "#9a9a9a" : "#9a9a9a"}` }}
            >
              ₹
            </span>
            {paymentType !== t("CS_PAYMENT_FULL_AMOUNT") ? (
              businessService === "FSM.TRIP_CHARGES" ? (
                <TextInput className="text-indent-xl" onChange={() => { }} value={getAdvanceAmount()} disable={true} />
              ) : (
                <TextInput className="text-indent-xl" onChange={(e) => onChangeAmount(e.target.value)} value={amount} disable={getTotal() === 0} />
              )
            ) : businessService === "FSM.TRIP_CHARGES" ? (
              <TextInput className="text-indent-xl" value={application?.pdfData?.advanceAmount} onChange={() => { }} disable={true} />
            ) : (
              <TextInput className="text-indent-xl" value={getTotal()} onChange={() => { }} disable={true} />
            )}
            {formError === "CS_CANT_PAY_BELOW_MIN_AMOUNT" ? (
              <span className="card-label-error">
                {t(formError)}: {"₹" + minAmountPayable}
              </span>
            ) : (
              <span className="card-label-error">{t(formError)}</span>
            )}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-start", gap: "12px", flexWrap: "wrap" }}>
            <SubmitBar disabled={!paymentAllowed || getTotal() === 0} onSubmit={onSubmit} label={t("CS_COMMON_PROCEED_TO_PAY")} />
            {isConnectionActive && (
              <SubmitBar
                submit={false}
                style={{ backgroundColor: "transparent", color: "#a82227", border: "1px solid #a82227" }}
                onSubmit={async () => {
                  const sType = serviceType;
                  const bService = sType === "SEWERAGE" ? "SW" : "WS";
                  try {
                    const res = await Digit.PaymentService.searchAmendment(tenantId, { consumerCode: normalizedConsumerCode, businessService: bService });
                    const inWorkflow = res?.Amendments?.find((item) => item?.status === "INWORKFLOW");
                    if (inWorkflow) {
                      navigate(`/digit-ui/citizen/ws/bill-amendment/application-details?applicationNumber=${inWorkflow.amendmentId}`);
                      return;
                    }
                  } catch (e) {
                    console.error("Error checking active amendment", e);
                  }
                  navigate(`/digit-ui/citizen/ws/bill-amendment?connectionNumber=${encodeURIComponent(normalizedConsumerCode)}&tenantId=${tenantId}&service=${sType}`);
                }}
                label={t("WS_BILL_AMENDMENT_BUTTON")}
              />
            )}
          </div>
        </div>
      </Card>
    </React.Fragment>
  );
};

export default BillDetails;
