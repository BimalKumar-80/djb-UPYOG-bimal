import React, { useEffect } from "react";
import { Loader, HomeIcon } from "@djb25/digit-ui-react-components";
import { useParams, useLocation, Route, Routes } from "react-router-dom";
import { BillList } from "../bills/routes/my-bills/my-bills";
import BillDetails from "./routes/bill-details/bill-details";
import { useTranslation } from "react-i18next";

export const MyBills = ({ stateCode }) => {
  const { t } = useTranslation();
  const { businessService } = useParams();
  const { tenantId: _tenantId, isDisoconnectFlow, workflow } = Digit.Hooks.useQueryParams();

  const { isLoading: storeLoading, data: store } = Digit.Services.useStore({
    stateCode,
    moduleCode: businessService,
    language: Digit.StoreData.getCurrentLanguage(),
  });

  const location = useLocation();

  const tenantId = Digit.UserService.getUser()?.info?.tenantId || location?.state?.tenantId || _tenantId;

  if (!tenantId && !location?.state?.fromSearchResults) {
    navigate(`/digit-ui/user/login`, { replace: true, state: { from: url } });
  }

  const { isLoading, data } = Digit.Hooks.useFetchCitizenBillsForBuissnessService(
    { businessService },
    { refetchOnMount: true, enabled: !location?.state?.fromSearchResults },
  );
  const { isLoading: mdmsLoading, data: mdmsBillingData } = Digit.Hooks.useGetPaymentRulesForBusinessServices(tenantId);

  const billsList = data?.Bill || [];

  const getPaymentRestrictionDetails = () => {
    const payRestrictiondetails = mdmsBillingData?.MdmsRes?.BillingService?.BusinessService;
    let updatedBussinessService =
      (businessService === "WS" || businessService === "SW") && isDisoconnectFlow === "true" ? "DISCONNECT" : businessService;
    if (payRestrictiondetails?.length)
      return (
        payRestrictiondetails.filter((e) => e.code == updatedBussinessService)?.[0] || {
          isAdvanceAllowed: false,
          isVoucherCreationEnabled: true,
          minAmountPayable: 100,
          partPaymentAllowed: false,
        }
      );
    else
      return {
        // isAdvanceAllowed: false,
        // isVoucherCreationEnabled: true,
        // minAmountPayable: 100,
        // partPaymentAllowed: true,
      };
  };

  const getProps = () => ({ billsList, paymentRules: getPaymentRestrictionDetails(), businessService });

  if (mdmsLoading) {
    return <Loader />;
  }

  const isBillDetails = Boolean(businessService && location.pathname.split(`/my-bills/${businessService}/`)[1]);
  const isWns = workflow === "WNS" || businessService?.startsWith("WS") || businessService?.startsWith("SW");
  const breadcrumbs = [
    { path: "/digit-ui/citizen", icon: HomeIcon },
    ...(isWns
      ? [
          { path: "/digit-ui/citizen/ws-home", label: t("ACTION_TEST_WATER_AND_SEWERAGE") || "Water and Sewerage" },
          { path: "/digit-ui/citizen/ws/my-applications", label: t("CS_HOME_MY_APPLICATIONS") || "My Applications" },
        ]
      : []),
    { label: isBillDetails ? t("CS_PAYMENT_BILL_DETAILS") || "Bill Details" : t("CS_PAYMENT_MY_BILLS") || "My Bills" },
  ];

  return (
    <div className="employee-form">
      <div className="employee-form-content">
        <Routes>
          {/* index route = exactly /digit-ui/citizen/payment/my-bills */}
          <Route index element={<BillList billsList={billsList} paymentRules={getPaymentRestrictionDetails()} businessService={businessService} />} />
          <Route path=":consumerCode" element={<BillDetails paymentRules={getPaymentRestrictionDetails()} businessService={businessService} />} />
        </Routes>
      </div>
    </div>
  );
};