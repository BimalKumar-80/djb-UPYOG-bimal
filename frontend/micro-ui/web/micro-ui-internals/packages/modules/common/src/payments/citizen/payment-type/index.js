import React, { useEffect, useState } from "react";
import {
  Header,
  Card,
  RadioButtons,
  SubmitBar,
  BackButton,
  CardLabel,
  CardLabelDesc,
  CardSectionHeader,
  InfoBanner,
  Loader,
  Toast,
  CardText,
  CardSubHeader,
} from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { useForm, Controller } from "react-hook-form";
import { useParams, useLocation } from "react-router-dom";
import { stringReplaceAll } from "../bills/routes/bill-details/utils";
import $ from "jquery";
import { makePayment } from "./payGov";
import TimerServices from "../timer-Services/timerServices";
import { timerEnabledForBusinessService } from "../bills/routes/bill-details/utils";

export const SelectPaymentType = (props) => {
  const { state: rawState } = useLocation();
  const state = rawState || {};
  const userInfo = Digit.UserService.getUser();
  const [showToast, setShowToast] = useState(null);
  const { tenantId: __tenantId, authorization, workflow: wrkflow, consumerCode: connectionNo } = Digit.Hooks.useQueryParams();
  const paymentAmount = state?.paymentAmount;
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  // const menu = ["AXIS"];
  let { consumerCode, businessService } = useParams();
  const tenantId = state?.tenantId || __tenantId || Digit.ULBService.getCurrentTenantId();
  const propertyId = state?.propertyId;
  const kc = window.keycloak;
  const stateTenant = Digit.ULBService.getStateId();
  const { control, handleSubmit, setValue, getValues } = useForm();
  const [Time, setTime] = useState(0);
  const { data: menu, isLoading } = Digit.Hooks.useCommonMDMS(stateTenant, "DIGIT-UI", "PaymentGateway");

  useEffect(() => {
    if (menu?.length > 0 && !getValues("paymentType")) {
      setValue("paymentType", menu[0], { shouldValidate: true });
    }
  }, [menu, setValue, getValues]);
  const { data: paymentdetails, isLoading: paymentLoading } = Digit.Hooks.useFetchPayment(
    {
      tenantId: tenantId,
      consumerCode: wrkflow === "WNS" ? connectionNo || stringReplaceAll(decodeURIComponent(consumerCode), "+", "/") : consumerCode,
      businessService,
    },
    {}
  );
  if (window.location.href.includes("ISWSCON") || wrkflow === "WNS") consumerCode = decodeURIComponent(consumerCode);
  if (wrkflow === "WNS") consumerCode = stringReplaceAll(consumerCode, "+", "/");
  useEffect(() => {
    if (paymentdetails?.Bill && paymentdetails.Bill.length == 0) {
      setShowToast({ key: true, label: "CS_BILL_NOT_FOUND" });
    }
  }, [paymentdetails]);
  useEffect(() => {
    try {
      localStorage.setItem("BillPaymentEnabled", "true");
    } catch (e) {
      console.warn("Unable to persist BillPaymentEnabled in localStorage:", e);
    }
  }, []);
  const { name, mobileNumber } = state || {};

  const billDetails = paymentdetails?.Bill?.length ? paymentdetails?.Bill[0] : {};

  const onSubmit = async (d) => {
    const resolvedTenantId = billDetails?.tenantId || tenantId;
    const filterData = {
      Transaction: {
        tenantId: resolvedTenantId,
        txnAmount: paymentAmount || billDetails.totalAmount,
        module: businessService,
        billId: billDetails.id,
        consumerCode: consumerCode,
        productInfo: "Common Payment",
        gateway: d?.paymentType || "AXIS",
        taxAndPayments: [
          {
            billId: billDetails.id,
            amountPaid: paymentAmount || billDetails.totalAmount,
          },
        ],
        user: {
          uuid: userInfo?.info?.uuid || billDetails?.payerId,
          name: name || userInfo?.info?.name || billDetails?.payerName,
          mobileNumber: mobileNumber || userInfo?.info?.mobileNumber || billDetails?.mobileNumber,
          tenantId: resolvedTenantId,
          emailId: userInfo?.info?.emailId || billDetails?.emailId,
          username: userInfo?.info?.userName || billDetails?.userName,
        },
        // success
        callbackUrl:
          window.location.href.includes("mcollect") || wrkflow === "WNS"
            ? `${window.location.protocol}//${window.location.host}/digit-ui/citizen/payment/success/${businessService}/${wrkflow === "WNS" ? encodeURIComponent(consumerCode) : consumerCode}/${tenantId}?workflow=${wrkflow === "WNS" ? wrkflow : "mcollect"}`
            : `${window.location.protocol}//${window.location.host}/digit-ui/citizen/payment/success/${businessService}/${wrkflow === "WNS" ? encodeURIComponent(consumerCode) : consumerCode}/${tenantId}?propertyId=${consumerCode}`,
        additionalDetails: {
          isWhatsapp: false,
        },
      },
    };

    try {
      const data = await Digit.PaymentService.createCitizenReciept(resolvedTenantId, filterData);
      if (data instanceof Error) throw data;

      const redirectUrl = data?.Transaction?.redirectUrl;
      /* Without the address of the gateway there is nowhere to go: stay here and say so */
      if (!redirectUrl) {
        setShowToast({ key: true, label: "CS_PAYMENT_INIT_FAILED" });
        return;
      }

      if (d?.paymentType == "AXIS" || d?.paymentType == "NPCI") {
        window.location = redirectUrl;
      } else if (d?.paymentType == "NTTDATA") {
        let redirect = redirectUrl.split("returnURL=");
        let url = redirect[0].split("?")[1].split("&");
        const options = {
          atomTokenId: url[0].split("=")[1],
          merchId: url[1].split("=")[1],
          custEmail: "sriranjan.srivastava@owc.com",
          custMobile: url[3].split("=")[1],
          returnUrl: redirect[1],
        };
        let atom = new AtomPaynetz(options, "uat");
      } else {
        // new payment gatewayfor UPYOG pay
        try {
          const gatewayParam = redirectUrl
            ?.split("?")
            ?.slice(1)
            ?.join("?")
            ?.split("&")
            ?.reduce((curr, acc) => {
              var d = acc.split("=");
              curr[d[0]] = d[1];
              return curr;
            }, {});

          if (!gatewayParam?.txURL) {
            if (redirectUrl) {
              window.location.href = redirectUrl;
            } else {
              setShowToast({ key: true, label: "CS_PAYMENT_INIT_FAILED" });
            }
            return;
          }

          var newForm = $("<form>", {
            action: gatewayParam.txURL,
            method: "POST",
            target: "_top",
          });
          const orderForNDSLPaymentSite = [
            "checksum",
            "messageType",
            "merchantId",
            "serviceId",
            "orderId",
            "customerId",
            "transactionAmount",
            "currencyCode",
            "requestDateTime",
            "successUrl",
            "failUrl",
            "additionalField1",
            "additionalField2",
            "additionalField3",
            "additionalField4",
            "additionalField5",
          ];

          // override default date for UPYOG Custom pay
          gatewayParam["requestDateTime"] = gatewayParam["requestDateTime"]?.split(new Date().getFullYear()).join(`${new Date().getFullYear()} `);

          gatewayParam["successUrl"] = redirectUrl?.split("successUrl=")?.[1]?.split("eg_pg_txnid=")?.[0] + "eg_pg_txnid=" + gatewayParam?.orderId;
          gatewayParam["failUrl"] = redirectUrl?.split("failUrl=")?.[1]?.split("eg_pg_txnid=")?.[0] + "eg_pg_txnid=" + gatewayParam?.orderId;
          // gatewayParam["successUrl"]= data?.Transaction?.callbackUrl;
          // gatewayParam["failUrl"]= data?.Transaction?.callbackUrl;

          // var formdata = new FormData();

          for (var key of orderForNDSLPaymentSite) {
            // formdata.append(key,gatewayParam[key]);

            newForm.append(
              $("<input>", {
                name: key,
                value: gatewayParam[key],
                // type: "hidden",
              })
            );
          }
          $(document.body).append(newForm);
          newForm.submit();

          makePayment(gatewayParam.txURL, newForm);
        } catch (e) {
          console.log("Error in payment redirect ", e);
          //window.location = redirectionUrl;
        }
      }
      // window.location = redirectUrl;
    } catch (error) {
      let messageToShow = "CS_PAYMENT_UNKNOWN_ERROR_ON_SERVER";
      if (error.response?.data?.Errors?.[0]) {
        const { code, message } = error.response?.data?.Errors?.[0];
        messageToShow = code;
      }
      setShowToast({ key: true, label: t(messageToShow) });
    }
  };

  if (authorization === "true" && !kc.authenticated) {
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = `/digit-ui/user/login?from=${encodeURIComponent(pathname + search)}`;
  }

  if (isLoading || paymentLoading) {
    return <Loader />;
  }

  return (
    <React.Fragment>
      {/* <BackButton>{t("CS_COMMON_BACK")}</BackButton> */}
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* <Header>{t("PAYMENT_CS_HEADER")}</Header> */}
        <Card>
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
          <div className="payment-amount-info">
            <CardLabel className="dark">{t("PAYMENT_CS_TOTAL_AMOUNT_DUE")}</CardLabel>
            <CardSectionHeader>
              {" "}
              ₹ {Number(paymentAmount ?? billDetails?.totalAmount ?? 0).toFixed(2)}
            </CardSectionHeader>
          </div>
          <CardLabel>{t("PAYMENT_CS_SELECT_METHOD")}</CardLabel>
          {menu?.length > 0 && (
            <Controller
              name="paymentType"
              defaultValue={menu[0]}
              control={control}
              render={({ field }) => <RadioButtons selectedOption={field.value} options={menu} onSelect={field.onChange} />}
            />
          )}
          {!showToast && (
            <div style={{ marginTop: "10px" }}>
              <SubmitBar
                label={t("PAYMENT_CS_BUTTON_LABEL")}
                submit={true}
                disabled={timerEnabledForBusinessService(businessService) ? Time === 0 : null}
              />
            </div>
          )}
        </Card>
      </form>
      <InfoBanner label={t("CS_COMMON_INFO")} text={t("CS_PAYMENT_REDIRECT_NOTICE")} />
      {showToast && (
        <Toast
          error={showToast.key}
          label={t(showToast.label)}
          onClose={() => {
            setShowToast(null);
          }}
        />
      )}
    </React.Fragment>
  );
};
