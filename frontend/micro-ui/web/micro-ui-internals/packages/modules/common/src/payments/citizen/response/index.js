import { Banner, Card, CardHeader, CardText, Loader, Row, StatusTable, SubmitBar, DownloadPrefixIcon, ModuleHeader, ArrowLeft, HomeIcon, AppContainer } from "@djb25/digit-ui-react-components";
import React, { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

export const SuccessfulPayment = (props) => {
  const { t } = useTranslation();
  const params = new URLSearchParams(window.location.search);
  const hasTxnId = params.get("eg_pg_txnid");
  const { businessService } = useParams();
  const isWns = params.get("workflow") === "WNS" || businessService?.startsWith("WS") || businessService?.startsWith("SW");
  if (localStorage.getItem("BillPaymentEnabled") !== "true" && !hasTxnId) {
    window.history.forward();
    return null;
  }
  const breadcrumbs = [
    { path: "/digit-ui/citizen", icon: HomeIcon },
    ...(isWns
      ? [
        { path: "/digit-ui/citizen/ws-home", label: t("ACTION_TEST_WATER_AND_SEWERAGE") || "Water and Sewerage" },
        { path: "/digit-ui/citizen/ws/my-applications", label: t("CS_HOME_MY_APPLICATIONS") || "My Applications" },
        { label: t("CS_PAYMENT_BILL_DETAILS") || "Bill Details" },
        { label: t("PAYMENT_CS_PAYERS_DETAILS") || "Payers Details" },
        { label: t("CS_COMMON_PAYMENT") || "Payment" },
      ]
      : []),
    { label: t("CS_PAYMENT_SUCCESSFUL") || "Payment Successful" },
  ];
  return (
    <AppContainer>
      <div className="ground-container employee-app-container form-container">
        <ModuleHeader
          leftContent={
            <React.Fragment>
              <ArrowLeft className="icon" />
              {t("CS_COMMON_BACK")}
            </React.Fragment>
          }
          onLeftClick={() => window.history.back()}
          breadcrumbs={breadcrumbs}
        />
        <div className="employee-form">
          <div className="employee-form-content">
            <WrapPaymentComponent {...props} />
          </div>
        </div>
      </div>
    </AppContainer>
  );
};

const PaymentBeingConfirmed = ({ transactionId, onCheckAgain, checking }) => {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>{t("CS_PAYMENT_BEING_CONFIRMED", "Your payment is being confirmed")}</CardHeader>
      <CardText>
        {t(
          "CS_PAYMENT_BEING_CONFIRMED_MESSAGE",
          "We are waiting for the bank. Please do not pay again. The receipt appears here once the payment is confirmed."
        )}
      </CardText>
      <CardText>
        {t("CS_PAYMENT_TRANSANCTION_ID")}: <strong>{transactionId}</strong>
      </CardText>
      <SubmitBar
        label={checking ? t("CS_PAYMENT_CHECKING", "Checking...") : t("CS_PAYMENT_CHECK_AGAIN", "Check again")}
        disabled={checking}
        onSubmit={onCheckAgain}
      />
      <div className="link" style={{ marginTop: "8px" }}>
        <Link to="/digit-ui/citizen">{t("CORE_COMMON_GO_TO_HOME")}</Link>
      </div>
    </Card>
  );
};

export const convertEpochToDate = (dateEpoch) => {
  // Returning NA in else case because new Date(null) returns Current date from calender
  if (dateEpoch) {
    const dateFromApi = new Date(dateEpoch);
    let month = dateFromApi.getMonth() + 1;
    let day = dateFromApi.getDate();
    let year = dateFromApi.getFullYear();
    month = (month > 9 ? "" : "0") + month;
    day = (day > 9 ? "" : "0") + day;
    return `${day}/${month}/${year}`;
  } else {
    return "NA";
  }
};
const WrapPaymentComponent = (props) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { eg_pg_txnid: egId, workflow: workflw, propertyId } = Digit.Hooks.useQueryParams();
  const [printing, setPrinting] = useState(false);
  const [allowFetchBill, setallowFetchBill] = useState(false);
  const { businessService: business_service, consumerCode: paramConsumerCode, tenantId: paramTenantId, "*": splat } = useParams();
  const splatParts = splat ? splat.split("/").filter(Boolean) : [];
  const tenantId = paramTenantId || (splatParts.length >= 2 ? splatParts[splatParts.length - 1] : undefined);
  const consumerCode = paramConsumerCode || (splatParts.length >= 2 ? splatParts.slice(0, -1).join("/") : splatParts[0]);

  // Memoize payment update parameters to prevent unnecessary re-renders
  const paymentUpdateParams = useMemo(() => ({ egId, tenantId }), [egId, tenantId]);

  // Memoize business service to keep it stable
  const memoizedBusinessService = useMemo(() => business_service, [business_service]);

  // Memoize payment update options to prevent unnecessary re-renders
  const paymentUpdateOptions = useMemo(
    () => ({
      retry: (failureCount, error) => error?.response?.status === 401 && failureCount < 3,
      retryDelay: 1000,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      enabled: !!egId, // Only run hook when egId is present
    }),
    [egId],
  );

  const {
    data: bpaData = {},
    isLoading: isBpaSearchLoading,
    isSuccess: isBpaSuccess,
    error: bpaerror,
  } = Digit.Hooks.obps.useOBPSSearch(
    "",
    {},
    tenantId,
    { applicationNo: consumerCode },
    {},
    { enabled: window.location.href.includes("bpa") || window.location.href.includes("BPA") },
  );

  const { isLoading, data, isError, refetch, isFetching } = Digit.Hooks.usePaymentUpdate(
    paymentUpdateParams,
    memoizedBusinessService,
    paymentUpdateOptions
  );
  console.log("API Call - egId:", egId, "data:", data, "isLoading:", isLoading);

  const { label } = Digit.Hooks.useApplicationsForBusinessServiceSearch({ businessService: business_service }, { enabled: false });

  // const { data: demand } = Digit.Hooks.useDemandSearch(
  //   { consumerCode, businessService: business_service },
  //   { enabled: !isLoading, retry: false, staleTime: Infinity, refetchOnWindowFocus: false }
  // );

  // const { data: billData, isLoading: isBillDataLoading } = Digit.Hooks.useFetchPayment(
  //   { tenantId, consumerCode, businessService: business_service },
  //   { enabled: allowFetchBill, retry: false, staleTime: Infinity, refetchOnWindowFocus: false }
  // );
  const mutation = Digit.Hooks.chb.useChbCreateAPI(tenantId, false);
  const payments = data?.payments;
  const paymentData = payments?.Payments?.[0];
  const isNewConnection =
    business_service?.includes("ONE_TIME_FEE") ||
    paymentData?.paymentDetails?.[0]?.bill?.businessService?.includes("ONE_TIME_FEE") ||
    window?.location?.href?.includes("ONE_TIME_FEE") ||
    consumerCode?.includes("WS_AP") ||
    consumerCode?.includes("SW_AP");
  const isMutation =
    business_service?.includes("MUTATION") ||
    paymentData?.paymentDetails?.[0]?.bill?.businessService?.includes("MUTATION") ||
    window?.location?.href?.includes("MUTATION");
  const decodedConsumerCode = decodeURIComponent(consumerCode || "");
  const mutationAppNo = data?.applicationNo || decodedConsumerCode;
  const mutationServiceType =
    business_service?.startsWith("SW") || mutationAppNo?.startsWith("SW") ? "SEWERAGE" : "WATER";
  const { data: mutationSearchData } = Digit.Hooks.ws.useOldValue(
    {
      tenantId,
      filters: { applicationNumber: mutationAppNo },
      businessService: mutationServiceType,
    },
    {
      enabled: Boolean(isMutation && mutationAppNo),
      staleTime: 60000,
    }
  );
  const mutationAppObj =
    mutationSearchData?.WaterConnection?.[0] || mutationSearchData?.SewerageConnections?.[0];
  const isDisconnection =
    business_service?.includes("DISCONNECTION") ||
    paymentData?.paymentDetails?.[0]?.bill?.businessService?.includes("DISCONNECTION") ||
    window?.location?.href?.includes("DISCONNECTION");
  const hideBillingPeriod = isNewConnection || isMutation || isDisconnection;
  const newTenantId = (business_service?.includes("WS.ONE_TIME_FEE") || business_service?.includes("SW.ONE_TIME_FEE") || isNewConnection) ? Digit.ULBService.getStateId() : tenantId;
  const { data: reciept_data, isLoading: recieptDataLoading } = Digit.Hooks.useRecieptSearch(
    {
      tenantId,
      businessService: business_service,
      receiptNumbers: paymentData?.paymentDetails?.[0]?.receiptNumber,
    },
    {
      retry: false,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      select: (dat) => {
        return dat.Payments[0];
      },
      enabled: allowFetchBill,
    }
  );

  const { data: generatePdfKey } = Digit.Hooks.useCommonMDMS(newTenantId, "common-masters", "ReceiptKey", {
    select: (data) =>
      data["common-masters"]?.uiCommonPay?.filter(({ code }) => business_service?.includes(code))[0]?.receiptKey || "consolidatedreceipt",
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    return () => {
      try {
        localStorage.setItem("BillPaymentEnabled", "false");
      } catch (e) {
        console.warn("Unable to persist BillPaymentEnabled in localStorage:", e);
      }
      queryClient.clear();
    };
  }, []);

  useEffect(() => {
    if (data && data.txnStatus && data.txnStatus !== "FAILURE" && !data.beingConfirmed) {
      setallowFetchBill(true);
    }
  }, [data]);

  if (isLoading || recieptDataLoading) {
    return <Loader />;
  }

  const applicationNo = data?.applicationNo;

  const isMobile = window.Digit.Utils.browser.isMobile();

  // Before the check for errors: a failed "Check again" does not mean that the payment failed
  if (data?.beingConfirmed) {
    return <PaymentBeingConfirmed transactionId={egId} onCheckAgain={() => refetch()} checking={isFetching} />;
  }

  if (isError || !payments || !payments.Payments || payments.Payments.length === 0 || data.txnStatus === "FAILURE") {
    return (
      <Card>
        <Banner
          message={t("CITIZEN_FAILURE_COMMON_PAYMENT_MESSAGE")}
          info={t("CS_PAYMENT_TRANSANCTION_ID")}
          applicationNumber={egId}
          successful={false}
        />
        <CardText>{t("CS_PAYMENT_FAILURE_MESSAGE")}</CardText>
        {!business_service?.includes("PT") && !business_service?.includes("TL") ? (
          <Link to={`/digit-ui/citizen`}>
            <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
          </Link>
        ) : (
          <React.Fragment>
            <Link to={(applicationNo && `/digit-ui/citizen/payment/my-bills/${business_service}/${applicationNo}`) || "/digit-ui/citizen"}>
              <SubmitBar label={t("CS_PAYMENT_TRY_AGAIN")} />
            </Link>
            {/* {business_service?.includes("PT") &&<div className="custom-style"><Link to={`/digit-ui/citizen/feedback?redirectedFrom=${"digit-ui/citizen/payment/success"}&propertyId=${consumerCode? consumerCode : ""}&acknowldgementNumber=${egId ? egId : ""}&tenantId=${tenantId}&creationReason=${business_service?.split(".")?.[1]}`}>
              <SubmitBar label={t("CS_REVIEW_AND_FEEDBACK")} />
            </Link></div>} */}
            <div className="link" style={isMobile ? { marginTop: "8px", width: "100%", textAlign: "center" } : { marginTop: "8px" }}>
              <Link to={`/digit-ui/citizen`}>{t("CORE_COMMON_GO_TO_HOME")}</Link>
              <Link to={`/digit-ui/citizen`}>{t("CORE_COMMON_GO_TO_HOME")}</Link>
            </div>
          </React.Fragment>
        )}
      </Card>
    );
  }

  const amount = reciept_data?.paymentDetails?.[0]?.totalAmountPaid;
  const transactionDate = paymentData?.transactionDate;
  const printCertificate = async () => {
    //const tenantId = Digit.ULBService.getCurrentTenantId();
    const state = tenantId;
    const applicationDetails = await Digit.TLService.search({ applicationNumber: consumerCode, tenantId });
    const generatePdfKeyForTL = "tlcertificate";

    if (applicationDetails) {
      let response = await Digit.PaymentService.generatePdf(state, { Licenses: applicationDetails?.Licenses }, generatePdfKeyForTL);
      const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: response.filestoreIds[0] });
      window.open(fileStore[response.filestoreIds[0]], "_blank");
    }
  };

  const printReciept = async () => {
    let generatePdfKeyForWs = "ws-onetime-receipt";
    if (printing) return;
    setPrinting(true);
    let paymentArray = [];
    const tenantId = paymentData?.tenantId;
    const state = Digit.ULBService.getStateId();
    let response = { filestoreIds: [payments.Payments[0]?.fileStoreId] };
    if (!paymentData?.fileStoreId) {
      let assessmentYear = "", assessmentYearForReceipt = "";
      let count = 0;
      let toDate, fromDate;
      if (payments?.Payments?.[0]?.paymentDetails?.[0].businessService == "PT" || payments?.Payments?.[0].paymentDetails[0].businessService == "PT.MUTATION") {

        payments.Payments[0].paymentDetails[0].bill.billDetails.map(element => {

          if (element.amount > 0 || element.amountPaid > 0) {
            count = count + 1;
            toDate = convertEpochToDate(element.toPeriod).split("/")[2];
            fromDate = convertEpochToDate(element.fromPeriod).split("/")[2];
            assessmentYear = assessmentYear == "" ? fromDate + "-" + toDate + "(Rs." + element.amountPaid + ")" : assessmentYear + "," + fromDate + "-" + toDate + "(Rs." + element.amountPaid + ")";
            assessmentYearForReceipt = fromDate + "-" + toDate;
          }

        });

        if (count == 0) {
          let toDate = convertEpochToDate(payments.Payments[0].paymentDetails[0].bill.billDetails[0].toPeriod).split("/")[2];
          let fromDate = convertEpochToDate(payments.Payments[0].paymentDetails[0].bill.billDetails[0].fromPeriod).split("/")[2];
          assessmentYear = assessmentYear == "" ? fromDate + "-" + toDate : assessmentYear + "," + fromDate + "-" + toDate;
          assessmentYearForReceipt = fromDate + "-" + toDate;
        }



        const details = {
          "assessmentYears": assessmentYear,
          "arrearCode": ""
        }


        payments.Payments[0].paymentDetails[0].additionalDetails = details;
        printRecieptNew(payments)
      }
      else {
        let details

        let businessServ = payments.Payments[0].paymentDetails[0].businessService;
        if (payments.Payments[0].paymentDetails[0].businessService == "BPAREG") {
          details = {
            ...payments.Payments[0].additionalDetails,
            "stakeholderType": "Application"
          }
        }
        payments.Payments[0].additionalDetails = details;
        paymentArray[0] = payments.Payments[0]
        console.log("generatedpdfkey", generatePdfKey)
        if (business_service?.includes("WS") || business_service?.includes("SW")) {
          response = await Digit.PaymentService.generatePdf(state, { Payments: [{ ...paymentData }] }, generatePdfKeyForWs);
          if (!response?.filestoreIds?.[0] && !response?.fileStoreIds?.[0]) {
            response = await Digit.PaymentService.generatePdf(state, { Payments: [{ ...paymentData }] }, generatePdfKey);
          }
        }
        else if (businessServ.includes("BPA")) {
          let queryObj = { applicationNo: payments.Payments[0].paymentDetails[0]?.bill?.consumerCode };
          let bpaResponse = await Digit.OBPSService.BPASearch(payments.Payments[0].tenantId, queryObj);
          const formattedStakeholderType = bpaResponse?.BPA[0]?.additionalDetails?.typeOfArchitect
          const updatedpayments = {
            ...paymentData,

            paymentDetails: [
              {
                ...paymentData.paymentDetails?.[0],
                additionalDetails: {
                  ...paymentData.paymentDetails[0].additionalDetails,
                  "propertyID": bpaResponse?.BPA[0]?.additionalDetails?.propertyID,
                  "stakeholderType": formattedStakeholderType.charAt(0).toUpperCase() + formattedStakeholderType.slice(1).toLowerCase()
                },
              },
            ],

          }
          response = await Digit.PaymentService.generatePdf(state, { Payments: [{ ...updatedpayments }] }, generatePdfKey);
        }
        else {
          response = await Digit.PaymentService.generatePdf(state, { Payments: [{ ...paymentData }] }, generatePdfKey);
        }

      }
    }
    const fileStoreId = response?.filestoreIds?.[0] || response?.fileStoreIds?.[0];
    if (fileStoreId) {
      const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: fileStoreId });
      if (fileStore && fileStore[fileStoreId]) {
        window.open(fileStore[fileStoreId], "_blank");
      }
    } else {
      console.error("PDF generation failed to return a filestoreId", response);
    }
    setPrinting(false);
  };

  const convertDateToEpoch = (dateString, dayStartOrEnd = "dayend") => {
    //example input format : "2018-10-02"
    try {
      const parts = dateString.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
      const DateObj = new Date(Date.UTC(parts[1], parts[2] - 1, parts[3]));
      DateObj.setMinutes(DateObj.getMinutes() + DateObj.getTimezoneOffset());
      if (dayStartOrEnd === "dayend") {
        DateObj.setHours(DateObj.getHours() + 24);
        DateObj.setSeconds(DateObj.getSeconds() - 1);
      }
      return DateObj.getTime();
    } catch (e) {
      return dateString;
    }
  };

  const printPdf = (blob) => {
    const fileURL = URL.createObjectURL(blob);
    var myWindow = window.open(fileURL);
    if (myWindow != undefined) {
      myWindow.addEventListener("load", (event) => {
        myWindow.focus();
        myWindow.print();
      });
    }
  };

  const downloadPdf = (blob, fileName) => {
    if (window.mSewaApp && window.mSewaApp.isMsewaApp() && window.mSewaApp.downloadBase64File) {
      var reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = function () {
        var base64data = reader.result;
        mSewaApp.downloadBase64File(base64data, fileName);
      };
    } else {
      const link = document.createElement("a");
      // create a blobURI pointing to our Blob
      link.href = URL.createObjectURL(blob);
      link.download = fileName;
      // some browser needs the anchor to be in the doc
      document.body.append(link);
      link.click();
      link.remove();
      // in case the Blob uses a lot of memory
      setTimeout(() => URL.revokeObjectURL(link.href), 7000);
    }
  };

  const getPermitOccupancyOrderSearch = async (order, mode = "download") => {
    let queryObj = { applicationNo: bpaData?.[0]?.applicationNo };
    let bpaResponse = await Digit.OBPSService.BPASearch(bpaData?.[0]?.tenantId, queryObj);
    const edcrResponse = await Digit.OBPSService.scrutinyDetails(bpaData?.[0]?.tenantId, { edcrNumber: bpaData?.[0]?.edcrNumber });
    let bpaDataDetails = bpaResponse?.BPA?.[0], edcrData = edcrResponse?.edcrDetail?.[0];
    let currentDate = new Date();
    bpaDataDetails.additionalDetails.runDate = convertDateToEpoch(
      currentDate.getFullYear() + "-" + (currentDate.getMonth() + 1) + "-" + currentDate.getDate()
    );
    let reqData = { ...bpaDataDetails, edcrDetail: [{ ...edcrData }] };
    console.log("reqData", reqData)
    let response = await Digit.PaymentService.generatePdf(bpaDataDetails?.tenantId, { Bpa: [reqData] }, order);
    const fileStore = await Digit.PaymentService.printReciept(bpaDataDetails?.tenantId, { fileStoreIds: response.filestoreIds[0] });
    window.open(fileStore[response?.filestoreIds[0]], "_blank");

    reqData["applicationType"] = bpaDataDetails?.additionalDetails?.applicationType;
    let edcrresponse = await Digit.OBPSService.edcr_report_download({ BPA: { ...reqData } });
    const responseStatus = parseInt(edcrresponse.status, 10);
    if (responseStatus === 201 || responseStatus === 200) {
      mode == "print"
        ? printPdf(new Blob([edcrresponse.data], { type: "application/pdf" }))
        : downloadPdf(new Blob([edcrresponse.data], { type: "application/pdf" }), `edcrReport.pdf`);
    }
  };

  const getBillingPeriod = (billDetails) => {
    const { taxPeriodFrom, taxPeriodTo, fromPeriod, toPeriod } = billDetails || {};
    if (taxPeriodFrom && taxPeriodTo) {
      let from = new Date(taxPeriodFrom).getFullYear().toString();
      let to = new Date(taxPeriodTo).getFullYear().toString();
      return "FY " + from + "-" + to;
    } else if (fromPeriod && toPeriod) {
      if (workflw === "mcollect") {
        let from =
          new Date(fromPeriod).getDate().toString() +
          " " +
          Digit.Utils.date.monthNames[new Date(fromPeriod).getMonth()].toString() +
          " " +
          new Date(fromPeriod).getFullYear().toString();
        let to =
          new Date(toPeriod).getDate() +
          " " +
          Digit.Utils.date.monthNames[new Date(toPeriod).getMonth()] +
          " " +
          new Date(toPeriod).getFullYear();
        return from + " - " + to;
      }
      else if (workflw === "WNS") {
        let from =
          new Date(fromPeriod).getDate().toString() +
          "/" +
          (new Date(fromPeriod).getMonth() + 1).toString() +
          "/" +
          new Date(fromPeriod).getFullYear().toString();
        let to =
          new Date(toPeriod).getDate() +
          "/" +
          (new Date(toPeriod).getMonth() + 1) +
          "/" +
          new Date(toPeriod).getFullYear();
        return from + " - " + to;
      }
      let from = new Date(fromPeriod).getFullYear().toString();
      let to = new Date(toPeriod).getFullYear().toString();
      return "FY " + from + "-" + to;
    } else return "N/A";
  };

  let bannerText;
  if (workflw) {
    bannerText = `CITIZEN_SUCCESS_UC_PAYMENT_MESSAGE`;
  } else {
    if (paymentData?.paymentDetails?.[0]?.businessService && paymentData?.paymentDetails?.[0]?.businessService?.includes("BPA")) {
      let nameOfAchitect = sessionStorage.getItem("BPA_ARCHITECT_NAME");
      let parsedArchitectName = nameOfAchitect ? JSON.parse(nameOfAchitect) : "ARCHITECT";
      bannerText = `CITIZEN_SUCCESS_${paymentData?.paymentDetails[0]?.businessService.replace(/\./g, "_")}_${parsedArchitectName}_PAYMENT_MESSAGE`;
    } else if (business_service?.includes("WS") || business_service?.includes("SW")) {
      bannerText = t(`CITIZEN_SUCCESS_${paymentData?.paymentDetails[0].businessService.replace(/\./g, "_")}_WS_PAYMENT_MESSAGE`);
    } else {
      bannerText = paymentData?.paymentDetails[0]?.businessService ? `CITIZEN_SUCCESS_${paymentData?.paymentDetails[0]?.businessService.replace(/\./g, "_")}_PAYMENT_MESSAGE` : t("CITIZEN_SUCCESS_UC_PAYMENT_MESSAGE");
    }
  }

  // https://dev.digit.org/collection-services/payments/FSM.TRIP_CHARGES/_search?tenantId=pb.amritsar&consumerCodes=107-FSM-2021-02-18-063433

  // if (billDataLoading) return <Loader />;

  const rowContainerStyle = {
    padding: "4px 0px",
    justifyContent: "space-between",
  };

  const printPermissionLetter = async () => {
    //const tenantId = Digit.ULBService.getCurrentTenantId();
    const applicationDetails = await Digit.CHBServices.search({
      tenantId,
      filters: { bookingNo: consumerCode }
    });
    let fileStoreId = applicationDetails?.hallsBookingApplication?.[0]?.permissionLetterFilestoreId;
    const generatePdfKeyForTL = "chbpermissionletter";
    if (!fileStoreId) {
      const response = await Digit.PaymentService.generatePdf(tenantId, { hallsBookingApplication: [applicationDetails?.hallsBookingApplication[0]] }, generatePdfKeyForTL);
      const updatedApplication = {
        ...applicationDetails?.hallsBookingApplication[0],
        permissionLetterFilestoreId: response?.filestoreIds[0]
      };
      await mutation.mutateAsync({
        hallsBookingApplication: updatedApplication
      });
      fileStoreId = response?.filestoreIds[0];
    }
    const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: fileStoreId });
    window.open(fileStore[fileStoreId], "_blank");
  };
  //for downloading permission letter and receipt
  const printADSPermissionLetter = async () => {
    //const tenantId = Digit.ULBService.getCurrentTenantId();
    const applicationDetails = await Digit.ADSServices.search({
      tenantId,
      filters: { bookingNo: consumerCode }
    });
    let fileStoreId = applicationDetails?.bookingApplication?.[0]?.permissionLetterFilestoreId;
    const generatePdfKeyForTL = "advpermissionletter";
    if (!fileStoreId) {
      const response = await Digit.PaymentService.generatePdf(tenantId, { bookingApplication: [applicationDetails?.bookingApplication[0]] }, generatePdfKeyForTL);
      const updatedApplication = {
        ...applicationDetails?.bookingApplication[0],
        permissionLetterFilestoreId: response?.filestoreIds[0]
      };
      await AdvertisementCreateApi.mutateAsync({
        bookingApplication: updatedApplication
      });
      fileStoreId = response?.filestoreIds[0];
    }
    const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: fileStoreId });
    window.open(fileStore[fileStoreId], "_blank");
  };

  const svCertificate = async () => {
    //const tenantId = Digit.ULBService.getCurrentTenantId();
    const state = tenantId;
    const applicationDetails = await Digit.SVService.search({ tenantId, filters: { applicationNumber: consumerCode, isDraftApplication: false } });
    const generatePdfKeyForTL = "svcertificate";

    if (applicationDetails) {
      let response = await Digit.PaymentService.generatePdf(state, { SVDetail: [applicationDetails?.SVDetail?.[0]] }, generatePdfKeyForTL);
      const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: response.filestoreIds[0] });
      window.open(fileStore[response.filestoreIds[0]], "_blank");
    }
  };

  const petCertificate = async () => {
    //const tenantId = Digit.ULBService.getCurrentTenantId();
    const state = tenantId;
    const applicationDetails = await Digit.PTRService.search({ tenantId, filters: { applicationNumber: consumerCode } });
    const generatePdfKeyForTL = "petservicecertificate";

    if (applicationDetails) {
      let response = await Digit.PaymentService.generatePdf(state, { PetRegistrationApplications: [applicationDetails?.PetRegistrationApplications?.[0]] }, generatePdfKeyForTL);
      const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: response.filestoreIds[0] });
      window.open(fileStore[response.filestoreIds[0]], "_blank");
    }
  };

  const svIdCard = async () => {
    //const tenantId = Digit.ULBService.getCurrentTenantId();
    const state = tenantId;
    const applicationDetails = await Digit.SVService.search({ tenantId, filters: { applicationNumber: consumerCode, isDraftApplication: false } });
    const generatePdfKeyForTL = "svidentitycard";

    if (applicationDetails) {
      let response = await Digit.PaymentService.generatePdf(state, { SVDetail: [applicationDetails?.SVDetail?.[0]] }, generatePdfKeyForTL);
      const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: response.filestoreIds[0] });
      window.open(fileStore[response.filestoreIds[0]], "_blank");
    }
  };

  const printADSReceipt = async () => {
    const applicationDetails = await Digit.ADSServices.search({ tenantId, filters: { bookingNo: consumerCode } });
    let fileStoreId = applicationDetails?.bookingApplication?.[0]?.paymentReceiptFilestoreId;
    if (!fileStoreId) {
      let response = { filestoreIds: [payments?.fileStoreId] };
      response = await Digit.PaymentService.generatePdf(tenantId, { Payments: [{ ...paymentData }] }, "advservice-receipt");
      const updatedApplication = {
        ...applicationDetails?.bookingApplication[0],
        paymentReceiptFilestoreId: response?.filestoreIds[0]
      };
      await AdvertisementCreateApi.mutateAsync({
        bookingApplication: updatedApplication
      });
      fileStoreId = response?.filestoreIds[0];
    }
    const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: fileStoreId });
    window.open(fileStore[fileStoreId], "_blank");
  }


  const printCHBReceipt = async () => {
    const applicationDetails = await Digit.CHBServices.search({ tenantId, filters: { bookingNo: consumerCode } });
    let fileStoreId = applicationDetails?.hallsBookingApplication?.[0]?.paymentReceiptFilestoreId;
    if (!fileStoreId) {
      let response = { filestoreIds: [payments?.fileStoreId] };
      response = await Digit.PaymentService.generatePdf(tenantId, { Payments: [{ ...paymentData }] }, "chbservice-receipt");
      const updatedApplication = {
        ...applicationDetails?.hallsBookingApplication[0],
        paymentReceiptFilestoreId: response?.filestoreIds[0]
      };
      await mutation.mutateAsync({
        hallsBookingApplication: updatedApplication
      });
      fileStoreId = response?.filestoreIds[0];
    }
    const fileStore = await Digit.PaymentService.printReciept(tenantId, { fileStoreIds: fileStoreId });
    window.open(fileStore[fileStoreId], "_blank");
  }






  //New Payment Reciept For PT module with year bifurcations

  const printRecieptNew = async (payment) => {
    console.log("paymentpayment", payment, payment.Payments[0].paymentDetails[0].receiptNumber, payment.Payments[0])
    const tenantId = Digit.ULBService.getCurrentTenantId();
    const state = Digit.ULBService.getStateId();
    let paymentArray = [];
    let payments
    if (payment.Payments[0].paymentDetails[0].businessService == "PT.MUTATION") {
      payments = await Digit.PaymentService.getReciept(tenantId, "PT.MUTATION", { receiptNumbers: payment.Payments[0].paymentDetails[0].receiptNumber });
    }
    else {
      payments = await Digit.PaymentService.getReciept(tenantId, "PT", { receiptNumbers: payment.Payments[0].paymentDetails[0].receiptNumber });
    }

    let response = { filestoreIds: [payments.Payments[0]?.fileStoreId] };
    if (true) {
      let assessmentYear = "", assessmentYearForReceipt = "";
      let count = 0;
      let toDate, fromDate;
      if (payments.Payments[0].paymentDetails[0].businessService == "PT" || payments.Payments[0].paymentDetails[0].businessService == "PT.MUTATION") {
        let arrearRow = {}; let arrearArray = [];
        let taxRow = {}; let taxArray = [];


        let roundoff = 0, tax = 0, firecess = 0, cancercess = 0, penalty = 0, rebate = 0, interest = 0, usage_exemption = 0, special_category_exemption = 0, adhoc_penalty = 0, adhoc_rebate = 0, total = 0;
        let roundoffT = 0, taxT = 0, firecessT = 0, cancercessT = 0, penaltyT = 0, rebateT = 0, interestT = 0, usage_exemptionT = 0, special_category_exemptionT = 0, adhoc_penaltyT = 0, adhoc_rebateT = 0, totalT = 0;


        payments.Payments[0].paymentDetails[0].bill.billDetails.map(element => {

          if (element.amount > 0 || element.amountPaid > 0) {
            count = count + 1;
            toDate = convertEpochToDate(element.toPeriod).split("/")[2];
            fromDate = convertEpochToDate(element.fromPeriod).split("/")[2];
            assessmentYear = assessmentYear == "" ? fromDate + "-" + toDate + "(Rs." + element.amountPaid + ")" : assessmentYear + "," + fromDate + "-" + toDate + "(Rs." + element.amountPaid + ")";
            assessmentYearForReceipt = fromDate + "-" + toDate;

            element.billAccountDetails.map(ele => {
              if (ele.taxHeadCode == "PT_TAX") {
                tax = ele.adjustedAmount;
                taxT = ele.amount
              }
              else if (ele.taxHeadCode == "PT_TIME_REBATE") {
                rebate = ele.adjustedAmount;
                rebateT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_CANCER_CESS") {
                cancercess = ele.adjustedAmount;
                cancercessT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_FIRE_CESS") {
                firecess = ele.adjustedAmount;
                firecessT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_TIME_INTEREST") {
                interest = ele.adjustedAmount;
                interestT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_TIME_PENALTY") {
                penalty = ele.adjustedAmount;
                penaltyT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_OWNER_EXEMPTION") {
                special_category_exemption = ele.adjustedAmount;
                special_category_exemptionT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_ROUNDOFF") {
                roundoff = ele.adjustedAmount;
                roundoffT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_UNIT_USAGE_EXEMPTION") {
                usage_exemption = ele.adjustedAmount;
                usage_exemptionT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_ADHOC_PENALTY") {
                adhoc_penalty = ele.adjustedAmount;
                adhoc_penaltyT = ele.amount;
              }
              else if (ele.taxHeadCode == "PT_ADHOC_REBATE") {
                adhoc_rebate = ele.adjustedAmount;
                adhoc_rebateT = ele.amount;
              }

              totalT = totalT + ele.amount;
            });
            arrearRow = {
              "year": assessmentYearForReceipt,
              "tax": tax,
              "firecess": firecess,
              "cancercess": cancercess,
              "penalty": penalty,
              "rebate": rebate,
              "interest": interest,
              "usage_exemption": usage_exemption,
              "special_category_exemption": special_category_exemption,
              "adhoc_penalty": adhoc_penalty,
              "adhoc_rebate": adhoc_rebate,
              "roundoff": roundoff,
              "total": element.amountPaid
            };
            taxRow = {
              "year": assessmentYearForReceipt,
              "tax": taxT,
              "firecess": firecessT,
              "cancercess": cancercessT,
              "penalty": penaltyT,
              "rebate": rebateT,
              "interest": interestT,
              "usage_exemption": usage_exemptionT,
              "special_category_exemption": special_category_exemptionT,
              "adhoc_penalty": adhoc_penaltyT,
              "adhoc_rebate": adhoc_rebateT,
              "roundoff": roundoffT,
              "total": element.amount
            };
            arrearArray.push(arrearRow);
            taxArray.push(taxRow);
          }


        });

        if (count == 0) {
          let toDate = convertEpochToDate(payments.Payments[0].paymentDetails[0].bill.billDetails[0].toPeriod).split("/")[2];
          let fromDate = convertEpochToDate(payments.Payments[0].paymentDetails[0].bill.billDetails[0].fromPeriod).split("/")[2];
          assessmentYear = assessmentYear == "" ? fromDate + "-" + toDate : assessmentYear + "," + fromDate + "-" + toDate;
          assessmentYearForReceipt = fromDate + "-" + toDate;


          payments.Payments[0].paymentDetails[0].bill.billDetails[0].billAccountDetails.map(ele => {

            if (ele.taxHeadCode == "PT_TAX") {
              tax = ele.adjustedAmount;
              taxT = ele.amount
            }
            else if (ele.taxHeadCode == "PT_TIME_REBATE") {
              rebate = ele.adjustedAmount;
              rebateT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_CANCER_CESS") {
              cancercess = ele.adjustedAmount;
              cancercessT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_FIRE_CESS") {
              firecess = ele.adjustedAmount;
              firecessT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_TIME_INTEREST") {
              interest = ele.adjustedAmount;
              interestT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_TIME_PENALTY") {
              penalty = ele.adjustedAmount;
              penaltyT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_OWNER_EXEMPTION") {
              special_category_exemption = ele.adjustedAmount;
              special_category_exemptionT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_ROUNDOFF") {
              roundoff = ele.adjustedAmount;
              roundoffT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_UNIT_USAGE_EXEMPTION") {
              usage_exemption = ele.adjustedAmount;
              usage_exemptionT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_ADHOC_PENALTY") {
              adhoc_penalty = ele.adjustedAmount;
              adhoc_penaltyT = ele.amount;
            }
            else if (ele.taxHeadCode == "PT_ADHOC_REBATE") {
              adhoc_rebate = ele.adjustedAmount;
              adhoc_rebateT = ele.amount;
            }

            total = total + ele.adjustedAmount;
            totalT = totalT + ele.amount;

          });
          arrearRow = {
            "year": assessmentYearForReceipt,
            "tax": tax,
            "firecess": firecess,
            "cancercess": cancercess,
            "penalty": penalty,
            "interest": interest,
            "usage_exemption": usage_exemption,
            "special_category_exemption": special_category_exemption,
            "adhoc_penalty": adhoc_penalty,
            "adhoc_rebate": adhoc_rebate,
            "roundoff": roundoff,
            "total": payments.Payments[0].paymentDetails[0].bill.billDetails[0].amountPaid

          };
          taxRow = {
            "year": assessmentYearForReceipt,
            "tax": taxT,
            "firecess": firecessT,
            "cancercess": cancercessT,
            "penalty": penaltyT,
            "rebate": rebateT,
            "interest": interestT,
            "usage_exemption": usage_exemptionT,
            "special_category_exemption": special_category_exemptionT,
            "adhoc_penalty": adhoc_penaltyT,
            "adhoc_rebate": adhoc_rebateT,
            "roundoff": roundoffT,
            "total": payments.Payments[0].paymentDetails[0].bill.billDetails[0].amount
          };
          arrearArray.push(arrearRow);
          taxArray.push(taxRow);

        }

        const details = {
          "assessmentYears": assessmentYear,
          "arrearArray": arrearArray,
          "taxArray": taxArray
        }
        payments.Payments[0].paymentDetails[0].additionalDetails = details;

      }

      paymentArray[0] = payments.Payments[0]
      if (payment.Payments[0].paymentDetails[0].businessService == "PT.MUTATION") {
        response = await Digit.PaymentService.generatePdf(state, { Payments: paymentArray }, "pt-receipt");
      }
      else {
        response = await Digit.PaymentService.generatePdf(state, { Payments: paymentArray }, generatePdfKey);
      }
    }
    const fileStore = await Digit.PaymentService.printReciept(state, { fileStoreIds: response.filestoreIds[0] });
    window.open(fileStore[response.filestoreIds[0]], "_blank");
  };
  const ommitRupeeSymbol = ["PT"].includes(business_service);

  if ((window.location.href.includes("bpa") || window.location.href.includes("BPA")) && isBpaSearchLoading) return <Loader />

  return (
    <Card>
      <Banner
        svg={
          <svg className="payment-svg" xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40" fill="none">
            <path
              d="M20 0C8.96 0 0 8.96 0 20C0 31.04 8.96 40 20 40C31.04 40 40 31.04 40 20C40 8.96 31.04 0 20 0ZM16 30L6 20L8.82 17.18L16 24.34L31.18 9.16L34 12L16 30Z"
              fill="white"
            />
          </svg>
        }
        message={t("CS_COMMON_PAYMENT_COMPLETE")}
        info={t("CS_COMMON_RECIEPT_NO")}
        applicationNumber={paymentData?.paymentDetails?.[0]?.receiptNumber}
        successful={true}
      />
      <CardText></CardText>
      <StatusTable>
        {isMutation ? (
          <React.Fragment>
            <Row rowContainerStyle={rowContainerStyle} last label={t("SRN No.")} text={applicationNo || decodedConsumerCode} />
            <Row
              rowContainerStyle={rowContainerStyle}
              last
              label={t("Consumer No. (K No.)")}
              text={
                paymentData?.paymentDetails?.[0]?.bill?.additionalDetails?.connectionNo ||
                reciept_data?.paymentDetails?.[0]?.bill?.additionalDetails?.connectionNo ||
                mutationAppObj?.connectionNo ||
                t("CS_NA")
              }
            />
          </React.Fragment>
        ) : (
          <Row rowContainerStyle={rowContainerStyle} last label={t(label)} text={applicationNo} />
        )}
        {isNewConnection ? (
          <React.Fragment>
            <Row rowContainerStyle={rowContainerStyle} last label={t("CS_PAYMENT_TRANSANCTION_ID")} text={egId} />
            {(business_service !== "PT" || workflw) && (
              <Row
                rowContainerStyle={rowContainerStyle}
                last
                label={t("CS_PAYMENT_TRANSANCTION_DATE")}
                text={transactionDate && new Date(transactionDate).toLocaleDateString("in")}
              />
            )}
            <Row
              rowContainerStyle={rowContainerStyle}
              last
              label={t(ommitRupeeSymbol ? "CS_PAYMENT_AMOUNT_PAID_WITHOUT_SYMBOL" : "CS_PAYMENT_AMOUNT_PAID")}
              text={paymentData?.totalAmountPaid || (reciept_data?.paymentDetails?.[0]?.totalAmountPaid ? ("₹ " + reciept_data?.paymentDetails?.[0]?.totalAmountPaid) : `₹ 0`)}
            />
            {/* <Row
              rowContainerStyle={rowContainerStyle}
              last
              label={t("CS_PAYMENT_AMOUNT_PENDING")}
              text={paymentData?.totalDue - paymentData?.totalAmountPaid || (reciept_data?.paymentDetails?.[0]?.totalDue && reciept_data?.paymentDetails?.[0]?.totalAmountPaid) ? `₹ ${reciept_data?.paymentDetails?.[0]?.totalDue - reciept_data?.paymentDetails?.[0]?.totalAmountPaid}` : `₹ ${0}`}
            /> */}
          </React.Fragment>
        ) : (
          <React.Fragment>
            {/** TODO : move this key and value into the hook based on business Service */}
            {(business_service === "PT" || workflw) && !hideBillingPeriod && (
              <Row
                rowContainerStyle={rowContainerStyle}
                last
                label={t("CS_PAYMENT_BILLING_PERIOD")}
                text={getBillingPeriod(paymentData?.paymentDetails?.[0]?.bill?.billDetails?.[0])}
              />
            )}

            {(business_service === "PT" || workflw) && (
              <Row
                rowContainerStyle={rowContainerStyle}
                last
                label={t("CS_PAYMENT_AMOUNT_PENDING")}
                text={paymentData?.totalDue - paymentData?.totalAmountPaid || (reciept_data?.paymentDetails?.[0]?.totalDue && reciept_data?.paymentDetails?.[0]?.totalAmountPaid) ? `₹ ${reciept_data?.paymentDetails?.[0]?.totalDue - reciept_data?.paymentDetails?.[0]?.totalAmountPaid}` : `₹ ${0}`}
              />
            )}

            <Row rowContainerStyle={rowContainerStyle} last label={t("CS_PAYMENT_TRANSANCTION_ID")} text={egId} />
            <Row
              rowContainerStyle={rowContainerStyle}
              last
              label={t(ommitRupeeSymbol ? "CS_PAYMENT_AMOUNT_PAID_WITHOUT_SYMBOL" : "CS_PAYMENT_AMOUNT_PAID")}
              text={paymentData?.totalAmountPaid || (reciept_data?.paymentDetails?.[0]?.totalAmountPaid ? ("₹ " + reciept_data?.paymentDetails?.[0]?.totalAmountPaid) : `₹ 0`)}
            />
            {(business_service !== "PT" || workflw) && (
              <Row
                rowContainerStyle={rowContainerStyle}
                last
                label={t("CS_PAYMENT_TRANSANCTION_DATE")}
                text={transactionDate && new Date(transactionDate).toLocaleDateString("in")}
              />
            )}
          </React.Fragment>
        )}
      </StatusTable>
      <div style={{ display: "flex" }}>
        {business_service == "TL" ? (
          <div className="primary-label-btn d-grid" style={{ marginLeft: "unset", marginRight: "20px", marginTop: "15px", marginBottom: "15px" }} onClick={printReciept}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("TL_RECEIPT")}
          </div>
        ) : null}
        {business_service == "TL" ? (
          <div className="primary-label-btn d-grid" style={{ marginLeft: "unset", marginTop: "15px" }} onClick={printCertificate}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("TL_CERTIFICATE")}
          </div>
        ) : null}
        {business_service == "pet-services" ? (
          <div className="primary-label-btn d-grid" style={{ marginLeft: "unset", marginRight: "20px", marginTop: "15px", marginBottom: "15px" }} onClick={printReciept}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("PTR_FEE_RECEIPT")}
          </div>
        ) : null}
        {business_service == "pet-services" ? (
          <div className="primary-label-btn d-grid" style={{ marginLeft: "unset", marginRight: "20px", marginTop: "15px", marginBottom: "15px" }} onClick={petCertificate}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("PTR_CERTIFICATE")}
          </div>
        ) : null}
        {bpaData?.[0]?.businessService === "BPA_OC" && (bpaData?.[0]?.status === "APPROVED" || bpaData?.[0]?.status === "PENDING_SANC_FEE_PAYMENT") ? (
          <div className="primary-label-btn d-grid" style={{ marginLeft: "unset" }} onClick={e => getPermitOccupancyOrderSearch("occupancy-certificate")}>
            <DownloadPrefixIcon />
            {t("BPA_OC_CERTIFICATE")}
          </div>
        ) : null}
        {bpaData?.[0]?.businessService === "BPA_LOW" ? (
          <div className="primary-label-btn d-grid" style={{ marginLeft: "unset" }} onClick={r => getPermitOccupancyOrderSearch("buildingpermit-low")}>
            <DownloadPrefixIcon />
            {t("BPA_PERMIT_ORDER")}
          </div>
        ) : null}
        {bpaData?.[0]?.businessService === "BPA" && (bpaData?.[0]?.businessService !== "BPA_LOW") && (bpaData?.[0]?.businessService !== "BPA_OC") && (bpaData?.[0]?.status === "PENDING_SANC_FEE_PAYMENT" || bpaData?.[0]?.status === "APPROVED") ? (
          <div className="primary-label-btn d-grid" style={{ marginLeft: "unset" }} onClick={r => getPermitOccupancyOrderSearch("buildingpermit")}>
            <DownloadPrefixIcon />
            {t("BPA_PERMIT_ORDER")}
          </div>
        ) : null}
      </div>
      {business_service?.includes("PT") && (
        <div className="cmn-index-top-spacing-4">
          <Link
            to={`/digit-ui/citizen/feedback?redirectedFrom=${"upyog-ui/citizen/payment/success"}&propertyId=${consumerCode ? consumerCode : ""}&acknowldgementNumber=${egId ? egId : ""}&tenantId=${tenantId}&creationReason=${business_service?.split(".")?.[1]}`}
          >
            <SubmitBar label={t("CS_REVIEW_AND_FEEDBACK")} />
          </Link>
        </div>
      )}
      {business_service?.includes("PT") ? (
        <div className="link" style={isMobile ? { marginTop: "8px", width: "100%", textAlign: "center" } : { marginTop: "8px" }} onClick={printReciept}>
          {t("CS_DOWNLOAD_RECEIPT")}
        </div>
      ) : null}
      {business_service?.includes("WS") ? (
        <div className="link" style={isMobile ? { marginTop: "8px", width: "100%", textAlign: "center" } : { marginTop: "8px" }} onClick={printReciept}>
          {t("CS_DOWNLOAD_RECEIPT")}
        </div>
      ) : null}
      {business_service?.includes("SW") ? (
        <div className="link" style={isMobile ? { marginTop: "8px", width: "100%", textAlign: "center" } : { marginTop: "8px" }} onClick={printReciept}>
          {t("CS_DOWNLOAD_RECEIPT")}
        </div>
      ) : null}
      {business_service?.includes("FSM") ? (
        <div className="link" style={isMobile ? { marginTop: "8px", width: "100%", textAlign: "center" } : { marginTop: "8px" }} onClick={printReciept}>
          {t("CS_DOWNLOAD_RECEIPT")}
        </div>
      ) : null}
      {business_service?.includes("BPA") ? (
        <div className="link" style={isMobile ? { marginTop: "8px", width: "100%", textAlign: "center" } : { marginTop: "8px" }} onClick={printReciept}>
          {t("CS_DOWNLOAD_RECEIPT")}
        </div>
      ) : null}
      {business_service == "chb-services" ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '20px', marginRight: "20px", marginTop: "15px", marginBottom: "15px" }}>
          <div className="primary-label-btn d-grid" onClick={printCHBReceipt}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("CHB_FEE_RECEIPT")}
          </div>
          <div className="primary-label-btn d-grid" onClick={printPermissionLetter}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("CHB_PERMISSION_LETTER")}
          </div>
        </div>
      ) : null}
      {business_service == "adv-services" ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '20px', marginRight: "20px", marginTop: "15px", marginBottom: "15px" }}>
          <div className="primary-label-btn d-grid" onClick={printADSReceipt}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("ADS_FEE_RECEIPT")}
          </div>
          <div className="primary-label-btn d-grid" onClick={printADSPermissionLetter}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
              <path d="M0 0h24v24H0V0z" fill="none" />
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
            </svg>
            {t("ADS_PERMISSION_LETTER")}
          </div>
        </div>
      ) : null}
      {business_service == "sv-services" ? (
        <div className="primary-label-btn d-grid" style={{ marginLeft: "unset", marginRight: "20px", marginTop: "15px", marginBottom: "15px" }} onClick={printReciept}>
          <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
            <path d="M0 0h24v24H0V0z" fill="none" />
            <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
          </svg>
          {t("SV_FEE_RECIEPT")}
        </div>
      ) : null}
      {business_service == "sv-services" ? (
        <div className="primary-label-btn d-grid" style={{ marginLeft: "unset", marginRight: "20px", marginTop: "15px", marginBottom: "15px" }} onClick={svCertificate}>
          <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
            <path d="M0 0h24v24H0V0z" fill="none" />
            <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
          </svg>
          {t("SV_CERTIFICATE")}
        </div>
      ) : null}
      {business_service == "sv-services" ? (
        <div className="primary-label-btn d-grid" style={{ marginLeft: "unset", marginRight: "20px", marginTop: "15px", marginBottom: "15px" }} onClick={svIdCard}>
          <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
            <path d="M0 0h24v24H0V0z" fill="none" />
            <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
          </svg>
          {t("SV_ID_CARD")}
        </div>
      ) : null}
      {business_service == "FIRENOC" ? (
        <div className="primary-label-btn d-grid cmn-index-top-spacing-2" onClick={printReciept}>
          <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#a82227">
            <path d="M0 0h24v24H0V0z" fill="none" />
            <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z" />
          </svg>
          {t("FN_FEE_RECIEPT")}
        </div>
      ) : null}
      {!business_service?.includes("TL") ||
        (!business_service?.includes("PT") && <SubmitBar onSubmit={printReciept} label={t("COMMON_DOWNLOAD_RECEIPT")} />)}
      {!(business_service == "TL") ||
        (!business_service?.includes("PT") && (
          <div className="link" style={isMobile ? { marginTop: "8px", width: "100%", textAlign: "center" } : { marginTop: "8px" }}>
            <Link to={`/digit-ui/citizen`}>{t("CORE_COMMON_GO_TO_HOME")}</Link>
          </div>
        ))}
      {business_service == "TL" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
        </Link>
      )}
      {business_service == "pet-services" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
        </Link>
      )}
      {business_service == "chb-services" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
        </Link>
      )}
      {business_service == "adv-services" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
        </Link>
      )}
      {business_service == "NDC" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
        </Link>
      )}
      {business_service == "sv-services" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} className="cmn-index-top-spacing-5" />
        </Link>
      )}
      {business_service == "garbage-service" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
        </Link>
      )}
      {business_service == "FIRENOC" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} className="cmn-index-top-spacing-5" />
        </Link>
      )}
      {(business_service?.startsWith("WS") || business_service?.startsWith("SW")) && (
        <div style={{ marginTop: "12px" }}>
          <Link to={`/digit-ui/citizen`}>
            <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
          </Link>
        </div>
      )}
      {business_service === "EST" && (
        <Link to={`/digit-ui/citizen`}>
          <SubmitBar label={t("CORE_COMMON_GO_TO_HOME")} />
        </Link>
      )}
    </Card>
  );
};

export const FailedPayment = (props) => {
  const { addParams, clearParams } = props;
  const { t } = useTranslation();
  const { consumerCode } = useParams();

  const getMessage = () => "Failure !";
  return (
    <Card>
      <Banner message={getMessage()} complaintNumber={consumerCode} successful={false} />
      <CardText>{t("ES_COMMON_TRACK_COMPLAINT_TEXT")}</CardText>
    </Card>
  );
};


