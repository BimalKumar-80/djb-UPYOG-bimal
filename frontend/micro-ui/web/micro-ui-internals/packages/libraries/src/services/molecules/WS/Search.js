import { WSService } from "../../elements/WS";
import { PTService } from "../../elements/PT";
import { PaymentService } from "../../elements/Payment";
import { MdmsService } from "../../elements/MDMS";
import { WorkflowService } from "../../elements/WorkFlow";
import cloneDeep from "lodash/cloneDeep";
import _ from "lodash";
import React from "react";

const stringReplaceAll = (str = "", searcher = "", replaceWith = "") => {
  if (searcher == "") return str;
  while (str.includes(searcher)) {
    str = str.replace(searcher, replaceWith);
  }
  return str;
};

const convertEpochToDate = (dateEpoch) => {
  if (dateEpoch) {
    const dateFromApi = new Date(dateEpoch);
    let month = dateFromApi.getMonth() + 1;
    let day = dateFromApi.getDate();
    let year = dateFromApi.getFullYear();
    month = (month > 9 ? "" : "0") + month;
    day = (day > 9 ? "" : "0") + day;
    return `${day}/${month}/${year}`;
  } else {
    return null;
  }
};

const getAddress = (address, t) => {
  const result = `${address?.doorNo ? `${address?.doorNo}, ` : ""} ${address?.street ? `${address?.street}, ` : ""}${
    address?.landmark ? `${address?.landmark}, ` : ""
  }${t(Digit.Utils.pt.getMohallaLocale(address?.locality.code, address?.tenantId))}, ${t(Digit.Utils.pt.getCityLocale(address?.tenantId))}${
    address?.pincode && t(address?.pincode) ? `, ${address.pincode}` : " "
  }`;
  return result;
};

const getOwnerNames = (propertyData, t) => {
  const getActiveOwners = propertyData?.owners?.filter((owner) => owner?.active);
  const getOwnersList = getActiveOwners?.map((activeOwner) => activeOwner?.name)?.join(",");
  return getOwnersList ? getOwnersList.split(",").reverse().join(",") : t("NA");
};

const checkUserExist = async (userInfo) => {
  const checkList = ["SW_FIELD_INSPECTOR", "WS_APPROVER", "WS_FIELD_INSPECTOR", "SW_APPROVER"];
  const filterList = [];
  checkList?.map((list) => {
    let filterData = userInfo?.info?.roles?.filter((role) => role?.code == list);
    if (filterData?.length > 0) {
      filterList.push(filterData?.[0]?.code);
    }
  });
  return filterList;
};

const checkExistStatus = async (processInstances) => {
  const checkStatus = processInstances?.filter((state) => state?.state?.applicationStatus == "PENDING_FOR_PAYMENT");
  return checkStatus?.length > 0 ? checkStatus : [];
};

const checkFeeEstimateVisible = async (wsDatas) => {
  const dataDetails =
    wsDatas?.[0]?.applicationType?.includes("NEW") ||
    wsDatas?.[0]?.applicationType?.includes("MUTATION") ||
    wsDatas?.[0]?.applicationStatus?.includes("MUTATION") ||
    wsDatas?.[0]?.additionalDetails?.reasonForNameChange ||
    wsDatas?.[0]?.applicationType?.includes("DISCONNECT") ||
    wsDatas?.[0]?.applicationType?.includes("RECONNECT");
  return dataDetails;
};

export const WSSearch = {
  application: async (tenantId, filters = {}, serviceType) => {
    const response = await WSService.search({ tenantId, filters: { ...filters }, businessService: serviceType === "WATER" ? "WS" : "SW" });
    return response;
  },

  property: async (tenantId, propertyfilter = {}) => {
    const response = await PTService.search({ tenantId, filters: propertyfilter, auth: true });
    return response;
  },

  searchBills: async (tenantId, consumercodes, service = "WS.ONE_TIME_FEE") => {
    const response = await Digit.PaymentService.searchBill(tenantId, { consumerCode: consumercodes, Service: service });
    return response;
  },

  searchAmendment: async (tenantId, consumercodes, businessService = "WS") => {
    const response = await Digit.PaymentService.searchAmendment(tenantId, { amendmentId: consumercodes, businessService });
    return response;
  },

  workflowDataDetails: async (tenantId, businessIds) => {
    const response = await Digit.WorkflowService.getByBusinessId(tenantId, businessIds);
    return response;
  },

  wsEstimationDetails: async (data, serviceType) => {
    let businessService = serviceType === "WATER" ? "WS" : "SW";
    const response = await WSService.wsCalculationEstimate(data, businessService);
    return response;
  },

  colletionData: async ({ tenantId, serviceTypeOfData, collectionNumber }) => {
    const businessService = serviceTypeOfData;
    const consumerCodes = collectionNumber;
    const response = await Digit.PaymentService.recieptSearch(tenantId, businessService, { consumerCodes: consumerCodes });
    return response;
  },

  fetchBillData: async ({ tenantId, serviceTypeOfData, collectionNumber }) => {
    const businessService = serviceTypeOfData;
    const consumerCode = collectionNumber;
    const response = await Digit.PaymentService.fetchBill(tenantId, {
      businessService: businessService,
      consumerCode: consumerCode,
    });
    return response;
  },

  applicationDetails: async (t, tenantId, applicationNumber, serviceType = "WATER", userInfo, config = {}) => {
    const filters = { applicationNumber };

    let propertyids = "",
      consumercodes = "",
      businessIds = "";

    const response = await WSSearch.application(tenantId, filters, serviceType);

    const appSessionDetails = sessionStorage.getItem("WS_SESSION_APPLICATION_DETAILS");
    const wsApplicationDetails = appSessionDetails ? JSON.parse(appSessionDetails) : "";
    if (
      response?.WaterConnection?.[0] &&
      wsApplicationDetails?.applicationType &&
      wsApplicationDetails?.applicationNo == response?.WaterConnection?.[0]?.applicationNo
    ) {
      response.WaterConnection[0] = wsApplicationDetails;
    }

    if (
      response?.SewerageConnections?.[0] &&
      wsApplicationDetails?.applicationType &&
      wsApplicationDetails?.applicationNo == response?.SewerageConnections?.[0]?.applicationNo
    ) {
      response.SewerageConnections[0] = wsApplicationDetails;
    }

    if (response?.WaterConnection?.[0]?.documents && Array.isArray(response.WaterConnection[0].documents)) {
      const uniqueDocsMap = new Map();
      const otherDocs = [];
      response.WaterConnection[0].documents.forEach((doc) => {
        if (doc?.documentType) {
          uniqueDocsMap.set(doc.documentType, doc);
        } else {
          otherDocs.push(doc);
        }
      });
      response.WaterConnection[0].documents = [...Array.from(uniqueDocsMap.values()), ...otherDocs];
    }

    if (response?.SewerageConnections?.[0]?.documents && Array.isArray(response.SewerageConnections[0].documents)) {
      const uniqueDocsMap = new Map();
      const otherDocs = [];
      response.SewerageConnections[0].documents.forEach((doc) => {
        if (doc?.documentType) {
          uniqueDocsMap.set(doc.documentType, doc);
        } else {
          otherDocs.push(doc);
        }
      });
      response.SewerageConnections[0].documents = [...Array.from(uniqueDocsMap.values()), ...otherDocs];
    }

    const wsData = cloneDeep(serviceType == "WATER" ? response?.WaterConnection : response?.SewerageConnections);

    wsData?.forEach((item) => {
      propertyids = propertyids + (item?.propertyId || "") + ",";
      consumercodes = consumercodes + item?.applicationNo + ",";
    });

    let actualPropertyIds = propertyids.substring(0, propertyids.length - 1);

    if ((actualPropertyIds === "" || actualPropertyIds === "undefined") && wsData?.[0]?.connectionNo) {
      try {
        const parentConnResponse = await WSSearch.application(
          tenantId,
          { connectionNumber: wsData[0].connectionNo, searchType: "CONNECTION", isConnectionSearch: true },
          serviceType
        );
        const parentConn = serviceType === "WATER" ? parentConnResponse?.WaterConnection?.[0] : parentConnResponse?.SewerageConnections?.[0];
        if (parentConn?.propertyId) {
          actualPropertyIds = parentConn.propertyId;
          wsData[0].propertyId = actualPropertyIds;
        }
      } catch (e) {
        console.error(e);
      }
    }

    let propertyfilter = { propertyIds: actualPropertyIds };
    if (actualPropertyIds !== "" && filters?.locality) propertyfilter.locality = filters?.locality;

    config = { enabled: actualPropertyIds !== "" ? true : false };

    let properties = null;
    if (actualPropertyIds && actualPropertyIds !== "undefined" && actualPropertyIds !== "") {
      properties = await WSSearch.property(tenantId, propertyfilter);
    }

    let billData;
    // Handle bill search for disconnection applications with dedicated business service
    if (wsData?.[0]?.applicationType?.includes("DISCONNECT")) {
      const cleanConsumerCodes = consumercodes.endsWith(",") ? consumercodes.slice(0, -1) : consumercodes;
      const billService = serviceType == "WATER" ? "WS.DISCONNECTION" : "SW.DISCONNECTION";
      billData = await WSSearch.searchBills(tenantId, cleanConsumerCodes, billService);
    } else {
      // Retain original bill search flow for new connection, mutation, and other application types
      billData = await WSSearch.searchBills(tenantId, consumercodes);
    }

    if (filters?.applicationNumber) businessIds = filters?.applicationNumber;

    const workflowDetails = await WSSearch.workflowDataDetails(tenantId, businessIds);

    const isVisible = await checkFeeEstimateVisible(cloneDeep(wsData));

    // const adhocRebateData = sessionStorage.getItem("Digit.ADHOC_ADD_REBATE_DATA");
    // const parsedAdhocRebateData = adhocRebateData ? JSON.parse(adhocRebateData) : "";
    // if (wsData?.[0]?.additionalDetails && parsedAdhocRebateData?.value) {
    //   // if (parsedAdhocRebateData?.value?.adhocPenalty) parsedAdhocRebateData?.value?.adhocPenalty = parseInt(parsedAdhocRebateData?.value?.adhocPenalty)
    //   // if (parsedAdhocRebateData?.value?.adhocRebate) parsedAdhocRebateData?.value?.adhocRebate = parseInt(parsedAdhocRebateData?.value?.adhocRebate)
    //   const data = { ...wsData?.[0]?.additionalDetails, ...parsedAdhocRebateData?.value };
    //   wsData[0].additionalDetails = data;
    // }

    // Set dedicated disconnection business service for disconnection flow; retain existing logic for other services
    const isDisconnection = Boolean(wsData?.[0]?.applicationType?.includes("DISCONNECT"));

    const data = {
      CalculationCriteria:
        serviceType == "WATER"
          ? [
              {
                applicationNo: filters?.applicationNumber,
                tenantId: wsData?.[0]?.tenantId ? wsData?.[0]?.tenantId : tenantId,
                waterConnection: { ...wsData?.[0], property: properties?.Properties?.[0] },
              },
            ]
          : [
              {
                applicationNo: filters?.applicationNumber,
                tenantId: wsData?.[0]?.tenantId ? wsData?.[0]?.tenantId : tenantId,
                sewerageConnection: { ...wsData?.[0], property: properties?.Properties?.[0], service: "SEWERAGE" },
              },
            ],
      isconnectionCalculation: false,
      isDisconnectionRequest: isDisconnection,
    };

    tenantId = wsData?.[0]?.tenantId ? wsData?.[0]?.tenantId : tenantId;
    const isMutationApplication = Boolean(
      wsData?.[0]?.applicationType?.includes("MUTATION") ||
        wsData?.[0]?.applicationStatus?.includes("MUTATION") ||
        wsData?.[0]?.additionalDetails?.reasonForNameChange ||
        workflowDetails?.ProcessInstances?.[0]?.businessService?.toLowerCase()?.includes("mutation") ||
        workflowDetails?.ProcessInstances?.[0]?.state?.state?.includes("MUTATION") ||
        workflowDetails?.ProcessInstances?.[0]?.state?.applicationStatus?.includes("MUTATION")
    );
    const serviceTypeOfData = isDisconnection
      ? serviceType == "WATER"
        ? "WS.DISCONNECTION"
        : "SW.DISCONNECTION"
      : serviceType == "WATER"
      ? workflowDetails?.ProcessInstances[0]?.businessService === "WSReconnection"
        ? "WSReconnection"
        : isMutationApplication
        ? "WS.MUTATION"
        : "WS.ONE_TIME_FEE"
      : workflowDetails?.ProcessInstances[0]?.businessService == "SWReconnection"
      ? "SWReconnection"
      : isMutationApplication
      ? "SW.MUTATION"
      : "SW.ONE_TIME_FEE";
    const collectionNumber = filters?.applicationNumber;

    let fetchBillData = {},
      colletionData = {},
      estimationResponse = {},
      mdmsRes = {},
      isPaid = false;

    fetchBillData = await WSSearch.fetchBillData({ tenantId, serviceTypeOfData, collectionNumber });

    if (fetchBillData?.Bill?.length > 0 && isVisible) {
      const stateCode = Digit.ULBService.getStateId();
      mdmsRes = await MdmsService.getMultipleTypes(stateCode, "BillingService", ["TaxHeadMaster"]);
      let taxHeadMasterResponce = mdmsRes.BillingService.TaxHeadMaster;
      fetchBillData.Bill[0].billDetails[0].billAccountDetails.forEach((data) => {
        taxHeadMasterResponce.forEach((taxHeadCode) => {
          if (data.taxHeadCode == taxHeadCode.code) {
            data.category = taxHeadCode.category;
          }
        });
      });

      let fee = 0,
        charge = 0,
        taxAmount = 0;
      fetchBillData.Bill[0].billSlabData = _.groupBy(fetchBillData.Bill[0].billDetails[0].billAccountDetails, "category");
      if (fetchBillData?.Bill?.[0]?.billSlabData?.FEE?.length > 0)
        fetchBillData.Bill[0].billSlabData.FEE?.map((amount) => {
          fee += parseFloat(amount.amount);
        });
      if (fetchBillData?.Bill?.[0]?.billSlabData?.CHARGES?.length > 0)
        fetchBillData.Bill[0].billSlabData.CHARGES?.map((amount) => {
          charge += parseFloat(amount.amount);
        });
      if (fetchBillData?.Bill?.[0]?.billSlabData?.TAX?.length > 0)
        fetchBillData.Bill[0].billSlabData.TAX?.map((amount) => {
          taxAmount += parseFloat(amount.amount);
        });
      fetchBillData.Bill[0].fee = fee;
      fetchBillData.Bill[0].charge = charge;
      fetchBillData.Bill[0].taxAmount = taxAmount;
      fetchBillData.Bill[0].totalAmount = fee + charge + taxAmount;
    }

    if (isVisible) {
      try {
        colletionData = await WSSearch.colletionData({ tenantId, serviceTypeOfData, collectionNumber });
      } catch (e) {
        console.error("Error fetching collection data in WSSearch", e);
      }
    }

    if (fetchBillData?.Bill?.length == 0) {
      if (isVisible) {
        if (colletionData?.Payments?.length > 0) {
          const colletionDataDetails = cloneDeep(colletionData);
          const stateCode = Digit.ULBService.getStateId();
          mdmsRes = await MdmsService.getMultipleTypes(stateCode, "BillingService", ["TaxHeadMaster"]);
          let taxHeadMasterResponce = mdmsRes.BillingService.TaxHeadMaster;
          colletionDataDetails?.Payments?.[0]?.paymentDetails?.[0]?.bill?.billDetails?.[0]?.billAccountDetails.forEach((data) => {
            taxHeadMasterResponce.forEach((taxHeadCode) => {
              if (data.taxHeadCode == taxHeadCode.code) {
                data.category = taxHeadCode.category;
              }
            });
          });

          let fee = 0,
            charge = 0,
            taxAmount = 0;
          fetchBillData = {};
          fetchBillData.Bill = [];
          fetchBillData.Bill[0] = {};
          fetchBillData.Bill[0].billSlabData = _.groupBy(
            colletionDataDetails?.Payments?.[0]?.paymentDetails?.[0]?.bill?.billDetails?.[0]?.billAccountDetails,
            "category"
          );
          if (fetchBillData?.Bill?.[0]?.billSlabData?.FEE?.length > 0)
            fetchBillData.Bill[0].billSlabData.FEE?.map((amount) => {
              fee += parseFloat(amount.amount);
            });
          if (fetchBillData?.Bill?.[0]?.billSlabData?.CHARGES?.length > 0)
            fetchBillData.Bill[0].billSlabData.CHARGES?.map((amount) => {
              charge += parseFloat(amount.amount);
            });
          if (fetchBillData?.Bill?.[0]?.billSlabData?.TAX?.length > 0)
            fetchBillData.Bill[0].billSlabData.TAX?.map((amount) => {
              taxAmount += parseFloat(amount.amount);
            });
          fetchBillData.Bill[0].fee = fee;
          fetchBillData.Bill[0].charge = charge;
          fetchBillData.Bill[0].taxAmount = taxAmount;
          fetchBillData.Bill[0].totalAmount = fee + charge + taxAmount;
        }
      }
    }

    if (true) {
      if (isVisible) {
        if (serviceType == "WATER" || serviceType == "SWEWERAGE")
          if (response?.WaterConnection?.length > 0 && response?.WaterConnection?.length > 0) {
            estimationResponse = await WSSearch.wsEstimationDetails(data, serviceType);
          }
        if (serviceType !== "WATER" && response?.SewerageConnections?.length > 0) {
          estimationResponse = await WSSearch.wsEstimationDetails(data, serviceType);
        }

        if (estimationResponse?.Calculation?.[0]?.taxHeadEstimates?.length > 0) {
          estimationResponse.Calculation[0].taxHeadEstimates?.forEach((data) => (data.amount = data.estimateAmount));
          estimationResponse.Calculation[0].billSlabData = _.groupBy(estimationResponse.Calculation[0].taxHeadEstimates, "category");
        }
        fetchBillData = {};
        fetchBillData.Bill = [];
        fetchBillData.Bill[0] = estimationResponse?.Calculation?.[0];
      }
    }

    const wsDataDetails = cloneDeep(wsData?.[0]);
    const propertyDataDetails = cloneDeep(properties?.Properties?.[0]);
    const billDetails = cloneDeep(billData);
    const workFlowDataDetails = cloneDeep(workflowDetails);
    const serviceDataType = cloneDeep(serviceType);

    const isMutationHeader = Boolean(
      wsDataDetails?.applicationType?.includes("MUTATION") ||
        wsDataDetails?.applicationStatus?.includes("MUTATION") ||
        wsDataDetails?.additionalDetails?.reasonForNameChange
    );

    const applicationHeaderDetails = {
      title: " ",
      asSectionHeader: true,
      values: isMutationHeader
        ? [{ title: "PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", value: wsDataDetails?.applicationNo || t("NA") }]
        : serviceType == "WATER"
        ? [
            { title: "PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", value: wsDataDetails?.applicationNo || t("NA") },
            {
              title: "WS_SERVICE_NAME_LABEL",
              value: wsDataDetails?.additionalDetails?.serviceType?.code
                ? t(
                    wsDataDetails?.additionalDetails?.serviceType?.i18nKey ||
                      `WS_APPLICATION_TYPE_${wsDataDetails?.additionalDetails?.serviceType?.code}`,
                    wsDataDetails?.additionalDetails?.serviceType?.name?.trim() ||
                      wsDataDetails?.additionalDetails?.serviceType?.code.replace(/_/g, " ")
                  )
                : t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType ? wsDataDetails?.applicationType : wsDataDetails?.serviceType}`),
            },
            // { title: "WS_NO_OF_CONNECTIONS_PROPOSED_LABEL", value: wsDataDetails?.proposedTaps || t("NA") },
            // { title: "WS_PROPOSED_PIPE_SIZE", value: wsDataDetails?.proposedPipeSize || t("NA") },
          ]
        : [
            { title: "PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", value: wsDataDetails?.applicationNo || t("NA") },
            {
              title: "WS_SERVICE_NAME_LABEL",
              value: wsDataDetails?.additionalDetails?.serviceType?.code
                ? t(
                    wsDataDetails?.additionalDetails?.serviceType?.i18nKey ||
                      `WS_APPLICATION_TYPE_${wsDataDetails?.additionalDetails?.serviceType?.code}`,
                    wsDataDetails?.additionalDetails?.serviceType?.name?.trim() ||
                      wsDataDetails?.additionalDetails?.serviceType?.code.replace(/_/g, " ")
                  )
                : t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType ? wsDataDetails?.applicationType : wsDataDetails?.serviceType}`),
            },
            { title: "WS_NO_WATER_CLOSETS_LABEL", value: wsDataDetails?.proposedWaterClosets || t("NA") },
            { title: "WS_PROPOSED_WATER_TOILETS_LABEL", value: wsDataDetails?.proposedToilets || t("NA") },
          ],
    };

    let isAdhocRebate = false;
    const checkUserList = await checkUserExist(cloneDeep(userInfo));
    const checkStatus = await checkExistStatus(cloneDeep(workFlowDataDetails?.ProcessInstances));
    if (
      checkUserList?.length > 0 &&
      checkStatus?.length == 0 &&
      window.location.href.includes("/employee") &&
      workFlowDataDetails?.ProcessInstances?.[0]?.nextActions?.length > 0
    ) {
      isAdhocRebate = true;
    }

    let wtrSewDetails = cloneDeep(wsDataDetails);
    if (wtrSewDetails?.additionalDetails?.adhocRebateReason) {
      wtrSewDetails.additionalDetails.adhocRebateReason_data = {
        title: wtrSewDetails?.additionalDetails?.adhocRebateReason,
        value: t(`${wtrSewDetails?.additionalDetails?.adhocRebateReason}`),
      };
    }
    if (wtrSewDetails?.additionalDetails?.adhocPenaltyReason) {
      wtrSewDetails.additionalDetails.adhocPenaltyReason_data = {
        title: wtrSewDetails?.additionalDetails?.adhocPenaltyReason,
        value: t(`${wtrSewDetails?.additionalDetails?.adhocPenaltyReason}`),
      };
    }

    const billAccountDetails = fetchBillData?.Bill?.[0]?.billDetails?.[0]?.billAccountDetails || fetchBillData?.Bill?.[0]?.taxHeadEstimates || [];
    const hasAdditionalInfraCharge = billAccountDetails.some((b) => b?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE");
    const isPropUpdated = Boolean(
      hasAdditionalInfraCharge ||
        wsDataDetails?.additionalDetails?.isPropertyUpdated === true ||
        wsDataDetails?.additionalDetails?.isPropUpdated === true
    );
    const hasUnpaidCharge = billAccountDetails.some((b) => {
      const st = String(b?.status || "").toUpperCase();
      if (st === "UNPAID") return true;
      if (b?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" && st !== "PAID") return true;
      return false;
    });

    const feeValues =
      billAccountDetails.length > 0
        ? billAccountDetails.map((bill) => ({
            title: bill?.taxHeadCode,
            value: <span>&#8377;{Number(bill?.amount ?? bill?.estimateAmount ?? 0).toFixed(2)}</span>,
            status: bill?.status,
            taxHeadCode: bill?.taxHeadCode,
            amount: bill?.amount ?? bill?.estimateAmount ?? 0,
          }))
        : [
            {
              title: "WS_APPLICATION_FEE_HEADER",
              value: <span>&#8377;{fetchBillData?.Bill?.[0]?.fee || 0}</span>,
              amount: fetchBillData?.Bill?.[0]?.fee || 0,
            },
            {
              title: "WS_SERVICE_FEE_HEADER",
              value: <span>&#8377;{fetchBillData?.Bill?.[0]?.charge || 0}</span>,
              amount: fetchBillData?.Bill?.[0]?.charge || 0,
            },
            {
              title: "WS_TAX_HEADER",
              value: <span>&#8377;{fetchBillData?.Bill?.[0]?.taxAmount || 0}</span>,
              amount: fetchBillData?.Bill?.[0]?.taxAmount || 0,
            },
          ];

    const appStatus =
      wsDataDetails?.applicationStatus ||
      workFlowDataDetails?.ProcessInstances?.[0]?.state?.applicationStatus ||
      workFlowDataDetails?.ProcessInstances?.[0]?.state?.state;
    const isReconnectionApp =
      wsDataDetails?.applicationType?.includes("RECONNECT") ||
      workFlowDataDetails?.ProcessInstances?.[0]?.businessService?.includes("Reconnection") ||
      wsDataDetails?.applicationNo?.includes("RC");
    const isReconnectionFeeOnlyStatus =
      isReconnectionApp &&
      ["PENDING_FOR_PAYMENT", "PENDING_APPROVAL_FOR_RECONNECTION", "PENDING_FOR_RECONNECTION_EXECUTION", "CONNECTION_ACTIVATED"].includes(appStatus);
    const isDisconnectionApp =
      wsDataDetails?.applicationType?.includes("DISCONNECT") ||
      workFlowDataDetails?.ProcessInstances?.[0]?.businessService?.includes("Disconnect") ||
      wsDataDetails?.applicationNo?.includes("DC");
    const isDisconnectionFeeOnlyStatus =
      isDisconnectionApp &&
      [
        "PENDING_FOR_PAYMENT",
        "PENDING_FOR_FINAL_PAYMENT",
        "PENDING_FOR_ADDITIONAL_PAYMENT",
        "PENDING_APPROVAL_FOR_DISCONNECTION",
        "PENDING_FOR_DISCONNECTION_EXECUTION",
        "DISCONNECTION_EXECUTED",
      ].includes(appStatus);
    const filteredFeeValues = isReconnectionFeeOnlyStatus
      ? feeValues.filter((bill) => bill?.title === "WS_REOPENING_FEE" || bill?.title === "SW_REOPENING_FEE")
      : isDisconnectionFeeOnlyStatus
      ? feeValues.filter((bill) => bill?.title === "WS_DISCONNECTION_FEE" || bill?.title === "SW_DISCONNECTION_FEE")
      : feeValues;

    const timeline = workFlowDataDetails?.ProcessInstances || workflowDetails?.ProcessInstances || [];

    const isSendBackToCitizen =
      Array.isArray(timeline) && timeline.some((step) => step?.action === "SEND_BACK_TO_CITIZEN" || step?.action === "SEND_BACK_TO_CITIZEN_DIRECT");

    const hasPaymentInTimeline =
      Array.isArray(timeline) &&
      timeline.some(
        (step) =>
          step?.action === "PAY" ||
          step?.state?.state === "PENDING_FOR_PAYMENT" ||
          step?.state?.applicationStatus === "PENDING_FOR_PAYMENT" ||
          step?.state?.state === "PENDING_FOR_ZRO_APPROVAL" ||
          step?.state?.state === "PENDING_FOR_EE_APPROVAL" ||
          step?.state?.applicationStatus === "PENDING_FOR_ZRO_APPROVAL" ||
          step?.state?.applicationStatus === "PENDING_FOR_EE_APPROVAL"
      );

    const isCitizenActionPostPayment =
      (appStatus === "PENDING_FOR_CITIZEN_ACTION" || appStatus === "PENDING FOR CITIZEN ACTION") && (isSendBackToCitizen || hasPaymentInTimeline);

    const isWorkflowPaid =
      appStatus &&
      appStatus !== "INITIATED" &&
      appStatus !== "PENDING_FOR_DOCUMENT_VERIFICATION" &&
      (appStatus !== "PENDING_FOR_CITIZEN_ACTION" || isCitizenActionPostPayment) &&
      appStatus !== "PENDING_FOR_FIELD_INSPECTION" &&
      appStatus !== "PENDING_FOR_PAYMENT" &&
      appStatus !== "PENDING_FOR_FINAL_PAYMENT" &&
      appStatus !== "PENDING_FOR_ADDITIONAL_PAYMENT" &&
      appStatus !== "PENDING_APPROVAL_FOR_MUTATION" &&
      appStatus !== "PENDING_FOR_INFRA_PAYMENT_ZRO" &&
      appStatus !== "PENDING_FOR_INFRA_PAYMENT_EE" &&
      !appStatus.includes("PENDING_FOR_INFRA_PAYMENT");

    const isInfraPaymentPending =
      appStatus === "PENDING_FOR_INFRA_PAYMENT_ZRO" ||
      appStatus === "PENDING_FOR_INFRA_PAYMENT_EE" ||
      (appStatus && appStatus.includes("PENDING_FOR_INFRA_PAYMENT"));

    const feeEstimation = {
      title: "WS_TASK_DETAILS_FEE_ESTIMATE",
      asSectionHeader: true,
      additionalDetails: {
        estimationDetails: true,
        data: fetchBillData?.Bill?.[0],
        appDetails: { ...wtrSewDetails, property: propertyDataDetails, service: serviceDataType },
        isAdhocRebate: isAdhocRebate,
        isVisible: isVisible,
        hasAdditionalInfraCharge: hasAdditionalInfraCharge,
        isPropUpdated: isPropUpdated,
        hasUnpaidCharge: hasUnpaidCharge,
        isPaid: isPropUpdated
          ? !hasUnpaidCharge
          : isInfraPaymentPending
          ? false
          : colletionData?.Payments?.length > 0 || isWorkflowPaid || isCitizenActionPostPayment
          ? true
          : false,
        isViewBreakup: isVisible && !isReconnectionFeeOnlyStatus && !isDisconnectionFeeOnlyStatus,
        onlyReconnectionFee: isReconnectionFeeOnlyStatus,
        onlyDisconnectionFee: isDisconnectionFeeOnlyStatus,
        values: filteredFeeValues,
      },
    };

    const propertyDetails = {
      title: "WS_COMMON_PROPERTY_DETAILS",
      asSectionHeader: true,
      values: [
        // { title: "WS_PROPERTY_ID_LABEL", value: propertyDataDetails?.propertyId },
        { title: "WS_COMMON_OWNER_NAME_LABEL", value: getOwnerNames(propertyDataDetails, t) },
        // {
        //   title: "WS_PROPERTY_ADDRESS_LABEL",
        //   value: getAddress(propertyDataDetails?.address, t),
        //   isNotTranslated: true,
        //   privacy: {
        //     uuid: propertyDataDetails?.owners?.[0]?.uuid,
        //     fieldName: ["doorNo", "street", "landmark"],
        //     model: "Property",
        //     showValue: true,
        //     loadData: {
        //       serviceName: "/property-services/property/_search",
        //       requestBody: {},
        //       requestParam: { tenantId, propertyIds: propertyids },
        //       jsonPath: "Properties[0].address.street",
        //       isArray: false,
        //       d: (res) => {
        //         let resultString =
        //           (_.get(res, "Properties[0].address.doorNo") ? `${_.get(res, "Properties[0].address.doorNo")}, ` : "") +
        //           (_.get(res, "Properties[0].address.street") ? `${_.get(res, "Properties[0].address.street")}, ` : "") +
        //           (_.get(res, "Properties[0].address.landmark") ? `${_.get(res, "Properties[0].address.landmark")}` : "");
        //         return resultString;
        //       },
        //     },
        //   },
        // },
        // {
        //   title: "WS_ZRO_LOCATION",
        //   value:
        //     propertyDataDetails?.address?.zroLocation ||
        //     propertyDataDetails?.additionalDetails?.zroLocation ||
        //     propertyDataDetails?.address?.additionalDetails?.zroLocation ||
        //     t("NA"),
        // },
        {
          title: "CITY",
          value: propertyDataDetails?.address?.city
            ? propertyDataDetails.address.city === "dl.djb"
              ? "Delhi"
              : propertyDataDetails.address.city
            : t("NA"),
        },
        { title: "PINCODE", value: propertyDataDetails?.address?.pincode || t("NA") },
        { title: "COMMON_COLONY_MCD_CATEGORY", value: propertyDataDetails?.address?.colonyMcdCategory || t("NA") },
        {
          title: "LOCALITY",
          value: propertyDataDetails?.address?.locality?.name || propertyDataDetails?.address?.locality?.code || t("NA"),
        },
        {
          title: "SUBLOCALITY",
          value: propertyDataDetails?.address?.subLocality || t("NA"),
        },
        { title: "PT_PROPERTY_ADDRESS_HOUSE_NO", value: propertyDataDetails?.address?.houseNo || propertyDataDetails?.address?.doorNo || t("NA") },
        {
          title: "At which Floor Consumer Resides",
          value:
            propertyDataDetails?.address?.atWhichFloorConsumerResides ||
            wsDataDetails?.additionalDetails?.atWhichFloorConsumerResides ||
            wsDataDetails?.additionalDetails?.numberOfFloors ||
            wsDataDetails?.additionalDetails?.noOfFloors ||
            propertyDataDetails?.additionalDetails?.numberOfFloors ||
            propertyDataDetails?.additionalDetails?.noOfFloors ||
            propertyDataDetails?.noOfFloors ||
            t("NA"),
        },
        {
          title: "Total Number of floor in the Building",
          value:
            propertyDataDetails?.address?.totalNumberOfFloorInTheBuilding ||
            propertyDataDetails?.address?.totalNoOfFloors ||
            wsDataDetails?.additionalDetails?.totalNumberOfFloorInTheBuilding ||
            wsDataDetails?.additionalDetails?.totalNoOfFloors ||
            propertyDataDetails?.additionalDetails?.totalNoOfFloors ||
            propertyDataDetails?.totalNoOfFloors ||
            t("NA"),
        },
        { title: "PT_PROPERTY_ADDRESS_STREET_NAME", value: propertyDataDetails?.address?.street || t("NA") },
        { title: "ADDRESS_LINE2", value: propertyDataDetails?.address?.address2 || propertyDataDetails?.address?.subLocality || t("NA") },
        {
          title: "LATITUDE",
          value:
            propertyDataDetails?.address?.latitude ||
            propertyDataDetails?.address?.Latitude ||
            propertyDataDetails?.address?.geoLocation?.latitude ||
            propertyDataDetails?.latitude ||
            propertyDataDetails?.Latitude ||
            propertyDataDetails?.additionalDetails?.latitude ||
            propertyDataDetails?.additionalDetails?.Latitude ||
            wsDataDetails?.additionalDetails?.latitude ||
            wsDataDetails?.additionalDetails?.Latitude ||
            propertyDataDetails?.address?.locality?.latitude ||
            t("NA"),
        },
        {
          title: "LONGITUDE",
          value:
            propertyDataDetails?.address?.longitude ||
            propertyDataDetails?.address?.Longitude ||
            propertyDataDetails?.address?.geoLocation?.longitude ||
            propertyDataDetails?.longitude ||
            propertyDataDetails?.Longitude ||
            propertyDataDetails?.additionalDetails?.longitude ||
            propertyDataDetails?.additionalDetails?.Longitude ||
            wsDataDetails?.additionalDetails?.longitude ||
            wsDataDetails?.additionalDetails?.Longitude ||
            propertyDataDetails?.address?.locality?.longitude ||
            t("NA"),
        },
        {
          title: "WARD",
          value:
            (typeof propertyDataDetails?.address?.ward === "object"
              ? propertyDataDetails?.address?.ward?.name || propertyDataDetails?.address?.ward?.code
              : propertyDataDetails?.address?.ward) ||
            (typeof propertyDataDetails?.address?.block === "object"
              ? propertyDataDetails?.address?.block?.name || propertyDataDetails?.address?.block?.code
              : propertyDataDetails?.address?.block) ||
            (typeof propertyDataDetails?.additionalDetails?.ward === "object"
              ? propertyDataDetails?.additionalDetails?.ward?.name || propertyDataDetails?.additionalDetails?.ward?.code
              : propertyDataDetails?.additionalDetails?.ward) ||
            (typeof propertyDataDetails?.additionalDetails?.block === "object"
              ? propertyDataDetails?.additionalDetails?.block?.name || propertyDataDetails?.additionalDetails?.block?.code
              : propertyDataDetails?.additionalDetails?.block) ||
            propertyDataDetails?.additionalDetails?.Block ||
            propertyDataDetails?.address?.additionalDetails?.ward ||
            propertyDataDetails?.address?.additionalDetails?.block ||
            propertyDataDetails?.address?.additionalDetails?.Block ||
            propertyDataDetails?.address?.Block ||
            propertyDataDetails?.address?.actualWard ||
            propertyDataDetails?.additionalDetails?.actualWard ||
            (typeof wsDataDetails?.property?.address?.ward === "object"
              ? wsDataDetails?.property?.address?.ward?.name || wsDataDetails?.property?.address?.ward?.code
              : wsDataDetails?.property?.address?.ward) ||
            (typeof wsDataDetails?.property?.address?.block === "object"
              ? wsDataDetails?.property?.address?.block?.name || wsDataDetails?.property?.address?.block?.code
              : wsDataDetails?.property?.address?.block) ||
            (typeof wsDataDetails?.additionalDetails?.ward === "object"
              ? wsDataDetails?.additionalDetails?.ward?.name || wsDataDetails?.additionalDetails?.ward?.code
              : wsDataDetails?.additionalDetails?.ward) ||
            (typeof wsDataDetails?.additionalDetails?.block === "object"
              ? wsDataDetails?.additionalDetails?.block?.name || wsDataDetails?.additionalDetails?.block?.code
              : wsDataDetails?.additionalDetails?.block) ||
            wsDataDetails?.additionalDetails?.actualWard ||
            wsDataDetails?.additionalDetails?.propertyAddress?.ward ||
            wsDataDetails?.additionalDetails?.propertyAddress?.block ||
            wsDataDetails?.additionalDetails?.propertyLocationDetails?.ward ||
            wsDataDetails?.additionalDetails?.propertyLocationDetails?.block ||
            (typeof propertyDataDetails?.address?.locality === "object"
              ? propertyDataDetails?.address?.locality?.ward || propertyDataDetails?.address?.locality?.block
              : null) ||
            t("NA"),
        },
        {
          title: "ASSEMBLY",
          value:
            (typeof propertyDataDetails?.address?.assembly === "object"
              ? propertyDataDetails?.address?.assembly?.name || propertyDataDetails?.address?.assembly?.code
              : propertyDataDetails?.address?.assembly) ||
            (typeof propertyDataDetails?.additionalDetails?.assembly === "object"
              ? propertyDataDetails?.additionalDetails?.assembly?.name || propertyDataDetails?.additionalDetails?.assembly?.code
              : propertyDataDetails?.additionalDetails?.assembly) ||
            propertyDataDetails?.address?.additionalDetails?.assembly?.name ||
            propertyDataDetails?.address?.additionalDetails?.assembly?.code ||
            propertyDataDetails?.address?.additionalDetails?.assembly ||
            propertyDataDetails?.address?.actualAssembly ||
            propertyDataDetails?.additionalDetails?.actualAssembly ||
            (typeof wsDataDetails?.property?.address?.assembly === "object"
              ? wsDataDetails?.property?.address?.assembly?.name || wsDataDetails?.property?.address?.assembly?.code
              : wsDataDetails?.property?.address?.assembly) ||
            wsDataDetails?.additionalDetails?.assembly ||
            wsDataDetails?.additionalDetails?.actualAssembly ||
            wsDataDetails?.additionalDetails?.propertyAddress?.assembly ||
            wsDataDetails?.additionalDetails?.propertyLocationDetails?.assembly ||
            t("NA"),
        },
        { title: "LANDMARK", value: propertyDataDetails?.address?.landmark || t("NA") },
        {
          title: "ZONE",
          value:
            (typeof propertyDataDetails?.address?.zone === "object"
              ? propertyDataDetails?.address?.zone?.name || propertyDataDetails?.address?.zone?.code
              : propertyDataDetails?.address?.zone) ||
            (typeof propertyDataDetails?.additionalDetails?.zone === "object"
              ? propertyDataDetails?.additionalDetails?.zone?.name || propertyDataDetails?.additionalDetails?.zone?.code
              : propertyDataDetails?.additionalDetails?.zone) ||
            propertyDataDetails?.address?.additionalDetails?.zone?.name ||
            propertyDataDetails?.address?.additionalDetails?.zone?.code ||
            propertyDataDetails?.address?.additionalDetails?.zone ||
            propertyDataDetails?.address?.actualZone ||
            propertyDataDetails?.additionalDetails?.actualZone ||
            (typeof wsDataDetails?.property?.address?.zone === "object"
              ? wsDataDetails?.property?.address?.zone?.name || wsDataDetails?.property?.address?.zone?.code
              : wsDataDetails?.property?.address?.zone) ||
            wsDataDetails?.additionalDetails?.zone ||
            wsDataDetails?.additionalDetails?.actualZone ||
            wsDataDetails?.additionalDetails?.propertyAddress?.zone ||
            wsDataDetails?.additionalDetails?.propertyLocationDetails?.zone ||
            t("NA"),
        },
        ...(() => {
          const getValidActual = (actualVal, baseVal) => {
            if (!actualVal) return null;
            const str = String(typeof actualVal === "object" ? actualVal?.name || actualVal?.code || "" : actualVal).trim();
            const baseStr = String(typeof baseVal === "object" ? baseVal?.name || baseVal?.code || "" : baseVal).trim();
            if (!str || str === "NA" || str === "null" || str === "undefined") return null;
            if (baseStr && str.toUpperCase() === baseStr.toUpperCase()) return null;
            return str;
          };

          const baseAsm =
            propertyDataDetails?.address?.assembly?.name ||
            propertyDataDetails?.address?.assembly?.code ||
            propertyDataDetails?.address?.assembly ||
            propertyDataDetails?.additionalDetails?.assembly?.name ||
            propertyDataDetails?.additionalDetails?.assembly?.code ||
            propertyDataDetails?.additionalDetails?.assembly ||
            propertyDataDetails?.address?.additionalDetails?.assembly ||
            wsDataDetails?.additionalDetails?.assembly ||
            "";
          const baseWrd =
            propertyDataDetails?.address?.block?.name ||
            propertyDataDetails?.address?.block?.code ||
            propertyDataDetails?.address?.block ||
            propertyDataDetails?.address?.ward?.name ||
            propertyDataDetails?.address?.ward?.code ||
            propertyDataDetails?.address?.ward ||
            propertyDataDetails?.additionalDetails?.ward ||
            propertyDataDetails?.additionalDetails?.block ||
            wsDataDetails?.additionalDetails?.ward ||
            "";
          const baseZn =
            propertyDataDetails?.address?.zone?.name ||
            propertyDataDetails?.address?.zone?.code ||
            propertyDataDetails?.address?.zone ||
            propertyDataDetails?.additionalDetails?.zone ||
            propertyDataDetails?.address?.additionalDetails?.zone ||
            wsDataDetails?.additionalDetails?.zone ||
            "";

          const actualAsm = getValidActual(
            propertyDataDetails?.address?.actualAssembly ||
              propertyDataDetails?.additionalDetails?.actualAssembly ||
              wsDataDetails?.property?.address?.actualAssembly ||
              wsDataDetails?.additionalDetails?.actualAssembly,
            baseAsm
          );
          const actualWrd = getValidActual(
            propertyDataDetails?.address?.actualWard ||
              propertyDataDetails?.additionalDetails?.actualWard ||
              wsDataDetails?.property?.address?.actualWard ||
              wsDataDetails?.additionalDetails?.actualWard,
            baseWrd
          );
          const actualZn = getValidActual(
            propertyDataDetails?.address?.actualZone ||
              propertyDataDetails?.additionalDetails?.actualZone ||
              wsDataDetails?.property?.address?.actualZone ||
              wsDataDetails?.additionalDetails?.actualZone,
            baseZn
          );

          const rows = [];
          if (actualAsm) {
            rows.push({
              title:
                t("COMMON_CURRENT_ASSEMBLY") &&
                t("COMMON_CURRENT_ASSEMBLY") !== "Assembly" &&
                t("COMMON_CURRENT_ASSEMBLY") !== "COMMON_CURRENT_ASSEMBLY"
                  ? t("COMMON_CURRENT_ASSEMBLY")
                  : "Actual Assembly",
              value: t(actualAsm),
            });
          }
          if (actualWrd) {
            rows.push({
              title:
                t("COMMON_CURRENT_WARD") && t("COMMON_CURRENT_WARD") !== "Ward" && t("COMMON_CURRENT_WARD") !== "COMMON_CURRENT_WARD"
                  ? t("COMMON_CURRENT_WARD")
                  : "Actual Ward",
              value: t(actualWrd),
            });
          }
          if (actualZn) {
            rows.push({
              title:
                t("COMMON_CURRENT_ZONE") && t("COMMON_CURRENT_ZONE") !== "Zone" && t("COMMON_CURRENT_ZONE") !== "COMMON_CURRENT_ZONE"
                  ? t("COMMON_CURRENT_ZONE")
                  : "Actual Zone",
              value: t(actualZn),
            });
          }
          return rows;
        })(),
      ],
    };

    const propertyWaterConnectionUseDetails = {
      title: "WS_PROPERTY_AND_WATER_CONNECTION_USE_DETAILS",
      asSectionHeader: true,
      values: [
        {
          title: "WS_CATEGORY_TYPE",
          value:
            propertyDataDetails?.additionalDetails?.categoryType?.i18nKey ||
            propertyDataDetails?.additionalDetails?.categoryType?.code ||
            propertyDataDetails?.additionalDetails?.categoryType ||
            propertyDataDetails?.additionalDetails?.waterConnectionUsageType ||
            wsDataDetails?.additionalDetails?.categoryType?.code ||
            wsDataDetails?.additionalDetails?.categoryType ||
            t("NA"),
        },
        {
          title: "WS_PROPERTY_CATEGORY",
          value:
            propertyDataDetails?.additionalDetails?.propertyCategory?.name ||
            propertyDataDetails?.additionalDetails?.propertyCategory?.code ||
            propertyDataDetails?.additionalDetails?.propertyCategory ||
            propertyDataDetails?.usageCategory ||
            wsDataDetails?.additionalDetails?.propertyCategory ||
            t("NA"),
        },
        {
          title: "WS_PROPERTY_TYPE",
          value:
            propertyDataDetails?.additionalDetails?.propertyType?.name ||
            propertyDataDetails?.additionalDetails?.propertyType?.code ||
            propertyDataDetails?.additionalDetails?.propertyType ||
            propertyDataDetails?.propertyType ||
            wsDataDetails?.additionalDetails?.propertyType ||
            t("NA"),
        },
        {
          title: "WS_NUMBER_OF_FLOORS",
          value:
            propertyDataDetails?.noOfFloors ||
            propertyDataDetails?.additionalDetails?.numberOfFloors ||
            propertyDataDetails?.additionalDetails?.noOfFloors ||
            wsDataDetails?.additionalDetails?.numberOfFloors ||
            wsDataDetails?.additionalDetails?.noOfFloors ||
            t("NA"),
        },
        {
          title: "WS_PLOT_AREA",
          value:
            propertyDataDetails?.additionalDetails?.plotArea ||
            propertyDataDetails?.landArea ||
            wsDataDetails?.additionalDetails?.plotArea ||
            t("NA"),
        },
        {
          title: "WS_BUILT_UP_AREA",
          value:
            propertyDataDetails?.additionalDetails?.builtUpArea ||
            propertyDataDetails?.superBuiltUpArea ||
            wsDataDetails?.additionalDetails?.builtUpArea ||
            t("NA"),
        },
        {
          title: "WS_HEIGHT_OF_THE_BUILDING(meters)",
          value:
            propertyDataDetails?.additionalDetails?.heightOfTheBuilding ||
            propertyDataDetails?.heightOfTheBuilding ||
            wsDataDetails?.additionalDetails?.heightOfTheBuilding ||
            t("NA"),
        },
        {
          title: "WS_SELECT_YEAR_OF_CONSTRUCTION",
          value:
            propertyDataDetails?.additionalDetails?.yearOfConstruction ||
            propertyDataDetails?.additionalDetails?.SelectYearofConstruction ||
            propertyDataDetails?.additionalDetails?.constructionYear ||
            wsDataDetails?.additionalDetails?.yearOfConstruction ||
            wsDataDetails?.additionalDetails?.SelectYearofConstruction ||
            t("NA"),
        },
        ...(propertyDataDetails?.additionalDetails?.numberOfRooms || wsDataDetails?.additionalDetails?.numberOfRooms
          ? [
              {
                title: "WS_NUMBER_OF_ROOMS",
                value:
                  propertyDataDetails?.additionalDetails?.numberOfRooms ||
                  propertyDataDetails?.additionalDetails?.NumberofRooms ||
                  wsDataDetails?.additionalDetails?.numberOfRooms ||
                  wsDataDetails?.additionalDetails?.NumberofRooms,
              },
            ]
          : []),
      ],
    };
    const dwellingPropertyTypes = [
      "Apartment",
      "DDAFlats",
      "GovtFlats",
      "Bungalows",
      "FlatOrApartment",
      "GroupHousingSociety",
      "JJSLUMS",
      "IndividualHouse",
      "BuiltUp.GroupHousingSociety",
      "BuiltUp.JJSLUMS",
      "BuiltUp.IndividualHouse",
    ];
    const isPropResidential = String(
      propertyDataDetails?.additionalDetails?.propertyCategory?.code ||
        propertyDataDetails?.additionalDetails?.propertyCategory?.name ||
        propertyDataDetails?.additionalDetails?.propertyCategory ||
        propertyDataDetails?.propertyCategory ||
        propertyDataDetails?.usageCategory ||
        propertyDataDetails?.propertyType ||
        ""
    )
      .toUpperCase()
      .includes("RESIDENTIAL");
    const dwellingUnitsVal =
      propertyDataDetails?.additionalDetails?.numberOfDwellingUnits ??
      propertyDataDetails?.additionalDetails?.noOfDwellingUnits ??
      propertyDataDetails?.additionalDetails?.NumberofDwellingUnits;
    if (
      isPropResidential &&
      dwellingUnitsVal !== undefined &&
      dwellingUnitsVal !== null &&
      dwellingUnitsVal !== "" &&
      dwellingUnitsVal !== "NA" &&
      dwellingUnitsVal !== "N/A"
    ) {
      propertyWaterConnectionUseDetails.values.push({
        title: "WS_NUMBER_OF_DWELLING_UNITS",
        value: dwellingUnitsVal,
      });
    }

    if (
      propertyDataDetails?.additionalDetails?.propertyType === "HOSPITAL_NURSING_HOME" ||
      propertyDataDetails?.additionalDetails?.propertyType === "HospitalNursingHome"
    ) {
      propertyWaterConnectionUseDetails.values.push({
        title: "WS_NUMBER_OF_BEDS",
        value: propertyDataDetails?.additionalDetails?.hospitalBeds || t("NA"),
      });
    }

    const rawQuestions =
      propertyDataDetails?.additionalDetails?.questions ||
      propertyDataDetails?.additionalDetails?.questionAnswers ||
      propertyDataDetails?.additionalDetails?.propertyQuestions ||
      propertyDataDetails?.questions ||
      wsDataDetails?.additionalDetails?.questions ||
      wsDataDetails?.additionalDetails?.questionAnswers ||
      [];
    if (Array.isArray(rawQuestions) && rawQuestions.length > 0) {
      rawQuestions.forEach((item, index) => {
        if (!item) return;
        let qText =
          typeof item === "object"
            ? item.question || item.questionText || item.title || item.name || `Question ${index + 1}`
            : `Question ${index + 1}`;
        let aText = "";
        const rawAns = typeof item === "object" ? (item.answer !== undefined ? item.answer : item.value !== undefined ? item.value : "") : item;
        if (typeof rawAns === "object" && rawAns !== null) {
          aText = rawAns.name || rawAns.value || rawAns.code || JSON.stringify(rawAns);
        } else {
          aText = String(rawAns !== null && rawAns !== undefined ? rawAns : "");
        }
        const trimmedQ = String(qText || "").trim();
        const directTrans = t(trimmedQ);
        const snakeKey = `WS_${trimmedQ
          .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
          .replace(/[\s-]+/g, "_")
          .toUpperCase()}`;
        const snakeTrans = t(snakeKey);
        const displayLabel =
          directTrans && directTrans !== trimmedQ
            ? directTrans
            : snakeTrans && snakeTrans !== snakeKey
            ? snakeTrans
            : trimmedQ.toLowerCase().startsWith("question")
            ? trimmedQ
            : trimmedQ
                .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
                .replace(/[_-]+/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .replace(/\b\w/g, (c) => c.toUpperCase());
        propertyWaterConnectionUseDetails.values.push({
          title: displayLabel,
          value: aText.trim() ? aText : t("NA"),
        });
      });
    }

    const isInfraChargesPaidVal =
      propertyDataDetails?.additionalDetails?.isInfraChargesPaid ||
      wsDataDetails?.property?.additionalDetails?.isInfraChargesPaid ||
      wsDataDetails?.additionalDetails?.isInfraChargesPaid;
    const isPrevConnExistVal =
      propertyDataDetails?.additionalDetails?.isPreviousWaterConnectionExist ||
      wsDataDetails?.property?.additionalDetails?.isPreviousWaterConnectionExist ||
      wsDataDetails?.additionalDetails?.isPreviousWaterConnectionExist;
    if (isInfraChargesPaidVal) {
      propertyWaterConnectionUseDetails.values.push({
        title: "WS_INFRA_CHARGES_PREVIOUSLY_PAID",
        value: isInfraChargesPaidVal === "YES" ? t("CS_COMMON_YES") || "Yes" : t("CS_COMMON_NO") || "No",
      });
    }
    if (isInfraChargesPaidVal === "NO" && isPrevConnExistVal) {
      propertyWaterConnectionUseDetails.values.push({
        title: "WS_PREVIOUS_WATER_CONNECTION_EXIST",
        value: isPrevConnExistVal === "YES" ? t("CS_COMMON_YES") || "Yes" : t("CS_COMMON_NO") || "No",
      });
    }

    const propCatCode = String(
      propertyDataDetails?.additionalDetails?.propertyCategory?.code ||
        propertyDataDetails?.additionalDetails?.propertyCategory?.name ||
        propertyDataDetails?.additionalDetails?.propertyCategory ||
        propertyDataDetails?.propertyCategory ||
        propertyDataDetails?.usageCategory ||
        wsDataDetails?.additionalDetails?.propertyCategory?.code ||
        wsDataDetails?.additionalDetails?.propertyCategory?.name ||
        wsDataDetails?.additionalDetails?.propertyCategory ||
        wsDataDetails?.property?.additionalDetails?.propertyCategory?.code ||
        wsDataDetails?.property?.additionalDetails?.propertyCategory ||
        wsDataDetails?.property?.propertyCategory ||
        ""
    )
      .toUpperCase()
      .trim();
    const isInst = propCatCode === "INSTITUTIONAL";
    const mixedOccupancyRows =
      (Array.isArray(propertyDataDetails?.additionalDetails?.mixedOccupancyDetails) &&
        propertyDataDetails.additionalDetails.mixedOccupancyDetails.length > 0 &&
        propertyDataDetails.additionalDetails.mixedOccupancyDetails) ||
      (Array.isArray(wsDataDetails?.property?.additionalDetails?.mixedOccupancyDetails) &&
        wsDataDetails.property.additionalDetails.mixedOccupancyDetails.length > 0 &&
        wsDataDetails.property.additionalDetails.mixedOccupancyDetails) ||
      (Array.isArray(wsDataDetails?.additionalDetails?.mixedOccupancyDetails) &&
        wsDataDetails.additionalDetails.mixedOccupancyDetails.length > 0 &&
        wsDataDetails.additionalDetails.mixedOccupancyDetails) ||
      [];

    if (isInst && mixedOccupancyRows.length > 0) {
      propertyWaterConnectionUseDetails.belowComponent = () => (
        <div style={{ marginTop: "20px", marginBottom: "30px" }}>
          <div style={{ fontSize: "24px", fontWeight: "700", color: "#0b0c0c", marginBottom: "12px" }}>
            {t("WS_MIXED_OCCUPANCY_DETAILS") || "Mixed Occupancy Details"}
          </div>
          <div style={{ overflowX: "auto", border: "1px solid #e0e0e0", borderRadius: "4px", marginTop: "10px" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "14px" }}>
              <thead>
                <tr style={{ backgroundColor: "#f3f4f6", borderBottom: "2px solid #e5e7eb" }}>
                  <th style={{ padding: "10px 14px", width: "40px" }}>{t("CS_COMMON_S_NO") || "S.No."}</th>
                  <th style={{ padding: "10px 14px" }}>{t("WS_PROPERTY_TYPE") || "Property Type"}</th>
                  <th style={{ padding: "10px 14px" }}>{t("WS_BUILT_UP_AREA") || "Built-up Area (sq. meter)"}</th>
                  <th style={{ padding: "10px 14px" }}>{t("WS_HEIGHT_OF_THE_BUILDING_METERS") || "Height of the Building (meter)"}</th>
                </tr>
              </thead>
              <tbody>
                {mixedOccupancyRows.map((row, idx) => (
                  <tr
                    key={`mixed_emp_app_details_row_${idx}`}
                    style={{ borderBottom: "1px solid #f0f0f0", backgroundColor: idx % 2 === 0 ? "#ffffff" : "#fafafa" }}
                  >
                    <td style={{ padding: "10px 14px" }}>{idx + 1}</td>
                    <td style={{ padding: "10px 14px", fontWeight: "600", color: "#0b0c0c" }}>
                      {row.propertyTypeName || row.propertyType?.name || row.propertyTypeCode}
                    </td>
                    <td style={{ padding: "10px 14px" }}>{row.builtUpArea} sq. meter</td>
                    <td style={{ padding: "10px 14px" }}>{row.heightOfTheBuilding} meter</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    const isMutationApp = Boolean(
      wsDataDetails?.applicationType?.includes("MUTATION") ||
        wsDataDetails?.applicationStatus?.includes("MUTATION") ||
        wsDataDetails?.additionalDetails?.reasonForNameChange ||
        wsDataDetails?.additionalDetails?.relationshipWithExistingConsumer ||
        workFlowDataDetails?.ProcessInstances?.[0]?.businessService?.toLowerCase()?.includes("mutation") ||
        workFlowDataDetails?.ProcessInstances?.[0]?.state?.state?.includes("MUTATION") ||
        workFlowDataDetails?.ProcessInstances?.[0]?.state?.applicationStatus?.includes("MUTATION") ||
        workflowDetails?.ProcessInstances?.[0]?.businessService?.toLowerCase()?.includes("mutation") ||
        workflowDetails?.ProcessInstances?.[0]?.state?.state?.includes("MUTATION") ||
        workflowDetails?.ProcessInstances?.[0]?.state?.applicationStatus?.includes("MUTATION")
    );
    const uuid = wsDataDetails?.connectionHolders?.[0]?.uuid;
    const applicationNoForPrivacy = wsDataDetails?.applicationNo;
    const appTypeRaw =
      wsDataDetails?.additionalDetails?.applicantType?.code ||
      wsDataDetails?.additionalDetails?.applicantType?.name ||
      wsDataDetails?.additionalDetails?.applicantType?.i18nKey ||
      wsDataDetails?.additionalDetails?.applicantType ||
      wsDataDetails?.applicantType ||
      "";
    const isAuthRepApp = String(appTypeRaw).toLowerCase().includes("authorized") || String(appTypeRaw).toLowerCase().includes("representative");
    const connectionHolderTitle = isAuthRepApp ? t("WS_APPLICANT_DETAILS_AUTHORIZED_REPRESENTATIVE") : t("WS_CONNECTION_HOLDER_DETAILS");

    const connectionHolderDetails = {
      title: connectionHolderTitle,
      asSectionHeader: true,
      values:
        wsDataDetails?.connectionHolders?.length > 0
          ? [
              { title: "WS_OWN_DETAIL_NAME", value: wsDataDetails?.connectionHolders?.[0]?.name || t("NA") },
              ...(!isMutationApp
                ? [
                    {
                      title: "WS_OWN_DETAIL_MIDDLE_NAME",
                      value: wsDataDetails?.connectionHolders?.[0]?.middleName || t("NA"),
                    },
                    {
                      title: "WS_OWN_DETAIL_LAST_NAME",
                      value: wsDataDetails?.connectionHolders?.[0]?.lastName || t("NA"),
                    },
                  ]
                : []),
              {
                title: "WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.gender,
                privacy: {
                  uuid: uuid,
                  fieldName: ["gender"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].gender"
                        : "SewerageConnections[0].connectionHolders[0].gender",
                    isArray: false,
                  },
                },
              },
              {
                title: "CORE_COMMON_MOBILE_NUMBER",
                value: wsDataDetails?.connectionHolders?.[0]?.mobileNumber,
                privacy: {
                  uuid: uuid,
                  fieldName: ["connectionHoldersMobileNumber"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].mobileNumber"
                        : "SewerageConnections[0].connectionHolders[0].mobileNumber",
                    isArray: false,
                  },
                },
              },
              ...(!isMutationApp
                ? [
                    /*
              {
                title: "WS_OWN_DETAIL_GUARDIAN_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.fatherOrHusbandName,
                privacy: {
                  uuid: uuid,
                  fieldName: ["fatherOrHusbandName"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].fatherOrHusbandName"
                        : "SewerageConnections[0].connectionHolders[0].fatherOrHusbandName",
                    isArray: false,
                  },
                },
              },
              {
                title: "WS_CONN_HOLDER_OWN_DETAIL_RELATION_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.relationship,
                privacy: {
                  uuid: uuid,
                  fieldName: ["relationship"],
                  model: "WnSConnection",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].relationship"
                        : "SewerageConnections[0].connectionHolders[0].relationship",
                    isArray: false,
                  },
                },
              },
              */
                  ]
                : []),
              {
                title: "WS_EMAIL_ID",
                value: wsDataDetails?.connectionHolders?.[0]?.emailId,
                privacy: {
                  uuid: uuid,
                  fieldName: ["connectionHoldersEmailId"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].emailId"
                        : "SewerageConnections[0].connectionHolders[0].emailId",
                    isArray: false,
                  },
                },
              },
            ]
          : [{ title: "WS_CONN_HOLDER_SAME_AS_OWNER_DETAILS", value: t("SCORE_YES") }],
    };

    // Group documents by category for structured display
    const allDocs = wsDataDetails?.documents || [];
    let identityDoc = allDocs.find(
      (d) =>
        d?.documentType?.includes("IDENTITYPROOF") ||
        d?.documentType?.includes("IDENTITY") ||
        ["AADHAAR", "PAN_CARD", "PASSPORT", "VOTER_ID_CARD", "DRIVING_LICENSE", "ANY_OTHER_GOVT_ID"].includes(d?.documentType)
    );
    let ownershipDoc = allDocs.find(
      (d) =>
        d?.documentType?.includes("ADDRESSPROOF") ||
        d?.documentType?.includes("OWNERSHIP") ||
        d?.documentType?.includes("PROPERTY") ||
        [
          "REGISTERED_SALE_DEED",
          "CONVEYANCE_DEED",
          "GIFT_DEED",
          "WILL",
          "RELINQUISHMENT_DEED",
          "MUTATION_CERTIFICATE",
          "GPA",
          "ALLOTMENT_LETTER",
          "ELECTRICITY_BILL",
          "WATER_BILL",
        ].includes(d?.documentType)
    );
    // Applicant Photo is captured in the citizen upload flow but is not displayed in employee application details.
    const applicantPhoto = null;
    const signatureDoc =
      allDocs.find((d) => d?.documentType?.includes("SIGNATURE") || d?.documentType?.includes("SIGN")) ||
      (wsDataDetails?.additionalDetails?.signatureFileStoreId
        ? {
            documentType: "OWNER.SIGNATURE",
            fileStoreId: wsDataDetails?.additionalDetails?.signatureFileStoreId,
            fileName: wsDataDetails?.additionalDetails?.signatureFileName || "signature.png",
          }
        : wsDataDetails?.additionalDetails?.signature
        ? {
            documentType: "OWNER.SIGNATURE",
            fileStoreId: wsDataDetails?.additionalDetails?.signature,
            fileName: wsDataDetails?.additionalDetails?.signatureFileName || "signature.png",
          }
        : null);

    const employeeIdDoc =
      allDocs.find(
        (d) => d?.documentType === "OWNER.DJB_EMPLOYEE_ID" || d?.documentType?.includes("DJB_EMPLOYEE") || d?.documentType?.includes("EMPLOYEE_ID")
      ) ||
      (wsDataDetails?.additionalDetails?.employeeDocumentId || wsDataDetails?.additionalDetails?.employeeDocument
        ? {
            documentType: "OWNER.DJB_EMPLOYEE_ID",
            fileStoreId: wsDataDetails?.additionalDetails?.employeeDocumentId || wsDataDetails?.additionalDetails?.employeeDocument,
            fileName: "Employee_ID_Document",
          }
        : null);

    if (isMutationApp) {
      // Strictly use documents from wsDataDetails.documents API array only
    }

    const unmappedDocs = allDocs.filter(
      (d) =>
        d?.id !== identityDoc?.id &&
        d?.id !== ownershipDoc?.id &&
        d?.id !== applicantPhoto?.id &&
        d?.id !== signatureDoc?.id &&
        d?.id !== employeeIdDoc?.id &&
        d?.fileStoreId !== employeeIdDoc?.fileStoreId &&
        !d?.documentType?.includes("DJB_EMPLOYEE") &&
        !d?.documentType?.includes("EMPLOYEE_ID") &&
        !d?.documentType?.includes("SIGNATURE") &&
        !d?.documentType?.includes("SIGN") &&
        !d?.documentType?.includes("METER_PHOTO") &&
        !d?.documentType?.includes("METER_WARRANTY") &&
        !d?.documentType?.includes("METER") &&
        !d?.documentType?.includes("SEWER") &&
        !d?.documentType?.includes("STP") &&
        !d?.documentType?.includes("RAIN") &&
        !d?.documentType?.includes("HARVEST")
    );

    const isInvalidDocVal = (val, d) => {
      if (!val || typeof val !== "string") return true;
      const trimmed = val.trim();
      if (
        !trimmed ||
        trimmed.toUpperCase() === "NA" ||
        trimmed.toUpperCase() === "NULL" ||
        trimmed.toUpperCase() === "UNDEFINED" ||
        trimmed.toUpperCase() === "NONE" ||
        trimmed === "-"
      ) {
        return true;
      }
      const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
      if (uuidRegex.test(trimmed)) return true;
      if (/^[0-9a-fA-F]{32}$/.test(trimmed)) return true;
      if (d?.fileStoreId && trimmed === String(d.fileStoreId).trim()) return true;
      if (d?.id && trimmed === String(d.id).trim()) return true;
      return false;
    };

    const getCleanDocNumber = (candidates, d) => {
      for (const c of candidates) {
        if (c && !isInvalidDocVal(c, d)) {
          return String(c).trim();
        }
      }
      return "NA";
    };

    const maskDocNumber = (val) => {
      if (!val || val === "NA") return val || "";
      const str = String(val).trim();
      if (!str || str === "NA") return str;
      if (str.length <= 4) return str;
      return "*".repeat(str.length - 4) + str.slice(-4);
    };

    const getMaskedMeterNumber = (meter) => {
      if (!meter || meter === "NA") return t("NA");
      const str = String(meter).trim();
      if (str.length <= 4) return "****";
      return `******${str.slice(-4)}`;
    };

    const getMaskedName = (name) => {
      if (!name) return t("NA");
      return String(name)
        .split("")
        .map((char, index) => (index % 2 === 1 && char !== " " ? "*" : char))
        .join("");
    };

    const getMaskedPhone = (phone) => {
      if (!phone || String(phone).length < 10) return t("NA");
      const str = String(phone).replace(/\D/g, "").slice(-10);
      return `******${str.slice(-4)}`;
    };

    const getRelationshipName = (code) => {
      if (!code) return t("NA");
      if (code?.code) return t(code.i18nKey || code.name || code.code);
      const map = { BLOOD_RELATION: t("Blood Relation"), LEGAL_HEIR: t("Legal Heir"), OTHER: t("Other") };
      return map[code] || t(code);
    };

    const getReasonName = (code) => {
      if (!code) return t("NA");
      if (code?.code) return t(code.i18nKey || code.name || code.code);
      const map = { SALE_PURCHASE: t("Purchase of Property"), DEVOLUTION_INHERITANCE: t("Inheritance"), OTHER: t("Devolution/Other") };
      return map[code] || t(code);
    };

    const otherDocsValues = unmappedDocs.map((d) => {
      const isPreExistingDoc = d?.documentType?.includes("PRE_EXISTING_CONSTRUCTION") || d?.documentType === "INFRA_CHARGES_RECEIPT";
      const isInfraPaidDoc =
        (propertyDataDetails?.additionalDetails?.isInfraChargesPaid ||
          wsDataDetails?.property?.additionalDetails?.isInfraChargesPaid ||
          wsDataDetails?.additionalDetails?.isInfraChargesPaid) === "YES";
      const isStp = !isPreExistingDoc && (d?.documentType?.includes("SEWER") || d?.documentType?.includes("STP"));
      const isRwh = !isPreExistingDoc && (d?.documentType?.includes("RAIN") || d?.documentType?.includes("HARVEST"));
      const isOtherDoc =
        !isPreExistingDoc &&
        (d?.documentType?.includes("OTHER_DOCUMENTS") || d?.documentType?.includes("OTHERDOCUMENTS") || d?.documentType?.includes("OTHER"));
      const cleanNum = getCleanDocNumber(
        [
          d?.documentUid,
          d?.documentNumber,
          isPreExistingDoc ? wsDataDetails?.additionalDetails?.infraReceiptNumber || wsDataDetails?.additionalDetails?.preExistenceProofNumber : null,
          isOtherDoc || isStp ? wsDataDetails?.additionalDetails?.otherDocumentNumber || wsDataDetails?.additionalDetails?.otherDocumentRemark : null,
        ],
        d
      );
      return {
        title: isPreExistingDoc
          ? isInfraPaidDoc
            ? "WS_INFRA_RECEIPT_DOC_TYPE"
            : "WS_PREEXISTENCE_PROOF_DOC_TYPE"
          : d?.documentType?.includes("ELECTRICITY")
          ? "WS_ELECTRICITY_BILL"
          : d?.documentType?.includes("PLUMBER")
          ? "WS_PLUMBER_REPORT"
          : d?.documentType?.includes("BUILDING")
          ? "WS_BUILDING_PLAN"
          : d?.documentType?.includes("TAX")
          ? "WS_PROPERTY_TAX"
          : isStp
          ? "WS_SEWER_TREATMENT_PLANT_CERTIFICATE"
          : isRwh
          ? "WS_RAIN_WATER_HARVESTING_CERTIFICATE"
          : "WS_OTHER_DOCUMENTS",
        categoryLabel: isPreExistingDoc
          ? isInfraPaidDoc
            ? "Receipt for Infra Document"
            : "Document Proving Property Pre-existed at Time of Connection"
          : isStp
          ? "Sewer Treatment Plant (STP) Certificate"
          : isRwh
          ? "Rain Water Harvesting Certificate"
          : "Other Documents",
        documentType: d?.documentType,
        documentUid: isPreExistingDoc ? cleanNum : "",
        documentNumber: isPreExistingDoc ? cleanNum : "",
        fileStoreId: d?.fileStoreId,
        numberLabel: isPreExistingDoc ? (isInfraPaidDoc ? "Infra Receipt Number" : "Document Number") : "",
        originalDoc: d,
      };
    });

    const employeeIdDocValue = employeeIdDoc
      ? {
          title: "WS_DJB_EMPLOYEE_ID",
          categoryLabel: "Employee ID Card",
          documentType: employeeIdDoc?.documentType || "OWNER.DJB_EMPLOYEE_ID",
          documentUid: "",
          documentNumber: "",
          fileStoreId: employeeIdDoc?.fileStoreId,
          numberLabel: "",
          isPhoto: false,
          originalDoc: employeeIdDoc,
        }
      : null;

    const meterPhotoDocObj =
      (wsDataDetails?.documents || []).find((d) => d?.documentType === "METER_PHOTO" || d?.documentType?.includes("METER_PHOTO")) ||
      (wsDataDetails?.additionalDetails?.meterPhotoFileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterPhotoFileStoreId, documentType: "METER_PHOTO" }
        : null) ||
      (wsDataDetails?.additionalDetails?.meterPhoto?.fileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterPhoto?.fileStoreId, documentType: "METER_PHOTO" }
        : null);

    const meterWarrantyDocObj =
      (wsDataDetails?.documents || []).find(
        (d) =>
          d?.documentType === "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" ||
          d?.documentType?.includes("METER_WARRANTY") ||
          d?.documentType?.includes("WARRANTY") ||
          d?.documentType?.includes("TESTING_REPORT") ||
          d?.documentType?.includes("INVOICE")
      ) ||
      (wsDataDetails?.additionalDetails?.meterWarrantyFileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterWarrantyFileStoreId, documentType: "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" }
        : null) ||
      (wsDataDetails?.additionalDetails?.meterWarranty?.fileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterWarranty?.fileStoreId, documentType: "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" }
        : null);

    const meterPhotoDocValue = meterPhotoDocObj?.fileStoreId
      ? {
          title: "WS_METER_PHOTO_UPLOAD_LABEL",
          categoryLabel: "Meter Photo",
          documentType: meterPhotoDocObj?.documentType || "METER_PHOTO",
          documentUid: "",
          documentNumber: "",
          fileStoreId: meterPhotoDocObj?.fileStoreId,
          numberLabel: "",
          isPhoto: true,
          originalDoc: meterPhotoDocObj,
        }
      : null;

    const meterWarrantyDocValue = meterWarrantyDocObj?.fileStoreId
      ? {
          title: "WS_METER_WARRANTY_REPORT_INVOICE_LABEL",
          categoryLabel: "Meter Warranty Card, Testing Report, Invoice",
          documentType: meterWarrantyDocObj?.documentType || "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE",
          documentUid: "",
          documentNumber: "",
          fileStoreId: meterWarrantyDocObj?.fileStoreId,
          numberLabel: "",
          isPhoto: false,
          originalDoc: meterWarrantyDocObj,
        }
      : null;

    const documentDetails = {
      title: "WS_DOCUMENTS",
      asSectionHeader: true,
      additionalDetails: {
        documents: [
          {
            title: "",
            values: isMutationApp
              ? allDocs
                  .filter((d) => {
                    if (!d?.fileStoreId || d?.status === "INACTIVE") return false;
                    const dt = (d?.documentType || "").toUpperCase();
                    return !dt.includes("METER") && !dt.includes("SIGNATURE") && !dt.includes("SIGN");
                  })
                  .map((d) => {
                    const dt = (d?.documentType || "").toUpperCase();
                    const isIdentity =
                      dt.includes("IDENTITY") ||
                      dt.includes("AADHAAR") ||
                      dt.includes("PAN") ||
                      dt.includes("VOTER") ||
                      dt.includes("DRIVING") ||
                      dt.includes("PASSPORT");
                    const docNum = getCleanDocNumber([d?.documentNumber, d?.documentUid], d);
                    const cleanNum = docNum && docNum !== "NA" ? docNum : "";
                    return {
                      title: isIdentity ? "WS_IDENTITY_PROOF" : "WS_REASON_BASED_DOCUMENT",
                      categoryLabel: isIdentity ? "Proof of Identity" : "Supporting Document",
                      documentType: d?.documentType,
                      documentUid: cleanNum,
                      documentNumber: cleanNum,
                      fileStoreId: d?.fileStoreId,
                      numberLabel: isIdentity ? "Identity Proof Document Number" : "",
                      originalDoc: d,
                    };
                  })
              : [
                  identityDoc
                    ? {
                        title: "WS_IDENTITY_PROOF",
                        categoryLabel: "Proof of Identity",
                        documentType: identityDoc?.documentType,
                        documentUid: getCleanDocNumber(
                          [
                            wsDataDetails?.additionalDetails?.identityProofDocumentNumber,
                            wsDataDetails?.additionalDetails?.identityProofNumber,
                            identityDoc?.documentNumber,
                            identityDoc?.documentUid,
                          ],
                          identityDoc
                        ),
                        documentNumber: getCleanDocNumber(
                          [
                            wsDataDetails?.additionalDetails?.identityProofDocumentNumber,
                            wsDataDetails?.additionalDetails?.identityProofNumber,
                            identityDoc?.documentNumber,
                            identityDoc?.documentUid,
                          ],
                          identityDoc
                        ),
                        fileStoreId: identityDoc?.fileStoreId,
                        numberLabel: "Identity Proof Document Number",
                        originalDoc: identityDoc,
                      }
                    : null,
                  ownershipDoc
                    ? {
                        title: "WS_OWNERSHIP_PROOF",
                        categoryLabel: "Proof of Ownership",
                        documentType: ownershipDoc?.documentType || "",
                        documentUid: getCleanDocNumber(
                          [wsDataDetails?.additionalDetails?.ownershipDocumentNumber, ownershipDoc?.documentNumber, ownershipDoc?.documentUid],
                          ownershipDoc
                        ),
                        documentNumber: getCleanDocNumber(
                          [wsDataDetails?.additionalDetails?.ownershipDocumentNumber, ownershipDoc?.documentNumber, ownershipDoc?.documentUid],
                          ownershipDoc
                        ),
                        fileStoreId: ownershipDoc?.fileStoreId,
                        numberLabel: "Ownership Proof Document Number",
                        originalDoc: ownershipDoc,
                      }
                    : null,
                  ...otherDocsValues,
                  meterPhotoDocValue,
                  meterWarrantyDocValue,
                  signatureDoc
                    ? {
                        title: "WS_APPLICANT_SIGNATURE",
                        categoryLabel: "Applicant Signature",
                        documentType: signatureDoc?.documentType || "OWNER.SIGNATURE",
                        documentUid: "",
                        documentNumber: "",
                        fileStoreId: signatureDoc?.fileStoreId,
                        numberLabel: "",
                        isPhoto: false,
                        originalDoc: signatureDoc,
                      }
                    : null,
                ].filter(Boolean),
          },
        ],
      },
    };

    const AdditionalDetailsByWS = {
      title: "",
      isWaterConnectionDetails: true,
      additionalDetails: {
        values: [],
        connectionDetails: (() => {
          const connType =
            wsDataDetails?.additionalDetails?.connectionType?.code ||
            wsDataDetails?.additionalDetails?.connectionType ||
            wsDataDetails?.connectionType;
          const isTemp = connType === "Temporary" || connType === "TEMPORARY";
          const isNonDomestic =
            wsDataDetails?.additionalDetails?.categoryType?.code === "NON_DOMESTIC" ||
            wsDataDetails?.additionalDetails?.categoryType === "NON_DOMESTIC" ||
            wsDataDetails?.additionalDetails?.categoryType === "Non-Domestic";
          const domesticType = wsDataDetails?.additionalDetails?.domesticType?.code || wsDataDetails?.additionalDetails?.domesticType;
          const isOrg = domesticType === "ORGANIZATION";

          let fields = [
            {
              title: "WS_SERVICE_TYPE",
              value: wsDataDetails?.additionalDetails?.serviceType?.code
                ? t(
                    wsDataDetails?.additionalDetails?.serviceType?.i18nKey ||
                      `WS_APPLICATION_TYPE_${wsDataDetails?.additionalDetails?.serviceType?.code}`,
                    wsDataDetails?.additionalDetails?.serviceType?.name?.trim() ||
                      wsDataDetails?.additionalDetails?.serviceType?.code.replace(/_/g, " ")
                  )
                : wsDataDetails?.applicationType
                ? t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType}`)
                : t("NA"),
            },
            /* {
              title: "WS_CATEGORY_TYPE",
              value: wsDataDetails?.additionalDetails?.categoryType?.code
                ? t(`WS_CATEGORY_${wsDataDetails?.additionalDetails?.categoryType?.code}`)
                : wsDataDetails?.additionalDetails?.categoryType
                  ? t(`WS_CATEGORY_${wsDataDetails?.additionalDetails?.categoryType}`)
                  : t("NA"),
            }, */
            /* {
              title: "WS_SERV_DETAIL_CONN_TYPE",
              value: connType
                ? connType === "Temporary" || connType === "Permanent"
                  ? t(`WS_CONNECTION_${stringReplaceAll(connType, " ", "_")}`)
                  : t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(connType?.toUpperCase(), " ", "_")}`)
                : t("NA"),
            }, */
          ];

          if (isTemp) {
            fields.push({
              title: "WS_TEMPORARY_TYPE",
              value: wsDataDetails?.additionalDetails?.temporaryType?.code
                ? t(wsDataDetails?.additionalDetails?.temporaryType?.code)
                : wsDataDetails?.additionalDetails?.temporaryType
                ? t(wsDataDetails?.additionalDetails?.temporaryType)
                : wsDataDetails?.additionalDetails?.temporaryConnection?.code
                ? t(wsDataDetails?.additionalDetails?.temporaryConnection?.code)
                : wsDataDetails?.additionalDetails?.temporaryConnection
                ? t(wsDataDetails?.additionalDetails?.temporaryConnection)
                : t("NA"),
            });
          }

          /* fields.push({
            title: "WS_WATER_DEMAND_TYPE",
            value: wsDataDetails?.additionalDetails?.waterDemandType?.code
              ? t(`WS_WATER_DEMAND_${wsDataDetails?.additionalDetails?.waterDemandType?.code}`)
              : wsDataDetails?.additionalDetails?.waterDemandType
                ? t(`WS_WATER_DEMAND_${wsDataDetails?.additionalDetails?.waterDemandType}`)
                : t("NA"),
          }); */

          fields.push({
            title: "WS_APPLICANT_TYPE",
            value: wsDataDetails?.additionalDetails?.applicantType?.code
              ? t(`WS_APPLICANT_${wsDataDetails?.additionalDetails?.applicantType?.code}`)
              : wsDataDetails?.additionalDetails?.applicantType
              ? t(`WS_APPLICANT_${wsDataDetails?.additionalDetails?.applicantType}`)
              : t("NA"),
          });

          const authRepName =
            wsDataDetails?.additionalDetails?.authorizedRepresentativeName ||
            wsDataDetails?.connectionDetails?.[0]?.authorizedRepresentativeName ||
            wsDataDetails?.ConnectionDetails?.[0]?.authorizedRepresentativeName ||
            wsDataDetails?.authorizedRepresentativeName;

          const authRepDesig =
            wsDataDetails?.additionalDetails?.authorizedRepresentativeDesignation ||
            wsDataDetails?.connectionDetails?.[0]?.authorizedRepresentativeDesignation ||
            wsDataDetails?.ConnectionDetails?.[0]?.authorizedRepresentativeDesignation ||
            wsDataDetails?.authorizedRepresentativeDesignation;

          const authRepMobile =
            wsDataDetails?.additionalDetails?.authorizedRepresentativeMobileNumber ||
            wsDataDetails?.additionalDetails?.authorizedMobileNumber ||
            wsDataDetails?.connectionDetails?.[0]?.authorizedRepresentativeMobileNumber ||
            wsDataDetails?.ConnectionDetails?.[0]?.authorizedRepresentativeMobileNumber ||
            wsDataDetails?.authorizedRepresentativeMobileNumber;

          if (authRepName || authRepDesig || authRepMobile) {
            if (authRepName) {
              fields.push({
                title: "Authorized Representative Name",
                value: authRepName,
              });
            }
            if (authRepDesig) {
              fields.push({
                title: "Authorized Representative Designation",
                value: authRepDesig,
              });
            }
            if (authRepMobile) {
              fields.push({
                title: "Authorized Representative Mobile Number",
                value: authRepMobile,
              });
            }
          }

          const rawAddressType =
            wsDataDetails?.additionalDetails?.addressType || wsDataDetails?.ConnectionDetails?.[0]?.addressType || wsDataDetails?.addressType;
          if (rawAddressType) {
            const addrType = String(rawAddressType?.code || rawAddressType).toUpperCase();
            fields.push({
              title: "WS_Billing_Address_Type",
              value: addrType === "PERMANENT" ? "Permanent" : addrType === "CORRESPONDENCE" ? "Correspondence" : t(addrType) || t("NA"),
            });
          }

          /* fields.push({
            title: isNonDomestic ? "WS_NON_DOMESTIC_TYPE" : "WS_DOMESTIC_TYPE",
            value: domesticType ? t(`WS_DOMESTIC_TYPE_${domesticType}`) : t("NA"),
          }); */

          if (isOrg) {
            fields.push({
              title: "WS_DEPARTMENT_TYPE",
              value: wsDataDetails?.additionalDetails?.departmentType?.code
                ? t(`WS_DEPARTMENT_TYPE_${wsDataDetails?.additionalDetails?.departmentType?.code}`)
                : wsDataDetails?.additionalDetails?.departmentType
                ? t(`WS_DEPARTMENT_TYPE_${wsDataDetails?.additionalDetails?.departmentType}`)
                : t("NA"),
            });
            fields.push({
              title: "WS_ORGANIZATION_DEPARTMENT_NAME",
              value: wsDataDetails?.additionalDetails?.institutionName || t("NA"),
            });
            fields.push({
              title: "WS_NATURE_OF_WORK",
              value: wsDataDetails?.additionalDetails?.natureOfWork || t("NA"),
            });
          }

          return fields;
        })(),
        plumberDetails:
          wsDataDetails?.additionalDetails?.detailsProvidedBy === "ULB"
            ? [
                // {
                //   title: "WS_ADDN_DETAILS_PLUMBER_PROVIDED_BY",
                //   value: wsDataDetails?.additionalDetails?.detailsProvidedBy
                //     ? t(`WS_PLUMBER_${wsDataDetails?.additionalDetails?.detailsProvidedBy?.toUpperCase()}`)
                //     : t("NA"),
                // },
                { title: "WS_ADDN_DETAILS_PLUMBER_LICENCE_NO_LABEL", value: wsDataDetails?.plumberInfo?.[0]?.licenseNo || t("NA") },
                { title: "WS_ADDN_DETAILS_PLUMBER_NAME_LABEL", value: wsDataDetails?.plumberInfo?.[0]?.name || t("NA") },
                {
                  title: "WS_PLUMBER_MOBILE_NO_LABEL",
                  value: wsDataDetails?.plumberInfo?.[0]?.mobileNumber || t("NA"),
                  privacy: {
                    uuid: wsDataDetails?.applicationNo,
                    fieldName: ["plumberInfoMobileNumber"],
                    model: "WnSConnectionPlumber",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].plumberInfo[0].mobileNumber"
                          : "SewerageConnections[0].plumberInfo[0].mobileNumber",
                      isArray: false,
                    },
                  },
                  //privacy:{}
                },
              ]
            : [
                // {
                //   title: "WS_ADDN_DETAILS_PLUMBER_PROVIDED_BY",
                //   value: wsDataDetails?.additionalDetails?.detailsProvidedBy
                //     ? t(`WS_PLUMBER_${wsDataDetails?.additionalDetails?.detailsProvidedBy?.toUpperCase()}`)
                //     : t("NA"),
                // },
              ],
        roadCuttingDetails: wsDataDetails?.roadCuttingInfo
          ? wsDataDetails?.roadCuttingInfo
              ?.filter((e) => e?.status !== "INACTIVE")
              ?.map((info, index) => {
                return {
                  title: "WS_ROAD_CUTTING_DETAIL",
                  values: [
                    { title: "WS_ADDN_DETAIL_ROAD_TYPE", value: t(`WS_ROADTYPE_${info?.roadType}`) },
                    { title: "WS_ROAD_CUTTING_AREA_LABEL", value: info?.roadCuttingArea },
                  ],
                };
              })
          : [
              {
                title: "WS_ROAD_CUTTING_DETAIL",
                values: [
                  { title: "WS_ADDN_DETAIL_ROAD_TYPE", value: t("NA") },
                  { title: "WS_ROAD_CUTTING_AREA_LABEL", value: t("NA") },
                ],
              },
            ],
        activationDetails:
          wsDataDetails?.connectionType == "Metered"
            ? [
                { title: "WS_SERV_DETAIL_METER_ID", value: wsDataDetails?.meterId || t("NA") },
                { title: "WS_INITIAL_METER_READING_LABEL", value: wsDataDetails?.additionalDetails?.initialMeterReading || t("NA") },
                {
                  title: "WS_INSTALLATION_DATE_LABEL",
                  value: wsDataDetails?.meterInstallationDate ? convertEpochToDate(wsDataDetails?.meterInstallationDate) : t("NA"),
                },
                {
                  title: "WS_SERV_DETAIL_CONN_EXECUTION_DATE",
                  value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
                },
              ]
            : [
                {
                  title: "WS_SERV_DETAIL_CONN_EXECUTION_DATE",
                  value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
                },
              ],
      },
    };

    const isDivyangjan =
      wsDataDetails?.additionalDetails?.isDivyangjan === true ||
      String(wsDataDetails?.additionalDetails?.isDivyangjan) === "true" ||
      String(wsDataDetails?.additionalDetails?.isDivyangjan).toLowerCase() === "yes";

    const divyangjanLabel =
      t("WS_DIVYANGJAN_INFORMATION") && t("WS_DIVYANGJAN_INFORMATION") !== "WS_DIVYANGJAN_INFORMATION"
        ? t("WS_DIVYANGJAN_INFORMATION")
        : "Divyangjan Information";

    const divyangjanDetails = {
      title: divyangjanLabel,
      asSectionHeader: true,
      values: [
        {
          title: divyangjanLabel,
          value: isDivyangjan ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO"),
        },
      ],
    };

    const isDjbEmp =
      wsDataDetails?.additionalDetails?.isDjbEmployee === true ||
      String(wsDataDetails?.additionalDetails?.isDjbEmployee) === "true" ||
      String(wsDataDetails?.additionalDetails?.isDjbEmployee).toLowerCase() === "yes";

    const djbEmployeeLabel =
      t("WS_DJB_EMPLOYEE_INFORMATION") && t("WS_DJB_EMPLOYEE_INFORMATION") !== "WS_DJB_EMPLOYEE_INFORMATION"
        ? t("WS_DJB_EMPLOYEE_INFORMATION")
        : "DJB Employee Information";

    const djbEmployeeValues = isDjbEmp
      ? [
          {
            title: djbEmployeeLabel,
            value: t("CORE_COMMON_YES"),
          },
          {
            title: t("WS_EMPLOYEE_ID") && t("WS_EMPLOYEE_ID") !== "WS_EMPLOYEE_ID" ? t("WS_EMPLOYEE_ID") : "Employee ID",
            value: wsDataDetails?.additionalDetails?.employeeId || t("NA"),
          },
          {
            title:
              t("WS_EMPLOYEE_DESIGNATION") && t("WS_EMPLOYEE_DESIGNATION") !== "WS_EMPLOYEE_DESIGNATION"
                ? t("WS_EMPLOYEE_DESIGNATION")
                : "Employee Designation",
            value: wsDataDetails?.additionalDetails?.designation || t("NA"),
          },
        ]
      : [
          {
            title: djbEmployeeLabel,
            value: t("CORE_COMMON_NO"),
          },
        ];

    if (isDjbEmp && employeeIdDoc?.fileStoreId) {
      djbEmployeeValues.push({
        title: "Upload Employee ID Document*",
        value: "View",
        fileStoreId: employeeIdDoc.fileStoreId,
        isDocumentRow: true,
      });
    }

    const djbEmployeeDetails = {
      title: djbEmployeeLabel,
      asSectionHeader: true,
      values: djbEmployeeValues,
    };

    const hasRwh =
      wsDataDetails?.additionalDetails?.hasRainWaterHarvestingCertificate === true ||
      String(wsDataDetails?.additionalDetails?.hasRainWaterHarvestingCertificate) === "true" ||
      String(wsDataDetails?.additionalDetails?.hasRainWaterHarvestingCertificate).toLowerCase() === "yes" ||
      wsDataDetails?.additionalDetails?.isRainwaterHarvesting === true ||
      String(wsDataDetails?.additionalDetails?.isRainwaterHarvesting) === "true" ||
      String(wsDataDetails?.additionalDetails?.isRainwaterHarvesting).toLowerCase() === "yes" ||
      wsDataDetails?.additionalDetails?.rainWaterHarvesting?.hasCertificate === true ||
      String(wsDataDetails?.additionalDetails?.rainWaterHarvesting?.hasCertificate) === "true" ||
      String(wsDataDetails?.additionalDetails?.rainWaterHarvesting?.hasCertificate).toLowerCase() === "yes" ||
      wsDataDetails?.rainWaterHarvesting?.hasCertificate === true ||
      String(wsDataDetails?.rainWaterHarvesting?.hasCertificate) === "true" ||
      String(wsDataDetails?.rainWaterHarvesting?.hasCertificate).toLowerCase() === "yes";

    const rwhLabel = t("WS_RAIN_WATER_HARVESTING_INFORMATION");

    const hasRwhAdequacy =
      wsDataDetails?.additionalDetails?.hasRainWaterHarvestingAdequacyCertificate === true ||
      wsDataDetails?.additionalDetails?.hasAdequacyCertificate === true ||
      wsDataDetails?.additionalDetails?.applyForAdequacyCertificate === true ||
      String(wsDataDetails?.additionalDetails?.hasRainWaterHarvestingAdequacyCertificate) === "true" ||
      String(wsDataDetails?.additionalDetails?.hasAdequacyCertificate) === "true" ||
      wsDataDetails?.rainWaterHarvesting?.hasAdequacyCertificate === true ||
      String(wsDataDetails?.rainWaterHarvesting?.hasAdequacyCertificate) === "true";

    const rwhValidityDate =
      wsDataDetails?.additionalDetails?.rwhValidityUpTo ||
      wsDataDetails?.additionalDetails?.validityUpTo ||
      wsDataDetails?.additionalDetails?.validityDate ||
      wsDataDetails?.additionalDetails?.rainWaterHarvestingValidityUpTo ||
      wsDataDetails?.additionalDetails?.date;

    const rwhValues = [
      {
        title: rwhLabel,
        value: hasRwh ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO"),
      },
    ];
    if (hasRwh) {
      rwhValues.push({
        title: "Having Rain water harvesting Adequacy certificate?",
        value: hasRwhAdequacy ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO"),
      });
      if (hasRwhAdequacy && rwhValidityDate) {
        rwhValues.push({
          title: "Validity up to date",
          value: rwhValidityDate,
        });
      }
      const rwhDoc = allDocs.find((d) => {
        const dt = (d?.documentType || "").toUpperCase();
        return dt.includes("RAIN") || dt.includes("HARVEST");
      });
      if (rwhDoc) {
        const cleanNum = getCleanDocNumber(
          [
            rwhDoc?.documentNumber,
            rwhDoc?.additionalDetails?.documentNumber,
            rwhDoc?.documentUid,
            rwhDoc?.additionalDetails?.documentUid,
            wsDataDetails?.additionalDetails?.rainWaterHarvestingDocumentNumber,
          ],
          rwhDoc
        );
        const subType = rwhDoc?.documentType
          ? rwhDoc.documentType.split(".").pop().replace(/_/g, " ").toUpperCase()
          : "RAIN WATER HARVESTING CERTIFICATE";
        rwhValues.push({
          title: "Rain Water Harvesting Certificate*",
          value: subType || "RAIN WATER HARVESTING CERTIFICATE",
        });
        const rawRwhNum =
          cleanNum !== "NA" ? cleanNum : getCleanDocNumber([wsDataDetails?.additionalDetails?.rainWaterHarvestingDocumentNumber], rwhDoc);
        rwhValues.push({
          title: "Document Number",
          value: rawRwhNum !== "NA" ? maskDocNumber(rawRwhNum) : "NA",
          ...(rawRwhNum !== "NA" ? { unmaskedValue: rawRwhNum, isMaskedToggle: true } : {}),
        });
        if (rwhDoc?.fileStoreId) {
          rwhValues.push({
            title: "Upload Document*",
            value: "View",
            fileStoreId: rwhDoc.fileStoreId,
            isDocumentRow: true,
          });
        }
      }
    }

    const rainWaterHarvestingDetails = {
      title: rwhLabel,
      asSectionHeader: true,
      values: rwhValues,
    };

    const hasStp =
      wsDataDetails?.additionalDetails?.hasSewerTreatmentPlant === true ||
      wsDataDetails?.additionalDetails?.isSewerTreatmentPlant === true ||
      wsDataDetails?.additionalDetails?.hasStp === true ||
      String(wsDataDetails?.additionalDetails?.hasSewerTreatmentPlant) === "true" ||
      String(wsDataDetails?.additionalDetails?.isSewerTreatmentPlant) === "true" ||
      String(wsDataDetails?.additionalDetails?.hasStp) === "true" ||
      wsDataDetails?.sewerTreatmentPlant?.hasCertificate === true;

    const hasStpAdequacy =
      wsDataDetails?.additionalDetails?.hasSewerTreatmentPlantAdequacyCertificate === true ||
      wsDataDetails?.additionalDetails?.hasStpAdequacyCertificate === true ||
      wsDataDetails?.additionalDetails?.applyForStpAdequacyCertificate === true ||
      String(wsDataDetails?.additionalDetails?.hasSewerTreatmentPlantAdequacyCertificate) === "true" ||
      String(wsDataDetails?.additionalDetails?.hasStpAdequacyCertificate) === "true" ||
      wsDataDetails?.sewerTreatmentPlant?.hasAdequacyCertificate === true;

    const stpValidityDate =
      wsDataDetails?.additionalDetails?.stpValidityDate ||
      wsDataDetails?.additionalDetails?.sewerTreatmentPlantValidityDate ||
      wsDataDetails?.additionalDetails?.stpValidityUpTo;

    const stpValues = [
      {
        title: "Sewer Treatment Plant (STP)",
        value: hasStp ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO"),
      },
    ];
    if (hasStp) {
      stpValues.push({
        title: "Having STP certificate issued by DPCC?",
        value: hasStpAdequacy ? t("CORE_COMMON_YES") : t("CORE_COMMON_NO"),
      });
      if (hasStpAdequacy && stpValidityDate) {
        stpValues.push({
          title: "Validity up to date",
          value: stpValidityDate,
        });
      }
      const stpDoc = allDocs.find((d) => {
        const dt = (d?.documentType || "").toUpperCase();
        return dt.includes("SEWER") || dt.includes("STP");
      });
      if (stpDoc) {
        const cleanNum = getCleanDocNumber(
          [
            stpDoc?.documentNumber,
            stpDoc?.additionalDetails?.documentNumber,
            stpDoc?.documentUid,
            stpDoc?.additionalDetails?.documentUid,
            wsDataDetails?.additionalDetails?.sewerTreatmentPlantDocumentNumber,
            wsDataDetails?.additionalDetails?.otherDocumentNumber,
          ],
          stpDoc
        );
        const subType = stpDoc?.documentType ? stpDoc.documentType.split(".").pop().replace(/_/g, " ").toUpperCase() : "SEWER TREATMENT PLANT";
        stpValues.push({
          title: "Sewer Treatment Plant (STP) Certificate*",
          value: subType || "SEWER TREATMENT PLANT",
        });
        const rawStpNum =
          cleanNum !== "NA" ? cleanNum : getCleanDocNumber([wsDataDetails?.additionalDetails?.sewerTreatmentPlantDocumentNumber], stpDoc);
        stpValues.push({
          title: "Document Number",
          value: rawStpNum !== "NA" ? maskDocNumber(rawStpNum) : "NA",
          ...(rawStpNum !== "NA" ? { unmaskedValue: rawStpNum, isMaskedToggle: true } : {}),
        });
        if (stpDoc?.fileStoreId) {
          stpValues.push({
            title: "Upload Document*",
            value: "View",
            fileStoreId: stpDoc.fileStoreId,
            isDocumentRow: true,
          });
        }
      }
    }

    const sewerTreatmentPlantDetails = {
      title:
        t("WS_SEWER_TREATMENT_PLANT_INFORMATION") && t("WS_SEWER_TREATMENT_PLANT_INFORMATION") !== "WS_SEWER_TREATMENT_PLANT_INFORMATION"
          ? t("WS_SEWER_TREATMENT_PLANT_INFORMATION")
          : "Sewer Treatment Plant (STP) Information",
      asSectionHeader: true,
      values: stpValues,
    };

    const bankDetails = {
      title: "WS_BANK_DETAILS",
      asSectionHeader: true,
      values: [
        {
          title: "WS_NAME_OF_BANK",
          value: wsDataDetails?.additionalDetails?.bankName || wsDataDetails?.additionalDetails?.bankDetails?.bankName || t("NA"),
        },
        {
          title: "WS_NAME_OF_BRANCH",
          value:
            wsDataDetails?.additionalDetails?.branchName ||
            wsDataDetails?.additionalDetails?.bankBranchName ||
            wsDataDetails?.additionalDetails?.bankDetails?.branchName ||
            wsDataDetails?.additionalDetails?.bankDetails?.bankBranchName ||
            t("NA"),
        },
        {
          title: "WS_IFSC_CODE",
          value: wsDataDetails?.additionalDetails?.ifscCode || wsDataDetails?.additionalDetails?.bankDetails?.ifscCode || t("NA"),
        },
        {
          title: "WS_BANK_ACCOUNT_NO",
          value:
            wsDataDetails?.additionalDetails?.bankAccountNumber ||
            wsDataDetails?.additionalDetails?.accountNumber ||
            wsDataDetails?.additionalDetails?.bankDetails?.bankAccountNumber ||
            wsDataDetails?.additionalDetails?.bankDetails?.accountNumber ||
            t("NA"),
        },
      ],
    };

    let details = [];
    const isLabelShow = {
      title: "",
      asSectionHeader: true,
      isLabelShow: true,
      additionalDetails: { isLabelShow: true },
    };
    const meterPhotoDoc =
      (wsDataDetails?.documents || []).find((d) => d?.documentType === "METER_PHOTO" || d?.documentType?.includes("METER_PHOTO")) ||
      (wsDataDetails?.additionalDetails?.meterPhotoFileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterPhotoFileStoreId, documentType: "METER_PHOTO" }
        : null) ||
      (wsDataDetails?.additionalDetails?.meterPhoto?.fileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterPhoto?.fileStoreId, documentType: "METER_PHOTO" }
        : null);

    const meterWarrantyDoc =
      (wsDataDetails?.documents || []).find(
        (d) =>
          d?.documentType === "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" ||
          d?.documentType?.includes("METER_WARRANTY") ||
          d?.documentType?.includes("WARRANTY") ||
          d?.documentType?.includes("TESTING_REPORT") ||
          d?.documentType?.includes("INVOICE")
      ) ||
      (wsDataDetails?.additionalDetails?.meterWarrantyFileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterWarrantyFileStoreId, documentType: "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" }
        : null) ||
      (wsDataDetails?.additionalDetails?.meterWarranty?.fileStoreId
        ? { fileStoreId: wsDataDetails?.additionalDetails?.meterWarranty?.fileStoreId, documentType: "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE" }
        : null);

    let activateConnectionDetails = null;
    if (
      wsDataDetails?.applicationStatus === "PENDING_FOR_CONNECTION_ACTIVATION" ||
      wsDataDetails?.applicationStatus === "CONNECTION_ACTIVATED" ||
      meterPhotoDoc?.fileStoreId ||
      meterWarrantyDoc?.fileStoreId ||
      wsDataDetails?.meterInstallationDate ||
      wsDataDetails?.additionalDetails?.meterInstallationDate ||
      wsDataDetails?.connectionExecutionDate ||
      wsDataDetails?.additionalDetails?.connectionExecutionDate
    ) {
      const isULBPlumber =
        wsDataDetails?.additionalDetails?.plumberProvidedBy?.code === "ULB" ||
        wsDataDetails?.additionalDetails?.plumberProvidedBy === "ULB" ||
        wsDataDetails?.plumberInfo?.[0]?.providedBy?.code === "ULB" ||
        wsDataDetails?.plumberInfo?.[0]?.providedBy === "ULB";
      const isSelfPlumber =
        wsDataDetails?.additionalDetails?.plumberProvidedBy?.code === "Self" ||
        wsDataDetails?.additionalDetails?.plumberProvidedBy === "Self" ||
        wsDataDetails?.plumberInfo?.[0]?.providedBy?.code === "Self" ||
        wsDataDetails?.plumberInfo?.[0]?.providedBy === "Self";
      const isMetered = wsDataDetails?.connectionType === "Metered" || wsDataDetails?.additionalDetails?.connectionType === "Metered";

      const activationValues = [
        {
          title: "WS_SERV_DETAIL_CONN_TYPE",
          value: wsDataDetails?.connectionType
            ? t(`WS_CONNECTIONTYPE_${wsDataDetails?.connectionType?.toUpperCase()}`) &&
              t(`WS_CONNECTIONTYPE_${wsDataDetails?.connectionType?.toUpperCase()}`) !==
                `WS_CONNECTIONTYPE_${wsDataDetails?.connectionType?.toUpperCase()}`
              ? t(`WS_CONNECTIONTYPE_${wsDataDetails?.connectionType?.toUpperCase()}`)
              : wsDataDetails?.connectionType
            : "Metered",
        },
        // {
        //   title: "WS_ADDN_DETAILS_PLUMBER_PROVIDED_BY",
        //   value: isULBPlumber
        //     ? (t("WS_PLUMBER_DJB") && t("WS_PLUMBER_DJB") !== "WS_PLUMBER_DJB" ? t("WS_PLUMBER_DJB") : "Delhi Jal Board")
        //     : (t("WS_PLUMBER_SELF") && t("WS_PLUMBER_SELF") !== "WS_PLUMBER_SELF" ? t("WS_PLUMBER_SELF") : "Self"),
        // },
        ...(isSelfPlumber
          ? [
              {
                title: "WS_ADDN_DETAILS_PLUMBER_NAME_LABEL",
                value: wsDataDetails?.additionalDetails?.plumberName || wsDataDetails?.plumberInfo?.[0]?.name || t("NA"),
              },
              {
                title: "WS_ADDN_DETAILS_PLUMBER_LICENCE_NO_LABEL",
                value: wsDataDetails?.additionalDetails?.plumberLicenseNo || wsDataDetails?.plumberInfo?.[0]?.licenseNo || t("NA"),
              },
              {
                title: "WS_PLUMBER_MOBILE_NO_LABEL",
                value: wsDataDetails?.additionalDetails?.plumberMobileNo || wsDataDetails?.plumberInfo?.[0]?.mobileNumber || t("NA"),
              },
            ]
          : []),
        ...(isULBPlumber
          ? [
              {
                title: "WS_NAME_OF_JE_OR_FIRM",
                value:
                  wsDataDetails?.additionalDetails?.nameOfJEOrFirm ||
                  wsDataDetails?.additionalDetails?.jeOrFirmName ||
                  wsDataDetails?.nameOfJEOrFirm ||
                  wsDataDetails?.plumberInfo?.[0]?.name ||
                  t("NA"),
              },
            ]
          : []),
        ...(isMetered
          ? [
              {
                title: "WS_METER_MAKE_LABEL",
                value: wsDataDetails?.additionalDetails?.meterMake || wsDataDetails?.meterMake || t("NA"),
              },
              {
                title: "WS_METER_NO_LABEL",
                value:
                  wsDataDetails?.meterId ||
                  wsDataDetails?.meterNo ||
                  wsDataDetails?.additionalDetails?.meterId ||
                  wsDataDetails?.additionalDetails?.meterNo ||
                  t("NA"),
              },
              {
                title: "WS_METER_SIZE_LABEL",
                value: wsDataDetails?.additionalDetails?.meterSize || wsDataDetails?.meterSize || t("NA"),
              },
              {
                title: "WS_FERRULE_SIZE_LABEL",
                value: wsDataDetails?.additionalDetails?.ferruleSize || wsDataDetails?.ferruleSize || t("NA"),
              },
              {
                title: "WS_INSTALLATION_DATE_LABEL",
                value: wsDataDetails?.meterInstallationDate
                  ? convertEpochToDate(wsDataDetails?.meterInstallationDate)
                  : wsDataDetails?.additionalDetails?.meterInstallationDate
                  ? convertEpochToDate(wsDataDetails?.additionalDetails?.meterInstallationDate)
                  : t("NA"),
              },
              {
                title: "WS_INITIAL_METER_READING_LABEL",
                value:
                  wsDataDetails?.additionalDetails?.initialMeterReading !== undefined &&
                  wsDataDetails?.additionalDetails?.initialMeterReading !== null &&
                  wsDataDetails?.additionalDetails?.initialMeterReading !== "" &&
                  wsDataDetails?.additionalDetails?.initialMeterReading !== "null"
                    ? String(wsDataDetails?.additionalDetails?.initialMeterReading)
                    : wsDataDetails?.initialMeterReading !== undefined &&
                      wsDataDetails?.initialMeterReading !== null &&
                      wsDataDetails?.initialMeterReading !== "" &&
                      wsDataDetails?.initialMeterReading !== "null"
                    ? String(wsDataDetails?.initialMeterReading)
                    : "0",
              },
            ]
          : []),
        {
          title: "WS_SERV_DETAIL_CONN_EXECUTION_DATE",
          value: wsDataDetails?.connectionExecutionDate
            ? convertEpochToDate(wsDataDetails?.connectionExecutionDate)
            : wsDataDetails?.additionalDetails?.connectionExecutionDate
            ? convertEpochToDate(wsDataDetails?.additionalDetails?.connectionExecutionDate)
            : t("NA"),
        },
      ];

      const activationComment =
        wsDataDetails?.comment || wsDataDetails?.comments || wsDataDetails?.processInstance?.comment || wsDataDetails?.additionalDetails?.comments;
      if (activationComment) {
        activationValues.push({
          title: "WS_COMMON_COMMENTS",
          value: activationComment,
        });
      }

      // // Show meter photo and warranty as document rows in Activation Details
      if (meterPhotoDoc?.fileStoreId) {
        activationValues.push({
          title: "Upload Meter Photo",
          categoryLabel: "Meter Photo",
          documentType: meterPhotoDoc.documentType || "METER_PHOTO",
          isDocumentRow: true,
          fileStoreId: meterPhotoDoc.fileStoreId,
          isPhoto: true,
        });
      }

      if (meterWarrantyDoc?.fileStoreId) {
        activationValues.push({
          title: "Meter Warranty Card, Testing Report, Invoice",
          categoryLabel: "Meter Warranty Card, Testing Report, Invoice",
          documentType: meterWarrantyDoc.documentType || "METER_WARRANTY_CARD_TESTING_REPORT_INVOICE",
          isDocumentRow: true,
          fileStoreId: meterWarrantyDoc.fileStoreId,
          isPhoto: false,
        });
      }

      activateConnectionDetails = {
        title: "WS_ACTIVATION_DETAILS",
        asSectionHeader: true,
        values: activationValues,
      };
    }

    const existingConsumerDetails = {
      title: t("WS_EXISTING_CONSUMER_DETAILS_HEADER", "Existing Consumer / Connection Details"),
      asSectionHeader: true,
      values: [
        {
          title: t("WS_ACK_COMMON_CONNECTION_NO", "Consumer Number"),
          value: wsDataDetails?.connectionNo || t("NA"),
        },
        {
          title: t("WS_REGISTERED_CONSUMER_NAME", "Registered Consumer Name"),
          value: getMaskedName(
            wsDataDetails?.additionalDetails?.existingUser ||
              wsDataDetails?.additionalDetails?.ownerName ||
              propertyDataDetails?.owners?.[0]?.name ||
              wsDataDetails?.connectionHolders?.find((h) => h?.isPrimaryOwner)?.name ||
              wsDataDetails?.connectionHolders?.[0]?.name
          ),
        },
        {
          title: t("WS_REGISTERED_MOBILE_NUMBER", "Registered Mobile Number"),
          value: getMaskedPhone(
            wsDataDetails?.additionalDetails?.ownerContactNumber ||
              propertyDataDetails?.owners?.[0]?.mobileNumber ||
              wsDataDetails?.additionalDetails?.ownerMobileNumber ||
              wsDataDetails?.mobileNumber
          ),
        },
        {
          title: t("WS_SERV_DETAIL_METER_NO", "Meter Number"),
          value: getMaskedMeterNumber(
            wsDataDetails?.meterId || wsDataDetails?.additionalDetails?.meterNo || wsDataDetails?.additionalDetails?.meterId
          ),
        },
        {
          title: t("WS_PROPERTY_ADDRESS_LABEL", "Property Address"),
          value:
            wsDataDetails?.additionalDetails?.completeAddress ||
            wsDataDetails?.additionalDetails?.addressType ||
            getAddress(propertyDataDetails?.address, t) ||
            t("NA"),
        },
      ],
    };

    const transfereeHolder = wsDataDetails?.connectionHolders?.[0] || {};
    const reasonChange = wsDataDetails?.additionalDetails?.reasonForNameChange || wsDataDetails?.additionalDetails?.reason || t("NA");
    const relationShip =
      transfereeHolder?.relationship ||
      wsDataDetails?.additionalDetails?.relationshipWithExistingConsumer ||
      wsDataDetails?.additionalDetails?.relationship ||
      t("NA");

    const newConsumerDetails = {
      title: t("WS_MUTATION_NEW_CONSUMER_DETAILS_HEADER", "Transferee (New Owner) Details"),
      asSectionHeader: true,
      values: [
        {
          title: t("WS_NEW_CONSUMER_NAME", "New Consumer Name"),
          value:
            [transfereeHolder?.name, transfereeHolder?.middleName, transfereeHolder?.lastName].filter(Boolean).join(" ") ||
            wsDataDetails?.additionalDetails?.proposedNewConsumerName ||
            t("NA"),
        },
        {
          title: t("CORE_COMMON_MOBILE_NUMBER", "Mobile Number"),
          value: transfereeHolder?.mobileNumber || wsDataDetails?.additionalDetails?.newOwnerMobileNumber || t("NA"),
        },
        {
          title: t("WS_EMAIL_ID", "Email ID"),
          value: transfereeHolder?.emailId || wsDataDetails?.additionalDetails?.emailId || t("NA"),
        },
        {
          title: t("WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL", "Gender"),
          value: transfereeHolder?.gender ? t(`GENDER_${transfereeHolder?.gender}`, transfereeHolder?.gender) : t("NA"),
        },
        {
          title: t("WS_REASON_FOR_TRANSFER", "Reason for Name Change / Mutation"),
          value: getReasonName(reasonChange),
        },
      ],
    };

    if (isMutationApp) {
      details = [
        ...details,
        isLabelShow,
        applicationHeaderDetails,
        feeEstimation,
        existingConsumerDetails,
        newConsumerDetails,
        documentDetails,
      ].filter(Boolean);
    } else {
      details = [
        ...details,
        isLabelShow,
        applicationHeaderDetails,
        feeEstimation,
        AdditionalDetailsByWS,
        connectionHolderDetails,
        propertyDetails,
        propertyWaterConnectionUseDetails,
        ...(!isAuthRepApp ? [divyangjanDetails, djbEmployeeDetails] : []),
        rainWaterHarvestingDetails,
        sewerTreatmentPlantDetails,
        bankDetails,
        ...(activateConnectionDetails ? [activateConnectionDetails] : []),
        documentDetails,
      ].filter(Boolean);
    }

    const isNewConnSearch =
      !isMutationApp &&
      (wsDataDetails?.applicationType?.includes("NEW_") ||
        wsDataDetails?.applicationType === "NEW_WATER_CONNECTION" ||
        wsDataDetails?.applicationNo?.includes("WS_AP") ||
        wsDataDetails?.applicationNo?.includes("SW_AP") ||
        (typeof window !== "undefined" && window.location.href.includes("WS_AP")));

    const isDAStatusSearch =
      wsDataDetails?.applicationStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
      wsDataDetails?.applicationStatus === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
      wsDataDetails?.applicationStatus === "PENDING_FOR_DA_VERIFICATION";

    const isZROStatusSearch = wsDataDetails?.applicationStatus === "PENDING_FOR_ZRO_APPROVAL";

    const hasDAVerifiedSearch = (() => {
      const processInstances = [...(workFlowDataDetails?.ProcessInstances || []), ...(workflowDetails?.ProcessInstances || [])];
      const isDAStateName = (st) => {
        if (!st || typeof st !== "string") return false;
        const upper = st.trim().toUpperCase();
        return (
          upper.includes("DEALING_ASSIST") ||
          upper.includes("DEALING_ASSISTENCE") ||
          upper.includes("DEALING_ASSISTANT") ||
          upper.includes("DA_VERIF")
        );
      };
      if (processInstances.some((inst) => isDAStateName(inst?.state?.state || inst?.state?.applicationStatus || inst?.status))) {
        return true;
      }
      const details = wsDataDetails?.additionalDetails || {};
      if (
        (wsDataDetails?.dueVerification && wsDataDetails.dueVerification.length > 0) ||
        (details?.dueVerification && details.dueVerification.length > 0) ||
        details?.hasDueVerification === true
      ) {
        return true;
      }
      return false;
    })();

    const isDueRemovedSearch =
      wsDataDetails?.additionalDetails?.isDueVerificationRemoved === true || wsDataDetails?.additionalDetails?.hasDueVerification === false;

    const hasDueRecordsSearch =
      !isDueRemovedSearch &&
      ((Array.isArray(wsDataDetails?.dueVerification) && wsDataDetails.dueVerification.length > 0) ||
        (Array.isArray(wsDataDetails?.additionalDetails?.dueVerification) && wsDataDetails.additionalDetails.dueVerification.length > 0));

    if (
      !isMutationApp &&
      ((!isNewConnSearch &&
        (wsDataDetails?.applicationStatus === "PENDING_FOR_FIELD_INSPECTION" ||
          wsDataDetails?.applicationStatus === "PENDING_FOR_CITIZEN_ACTION" ||
          wsDataDetails?.applicationStatus === "PENDING_FOR_DEALING_ASSISTENCE_VERIFICATION" ||
          wsDataDetails?.applicationStatus === "PENDING_FOR_DEALING_ASSISTANT_VERIFICATION" ||
          wsDataDetails?.applicationStatus === "PENDING_FOR_JE_VERIFICATION")) ||
        (isNewConnSearch && (isDAStatusSearch || (isZROStatusSearch && hasDAVerifiedSearch && hasDueRecordsSearch))))
    ) {
      const dueVerificationDetails = {
        title: " ",
        asSectionHeader: false,
        isDueVerification: true,
      };
      details.push(dueVerificationDetails);
    }

    if (wsDataDetails) {
      wsDataDetails.serviceType = serviceDataType;
    }

    if (!isVisible) {
      const allDetails = cloneDeep(details);
      details = allDetails?.filter((data) => data?.title != "WS_TASK_DETAILS_FEE_ESTIMATE");
    }
    //for edit in DV and FI : reloading after unmasking
    sessionStorage.removeItem("IsDetailsExists");

    return {
      applicationData: {
        ...wsDataDetails,
        applicationType: isMutationApp ? wsDataDetails?.applicationType || "MUTATION_WATER_CONNECTION" : wsDataDetails?.applicationType,
      },
      applicationDetails: details,
      tenantId: wsDataDetails?.tenantId,
      applicationNo: wsDataDetails?.applicationNo,
      applicationStatus: wsDataDetails?.applicationStatus,
      propertyDetails: propertyDataDetails,
      billDetails: billDetails?.Bill,
      processInstancesDetails: workFlowDataDetails?.ProcessInstances,
    };
  },

  modifyApplicationDetails: async (t, tenantId, applicationNumber, serviceType = "WATER", userInfo, config = {}) => {
    const filters = { applicationNumber };

    let propertyids = "",
      consumercodes = "",
      businessIds = "";

    const response = await WSSearch.application(tenantId, filters, serviceType);

    const wsData = cloneDeep(serviceType == "WATER" ? response?.WaterConnection : response?.SewerageConnections);

    const oldFilters = { connectionNumber: wsData?.[0]?.connectionNo, isConnectionSearch: true };

    const oldResponse = await WSSearch.application(tenantId, oldFilters, serviceType);

    const wsOldDetails = cloneDeep(serviceType == "WATER" ? oldResponse?.WaterConnection?.[1] : oldResponse?.SewerageConnections?.[1]);

    wsData?.forEach((item) => {
      propertyids = propertyids + item?.propertyId + ",";
      consumercodes = consumercodes + item?.applicationNo + ",";
    });

    let propertyfilter = { propertyIds: propertyids.substring(0, propertyids.length - 1) };
    if (propertyids !== "" && filters?.locality) propertyfilter.locality = filters?.locality;
    config = { enabled: propertyids !== "" ? true : false };
    let properties = null;
    if (propertyfilter.propertyIds && propertyfilter.propertyIds !== "undefined" && propertyfilter.propertyIds !== "") {
      properties = await WSSearch.property(tenantId, propertyfilter);
    }

    let oldProperties;
    if (wsData?.[0]?.propertyId != wsOldDetails?.property) {
      let oldPropertyfilter = { propertyIds: wsOldDetails?.propertyId };
      if (wsOldDetails?.propertyId !== "" && filters?.locality) oldPropertyfilter.locality = filters?.locality;
      config = { enabled: wsOldDetails?.propertyId !== "" ? true : false };
      oldProperties = await WSSearch.property(tenantId, oldPropertyfilter);
    }

    if (filters?.applicationNumber) businessIds = filters?.applicationNumber;

    const workflowDetails = await WSSearch.workflowDataDetails(tenantId, businessIds);

    const wsDataDetails = cloneDeep(wsData?.[0]);
    const propertyDataDetails = cloneDeep(properties?.Properties?.[0]);
    const workFlowDataDetails = cloneDeep(workflowDetails);
    const serviceDataType = cloneDeep(serviceType);
    let oldPropertyDetails = cloneDeep(oldProperties?.Properties?.[0]);
    const wsOldData = cloneDeep(wsOldDetails);

    const isMutationHeader = Boolean(
      wsDataDetails?.applicationType?.includes("MUTATION") ||
        wsDataDetails?.applicationStatus?.includes("MUTATION") ||
        wsDataDetails?.additionalDetails?.reasonForNameChange
    );

    const applicationHeaderDetails = {
      title: " ",
      asSectionHeader: true,
      values: isMutationHeader
        ? [{ title: "PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", value: wsDataDetails?.applicationNo || t("NA") }]
        : serviceType == "WATER"
        ? [
            { title: "PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", value: wsDataDetails?.applicationNo || t("NA") },
            {
              title: "WS_SERVICE_NAME_LABEL",
              value: t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType ? wsDataDetails?.applicationType : wsDataDetails?.serviceType}`),
            },
            { title: "WS_NO_OF_CONNECTIONS_PROPOSED_LABEL", value: wsDataDetails?.proposedTaps || t("NA") },
            { title: "WS_PROPOSED_PIPE_SIZE", value: wsDataDetails?.proposedPipeSize || t("NA") },
          ]
        : [
            { title: "PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", value: wsDataDetails?.applicationNo || t("NA") },
            {
              title: "WS_SERVICE_NAME_LABEL",
              value: t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType ? wsDataDetails?.applicationType : wsDataDetails?.serviceType}`),
            },
            { title: "WS_NO_WATER_CLOSETS_LABEL", value: wsDataDetails?.proposedWaterClosets || t("NA") },
            { title: "WS_PROPOSED_WATER_TOILETS_LABEL", value: wsDataDetails?.proposedToilets || t("NA") },
          ],
    };

    const propertyDetails = {
      title: "WS_COMMON_PROPERTY_DETAILS",
      asSectionHeader: true,
      values: [
        /* {
          title: "WS_PROPERTY_ID_LABEL",
          value: propertyDataDetails?.propertyId,
          oldValue:
            propertyDataDetails?.propertyId != oldPropertyDetails?.propertyId
              ? [
                { value: propertyDataDetails?.propertyId, className: "newValue", style: { display: "inline" } },
                {
                  value: `${t("WS_OLD_LABEL_NAME")} ${oldPropertyDetails?.propertyId}`,
                  style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                  className: "oldValue",
                },
              ]
              : null,
        }, */
        {
          title: "WS_COMMON_OWNER_NAME_LABEL",
          value: getOwnerNames(propertyDataDetails, t),
          oldValue:
            getOwnerNames(propertyDataDetails, t) != getOwnerNames(oldPropertyDetails, t)
              ? [
                  { value: getOwnerNames(propertyDataDetails, t), className: "newValue", style: { display: "inline" } },
                  {
                    value: `${t("WS_OLD_LABEL_NAME")} ${getOwnerNames(oldPropertyDetails, t)}`,
                    style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                    className: "oldValue",
                  },
                ]
              : null,
        },
        {
          title: "WS_PROPERTY_ADDRESS_LABEL",
          value: getAddress(propertyDataDetails?.address, t),
          isNotTranslated: true,
          privacy: [
            {
              uuid: propertyDataDetails?.owners?.[0]?.uuid,
              fieldName: ["doorNo", "street", "landmark"],
              model: "Property",
              showValue: true,
              loadData: {
                serviceName: "/property-services/property/_search",
                requestBody: {},
                requestParam: { tenantId, propertyIds: propertyids },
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
            },
            {
              uuid: oldPropertyDetails?.owners?.[0]?.uuid,
              fieldName: ["doorNo", "street", "landmark"],
              model: "Property",
              showValue: true,
              loadData: {
                serviceName: "/property-services/property/_search",
                requestBody: {},
                requestParam: { tenantId, propertyIds: wsOldDetails?.propertyId },
                jsonPath: "Properties[0].address.street",
                isArray: false,
                oldValue: true,
                d: (res) => {
                  let resultString =
                    (_.get(res, "Properties[0].address.doorNo") ? `${_.get(res, "Properties[0].address.doorNo")}, ` : "") +
                    (_.get(res, "Properties[0].address.street") ? `${_.get(res, "Properties[0].address.street")}, ` : "") +
                    (_.get(res, "Properties[0].address.landmark") ? `${_.get(res, "Properties[0].address.landmark")}` : "");
                  return resultString;
                },
              },
            },
          ],
          oldValue:
            getAddress(propertyDataDetails?.address, t) != getAddress(oldPropertyDetails?.address, t)
              ? [
                  { value: getAddress(propertyDataDetails?.address, t), className: "newValue", style: { display: "inline" } },
                  {
                    value: `${t("WS_OLD_LABEL_NAME")} ${getAddress(oldPropertyDetails?.address, t)}`,
                    style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                    className: "oldValue",
                  },
                ]
              : null,
        },
      ],
      additionalDetails: {
        redirectUrl: {
          title: t("WS_VIEW_PROPERTY_DETAILS"),
          url: `/digit-ui/employee/commonpt/view-property?propertyId=${propertyDataDetails?.propertyId}&tenantId=${
            propertyDataDetails?.tenantId || tenantId
          }&from=WS_APPLICATION_DETAILS_HEADER`,
        },
      },
    };

    const uuid = wsDataDetails?.connectionHolders?.[0]?.uuid;
    const olduuid = wsOldData?.connectionHolders?.[0]?.uuid;
    const applicationNoForPrivacy = wsDataDetails?.applicationNo;
    const OldapplicationNo = wsOldData?.applicationNo;

    let connectionHolderDetails = {
      title: "WS_COMMON_CONNECTION_HOLDER_DETAILS_HEADER",
      asSectionHeader: true,
      values:
        wsDataDetails?.connectionHolders?.length > 0
          ? [
              {
                title: "WS_OWN_DETAIL_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.name || t("NA"),
                oldValue:
                  wsDataDetails?.connectionHolders?.[0]?.name != wsOldData?.connectionHolders?.[0]?.name
                    ? [
                        { value: wsDataDetails?.connectionHolders?.[0]?.name || t("NA"), className: "newValue", style: { display: "inline" } },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.connectionHolders?.[0]?.name || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_OWN_DETAIL_MIDDLE_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.middleName || t("NA"),
                oldValue:
                  wsDataDetails?.connectionHolders?.[0]?.middleName != wsOldData?.connectionHolders?.[0]?.middleName
                    ? [
                        { value: wsDataDetails?.connectionHolders?.[0]?.middleName || t("NA"), className: "newValue", style: { display: "inline" } },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.connectionHolders?.[0]?.middleName || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_OWN_DETAIL_LAST_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.lastName || t("NA"),
                oldValue:
                  wsDataDetails?.connectionHolders?.[0]?.lastName != wsOldData?.connectionHolders?.[0]?.lastName
                    ? [
                        { value: wsDataDetails?.connectionHolders?.[0]?.lastName || t("NA"), className: "newValue", style: { display: "inline" } },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.connectionHolders?.[0]?.lastName || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.gender,
                privacy: [
                  {
                    uuid: uuid,
                    fieldName: ["gender"],
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].gender"
                          : "SewerageConnections[0].connectionHolders[0].gender",
                      isArray: false,
                    },
                  },
                  {
                    uuid: olduuid,
                    fieldName: ["gender"],
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: OldapplicationNo },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].gender"
                          : "SewerageConnections[0].connectionHolders[0].gender",
                      isArray: false,
                      oldValue: true,
                      d: (res) => {
                        let resultString = res?.WaterConnection?.[0]
                          ? `${t("WS_OLD_LABEL_NAME")} ${t(res?.WaterConnection?.[0]?.connectionHolders?.[0]?.gender)}`
                          : `${t("WS_OLD_LABEL_NAME")} ${t(res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.gender)}`;
                        return resultString;
                      },
                    },
                  },
                ],
                oldValue:
                  wsDataDetails?.connectionHolders?.[0]?.gender != wsOldData?.connectionHolders?.[0]?.gender
                    ? [
                        {
                          value: wsDataDetails?.connectionHolders?.[0]?.gender ? t(`${wsDataDetails?.connectionHolders?.[0]?.gender}`) : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionHolders?.[0]?.gender ? t(`${wsOldData?.connectionHolders?.[0]?.gender}`) : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "CORE_COMMON_MOBILE_NUMBER",
                value: wsDataDetails?.connectionHolders?.[0]?.mobileNumber,
                privacy: [
                  {
                    uuid: uuid,
                    fieldName: ["connectionHoldersMobileNumber"],
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].mobileNumber"
                          : "SewerageConnections[0].connectionHolders[0].mobileNumber",
                      isArray: false,
                    },
                  },
                  {
                    uuid: olduuid,
                    fieldName: ["connectionHoldersMobileNumber"],
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: OldapplicationNo },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].mobileNumber"
                          : "SewerageConnections[0].connectionHolders[0].mobileNumber",
                      isArray: false,
                      oldValue: true,
                      d: (res) => {
                        let resultString = res?.WaterConnection?.[0]
                          ? `${t("WS_OLD_LABEL_NAME")} ${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.mobileNumber}`
                          : `${t("WS_OLD_LABEL_NAME")} ${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.mobileNumber}`;
                        return resultString;
                      },
                    },
                  },
                ],
                oldValue:
                  wsDataDetails?.connectionHolders?.[0]?.mobileNumber != wsOldData?.connectionHolders?.[0]?.mobileNumber
                    ? [
                        {
                          value: wsDataDetails?.connectionHolders?.[0]?.mobileNumber
                            ? t(`${wsDataDetails?.connectionHolders?.[0]?.mobileNumber}`)
                            : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionHolders?.[0]?.mobileNumber ? t(`${wsOldData?.connectionHolders?.[0]?.mobileNumber}`) : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              /*
            {
              title: "WS_OWN_DETAIL_GUARDIAN_LABEL",
              value: wsDataDetails?.connectionHolders?.[0]?.fatherOrHusbandName,
              privacy: [
                {
                  uuid: uuid,
                  fieldName: ["fatherOrHusbandName"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].fatherOrHusbandName"
                        : "SewerageConnections[0].connectionHolders[0].fatherOrHusbandName",
                    isArray: false,
                  },
                },
                {
                  uuid: olduuid,
                  fieldName: ["fatherOrHusbandName"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber: OldapplicationNo },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].fatherOrHusbandName"
                        : "SewerageConnections[0].connectionHolders[0].fatherOrHusbandName",
                    isArray: false,
                    oldValue: true,
                    d: (res) => {
                      let resultString = res?.WaterConnection?.[0]
                        ? `${t("WS_OLD_LABEL_NAME")} ${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.fatherOrHusbandName}`
                        : `${t("WS_OLD_LABEL_NAME")} ${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.fatherOrHusbandName}`;
                      return resultString;
                    },
                  },
                },
              ],
              oldValue:
                wsDataDetails?.connectionHolders?.[0]?.fatherOrHusbandName != wsOldData?.connectionHolders?.[0]?.fatherOrHusbandName
                  ? [
                    {
                      value: `${wsDataDetails?.connectionHolders?.[0]?.fatherOrHusbandName
                        ? t(`${wsDataDetails?.connectionHolders?.[0]?.fatherOrHusbandName}`)
                        : t("NA")
                        }`,
                      className: "newValue",
                      style: { display: "inline" },
                    },
                    {
                      value: `${`${t("WS_OLD_LABEL_NAME")} ${wsOldData?.connectionHolders?.[0]?.fatherOrHusbandName
                        ? t(`${wsOldData?.connectionHolders?.[0]?.fatherOrHusbandName}`)
                        : t("NA")
                        }`}`,
                      style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                      className: "oldValue",
                    },
                  ]
                  : null,
            },
            {
              title: "WS_CONN_HOLDER_OWN_DETAIL_RELATION_LABEL",
              value: wsDataDetails?.connectionHolders?.[0]?.relationship,
              privacy: [
                {
                  uuid: uuid,
                  fieldName: ["relationship"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].relationship"
                        : "SewerageConnections[0].connectionHolders[0].relationship",
                    isArray: false,
                  },
                },
                {
                  uuid: olduuid,
                  fieldName: ["relationship"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber: OldapplicationNo },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].relationship"
                        : "SewerageConnections[0].connectionHolders[0].relationship",
                    isArray: false,
                    oldValue: true,
                    d: (res) => {
                      let resultString = res?.WaterConnection?.[0]
                        ? `${t("WS_OLD_LABEL_NAME")} ${t(res?.WaterConnection?.[0]?.connectionHolders?.[0]?.relationship)}`
                        : `${t("WS_OLD_LABEL_NAME")} ${t(res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.relationship)}`;
                      return resultString;
                    },
                  },
                },
              ],
              oldValue:
                wsDataDetails?.connectionHolders?.[0]?.relationship != wsOldData?.connectionHolders?.[0]?.relationship
                  ? [
                    {
                      value: `${wsDataDetails?.connectionHolders?.[0]?.relationship
                        ? t(`${wsDataDetails?.connectionHolders?.[0]?.relationship}`)
                        : t("NA")
                        }`,
                      className: "newValue",
                      style: { display: "inline" },
                    },
                    {
                      value: `${`${t("WS_OLD_LABEL_NAME")} ${wsOldData?.connectionHolders?.[0]?.relationship ? t(`${wsOldData?.connectionHolders?.[0]?.relationship}`) : t("NA")
                        }`}`,
                      style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                      className: "oldValue",
                    },
                  ]
                  : null,
            },
            */

              {
                title: "WS_OWNER_SPECIAL_CATEGORY",
                value: wsDataDetails?.connectionHolders?.[0]?.ownerType
                  ? wsDataDetails?.connectionHolders?.[0]?.ownerType?.includes("*")
                    ? wsDataDetails?.connectionHolders?.[0]?.ownerType
                    : t(`PROPERTYTAX_OWNERTYPE_${wsDataDetails?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`)
                  : "NA",
                privacy: [
                  {
                    uuid: uuid,
                    fieldName: ["ownerType"],
                    model: "WnSConnection",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].ownerType"
                          : "SewerageConnections[0].connectionHolders[0].ownerType",
                      isArray: false,
                      d: (res) => {
                        let resultString = res?.WaterConnection?.[0]
                          ? t(`PROPERTYTAX_OWNERTYPE_${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`)
                          : t(`PROPERTYTAX_OWNERTYPE_${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`);
                        return resultString;
                      },
                    },
                  },
                  {
                    uuid: olduuid,
                    fieldName: ["ownerType"],
                    model: "WnSConnection",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: OldapplicationNo },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].ownerType"
                          : "SewerageConnections[0].connectionHolders[0].ownerType",
                      isArray: false,
                      oldValue: true,
                      d: (res) => {
                        let resultString = res?.WaterConnection?.[0]
                          ? `${t("WS_OLD_LABEL_NAME")} ${t(
                              `PROPERTYTAX_OWNERTYPE_${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`
                            )}`
                          : `${t("WS_OLD_LABEL_NAME")} ${t(
                              `PROPERTYTAX_OWNERTYPE_${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`
                            )}`;
                        return resultString;
                      },
                    },
                  },
                ],
                oldValue:
                  wsDataDetails?.connectionHolders?.[0]?.ownerType != wsOldData?.connectionHolders?.[0]?.ownerType
                    ? [
                        {
                          value: `${
                            wsDataDetails?.connectionHolders?.[0]?.ownerType ? t(`${wsDataDetails?.connectionHolders?.[0]?.ownerType}`) : t("NA")
                          }`,
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${`${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionHolders?.[0]?.ownerType ? t(`${wsOldData?.connectionHolders?.[0]?.ownerType}`) : t("NA")
                          }`}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "CORE_COMMON_EMAIL_ID",
                value: wsDataDetails?.connectionHolders?.[0]?.emailId,
                privacy: [
                  {
                    uuid: uuid,
                    fieldName: ["connectionHoldersEmailId"],
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].emailId"
                          : "SewerageConnections[0].connectionHolders[0].emailId",
                      isArray: false,
                    },
                  },
                  {
                    uuid: olduuid,
                    fieldName: ["connectionHoldersEmailId"],
                    model: "WnSConnectionOwner",
                    showValue: false,
                    loadData: {
                      serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                      requestBody: {},
                      requestParam: { tenantId, applicationNumber: OldapplicationNo },
                      jsonPath:
                        serviceType === "WATER"
                          ? "WaterConnection[0].connectionHolders[0].emailId"
                          : "SewerageConnections[0].connectionHolders[0].emailId",
                      isArray: false,
                      oldValue: true,
                      d: (res) => {
                        let resultString = res?.WaterConnection?.[0]
                          ? `${t("WS_OLD_LABEL_NAME")} ${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.emailId}`
                          : `${t("WS_OLD_LABEL_NAME")} ${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.emailId}`;
                        return resultString;
                      },
                    },
                  },
                ],
                oldValue:
                  wsDataDetails?.connectionHolders?.[0]?.emailId != wsOldData?.connectionHolders?.[0]?.emailId
                    ? [
                        {
                          value: wsDataDetails?.connectionHolders?.[0]?.emailId ? t(`${wsDataDetails?.connectionHolders?.[0]?.emailId}`) : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionHolders?.[0]?.emailId ? t(`${wsOldData?.connectionHolders?.[0]?.emailId}`) : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
            ]
          : [
              {
                title: "WS_CONN_HOLDER_SAME_AS_OWNER_DETAILS",
                value: t("SCORE_YES"),
              },
            ],
    };

    const documentDetails = {
      title: "",
      asSectionHeader: true,
      additionalDetails: {
        documents: [
          {
            title: "WS_COMMON_DOCS",
            values: wsDataDetails?.documents?.map((document) => {
              return {
                title: `WS_${document?.documentType}`,
                documentType: document?.documentType,
                documentUid: document?.documentUid,
                fileStoreId: document?.fileStoreId,
              };
            }),
          },
        ],
      },
    };

    const connectionDetails = {
      title: "WS_COMMON_CONNECTION_DETAIL",
      asSectionHeader: true,
      values:
        serviceType == "WATER"
          ? [
              {
                title: "WS_SERV_DETAIL_CONN_TYPE",
                value: wsDataDetails?.connectionType
                  ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(wsDataDetails?.connectionType?.toUpperCase(), " ", "_")}`)
                  : t("NA"),
                oldValue:
                  wsDataDetails?.connectionType != wsOldData?.connectionType
                    ? [
                        {
                          value: wsDataDetails?.connectionType
                            ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(wsDataDetails?.connectionType?.toUpperCase(), " ", "_")}`)
                            : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionType
                              ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(wsOldData?.connectionType?.toUpperCase(), " ", "_")}`)
                              : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_SERV_DETAIL_NO_OF_TAPS",
                value: wsDataDetails?.noOfTaps || t("NA"),
                oldValue:
                  wsDataDetails?.noOfTaps != wsOldData?.noOfTaps
                    ? [
                        { value: wsDataDetails?.noOfTaps || t("NA"), className: "newValue", style: { display: "inline" } },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.noOfTaps || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_SERV_DETAIL_WATER_SOURCE",
                value: wsDataDetails?.waterSource
                  ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${wsDataDetails?.waterSource?.toUpperCase()?.split(".")[0]}`)
                  : t("NA"),
                oldValue:
                  wsDataDetails?.waterSource != wsOldData?.waterSource
                    ? [
                        {
                          value: wsDataDetails?.waterSource
                            ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${wsDataDetails?.waterSource?.toUpperCase()?.split(".")[0]}`)
                            : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.waterSource
                              ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${wsOldData?.waterSource?.toUpperCase()?.split(".")[0]}`)
                              : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_PIPE_SIZE_IN_INCHES_LABEL",
                value: wsDataDetails?.pipeSize || t("NA"),
                oldValue:
                  wsDataDetails?.pipeSize != wsOldData?.pipeSize
                    ? [
                        { value: wsDataDetails?.pipeSize || t("NA"), className: "newValue", style: { display: "inline" } },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.pipeSize || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_SERV_DETAIL_WATER_SUB_SOURCE",
                value: wsDataDetails?.waterSource ? t(`${wsDataDetails?.waterSource?.toUpperCase()?.split(".")[1]}`) : t("NA"),
                oldValue:
                  wsDataDetails?.waterSource != wsOldData?.waterSource
                    ? [
                        {
                          value: wsDataDetails?.waterSource ? t(`${wsDataDetails?.waterSource?.toUpperCase()?.split(".")[1]}`) : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.waterSource ? t(`${wsOldData?.waterSource?.toUpperCase()?.split(".")[1]}`) : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
            ]
          : [
              {
                title: "WS_SERV_DETAIL_CONN_TYPE",
                value: wsDataDetails?.connectionType
                  ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(wsDataDetails?.connectionType?.toUpperCase(), " ", "_")}`)
                  : t("NA"),
                oldValue:
                  wsDataDetails?.connectionType != wsOldData?.connectionType
                    ? [
                        {
                          value: wsDataDetails?.connectionType
                            ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(wsDataDetails?.connectionType?.toUpperCase(), " ", "_")}`)
                            : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionType
                              ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(wsOldData?.connectionType?.toUpperCase(), " ", "_")}`)
                              : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_NUMBER_WATER_CLOSETS_LABEL",
                value: wsDataDetails?.noOfWaterClosets || t("NA"),
                oldValue:
                  wsDataDetails?.noOfWaterClosets != wsOldData?.noOfWaterClosets
                    ? [
                        {
                          value: wsDataDetails?.noOfWaterClosets || t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.noOfWaterClosets || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_SERV_DETAIL_NO_OF_TOILETS",
                value: wsDataDetails?.noOfToilets || t("NA"),
                oldValue:
                  wsDataDetails?.noOfToilets != wsOldData?.noOfToilets
                    ? [
                        {
                          value: wsDataDetails?.noOfToilets || t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.noOfToilets || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
            ],
    };

    const activationDetails = {
      title: "WS_ACTIVATION_DETAILS",
      asSectionHeader: true,
      values:
        wsDataDetails?.connectionType == "Metered"
          ? [
              {
                title: "WS_SERV_DETAIL_METER_ID",
                value: wsDataDetails?.meterId || t("NA"),
                oldValue:
                  wsDataDetails?.meterId != wsOldData?.meterId
                    ? [
                        {
                          value: wsDataDetails?.meterId || t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.meterId || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_INITIAL_METER_READING_LABEL",
                value: wsDataDetails?.additionalDetails?.initialMeterReading || t("NA"),
                oldValue:
                  wsDataDetails?.additionalDetails?.initialMeterReading != wsOldData?.additionalDetails?.initialMeterReading
                    ? [
                        {
                          value: wsDataDetails?.additionalDetails?.initialMeterReading || t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${wsOldData?.additionalDetails?.initialMeterReading || t("NA")}`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_INSTALLATION_DATE_LABEL",
                value: wsDataDetails?.meterInstallationDate ? convertEpochToDate(wsDataDetails?.meterInstallationDate) : t("NA"),
                oldValue:
                  wsDataDetails?.meterInstallationDate != wsOldData?.meterInstallationDate
                    ? [
                        {
                          value: wsDataDetails?.meterInstallationDate ? convertEpochToDate(wsDataDetails?.meterInstallationDate) : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.meterInstallationDate ? convertEpochToDate(wsOldData?.meterInstallationDate) : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              {
                title: "WS_SERV_DETAIL_CONN_EXECUTION_DATE",
                value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
                oldValue:
                  wsDataDetails?.connectionExecutionDate != wsOldData?.connectionExecutionDate
                    ? [
                        {
                          value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionExecutionDate ? convertEpochToDate(wsOldData?.connectionExecutionDate) : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              ...(wsDataDetails?.dateEffectiveFrom
                ? [
                    {
                      title: "WS_MODIFICATIONS_EFFECTIVE_FROM",
                      value: wsDataDetails?.dateEffectiveFrom ? convertEpochToDate(wsDataDetails?.dateEffectiveFrom) : t("NA"),
                      oldValue:
                        wsDataDetails?.dateEffectiveFrom != wsOldData?.dateEffectiveFrom
                          ? [
                              {
                                value: wsDataDetails?.dateEffectiveFrom ? convertEpochToDate(wsDataDetails?.dateEffectiveFrom) : t("NA"),
                                className: "newValue",
                                style: { display: "inline" },
                              },
                              {
                                value: `${t("WS_OLD_LABEL_NAME")} ${
                                  wsOldData?.dateEffectiveFrom ? convertEpochToDate(wsOldData?.dateEffectiveFrom) : t("NA")
                                }`,
                                style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                                className: "oldValue",
                              },
                            ]
                          : null,
                    },
                  ]
                : []),
            ]
          : [
              {
                title: "WS_SERV_DETAIL_CONN_EXECUTION_DATE",
                value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
                oldValue:
                  wsDataDetails?.connectionExecutionDate != wsOldData?.connectionExecutionDate
                    ? [
                        {
                          value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
                          className: "newValue",
                          style: { display: "inline" },
                        },
                        {
                          value: `${t("WS_OLD_LABEL_NAME")} ${
                            wsOldData?.connectionExecutionDate ? convertEpochToDate(wsOldData?.connectionExecutionDate) : t("NA")
                          }`,
                          style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                          className: "oldValue",
                        },
                      ]
                    : null,
              },
              ...(wsDataDetails?.dateEffectiveFrom
                ? [
                    {
                      title: "WS_MODIFICATIONS_EFFECTIVE_FROM",
                      value: wsDataDetails?.dateEffectiveFrom ? convertEpochToDate(wsDataDetails?.dateEffectiveFrom) : t("NA"),
                      oldValue:
                        wsDataDetails?.dateEffectiveFrom != wsOldData?.dateEffectiveFrom
                          ? [
                              {
                                value: wsDataDetails?.dateEffectiveFrom ? convertEpochToDate(wsDataDetails?.dateEffectiveFrom) : t("NA"),
                                className: "newValue",
                                style: { display: "inline" },
                              },
                              {
                                value: `${t("WS_OLD_LABEL_NAME")} ${
                                  wsOldData?.dateEffectiveFrom ? convertEpochToDate(wsOldData?.dateEffectiveFrom) : t("NA")
                                }`,
                                style: { color: "gray", paddingLeft: "10px", display: "inline", fontSize: "13px" },
                                className: "oldValue",
                              },
                            ]
                          : null,
                    },
                  ]
                : []),
            ],
    };

    const djbEmployeeDetails =
      wsDataDetails?.additionalDetails?.isDjbEmployee === true || String(wsDataDetails?.additionalDetails?.isDjbEmployee) === "true"
        ? {
            title: "WS_DJB_EMPLOYEE",
            asSectionHeader: true,
            values: [
              { title: "WS_DJB_EMPLOYEE", value: t("CORE_COMMON_YES") },
              { title: "WS_EMPLOYEE_ID", value: wsDataDetails?.additionalDetails?.employeeId || t("NA") },
              { title: "WS_EMPLOYEE_DESIGNATION", value: wsDataDetails?.additionalDetails?.designation || t("NA") },
            ],
          }
        : null;

    let details = [];
    const isLabelShow = {
      title: "",
      asSectionHeader: true,
      isLabelShow: true,
      additionalDetails: { isLabelShow: true },
    };
    details = [
      ...details,
      isLabelShow,
      applicationHeaderDetails,
      propertyDetails,
      connectionHolderDetails,
      ...(djbEmployeeDetails ? [djbEmployeeDetails] : []),
      connectionDetails,
      activationDetails,
      documentDetails,
    ];
    wsDataDetails.serviceType = serviceDataType;

    return {
      applicationData: wsDataDetails,
      applicationDetails: details,
      tenantId: wsDataDetails?.tenantId,
      applicationNo: wsDataDetails?.applicationNo,
      applicationStatus: wsDataDetails?.applicationStatus,
      propertyDetails: propertyDataDetails,
      processInstancesDetails: workFlowDataDetails?.ProcessInstances,
      oldApplication: wsOldData,
    };
  },

  applicationDetailsBillAmendment: async (t, tenantId, applicationNumber, serviceType = "WATER", config = {}, businessService = "WS.AMENDMENT") => {
    businessService = serviceType === "WATER" ? "WS.AMENDMENT" : "SW.AMENDMENT";
    const businessServiceWf = await WorkflowService.init(tenantId, businessService);

    let billAmendSearchService = "WS";
    if (serviceType != "WATER") {
      billAmendSearchService = "SW";
    }
    const billAmendmentSearch = await WSSearch.searchAmendment(tenantId, applicationNumber, billAmendSearchService);

    const amendment = billAmendmentSearch?.Amendments?.[0];
    const consumerCode = amendment?.consumerCode;
    if (!amendment || !consumerCode) {
      return {
        applicationData: {},
        applicationDetails: [],
        tenantId,
      };
    }

    const filtersForWSSearch = {
      connectionNumber: consumerCode,
      searchType: "CONNECTION",
      billAmendSearchService,
      isPropertyDetailsRequired: true,
    };

    let propertyids = "",
      consumercodes = "",
      businessIds = "";

    const response = await WSSearch.application(tenantId, filtersForWSSearch, serviceType);

    const wsData = cloneDeep(response?.WaterConnection || response?.SewerageConnections);

    const filters = { applicationNumber: wsData?.[0]?.applicationNo };

    wsData?.forEach((item) => {
      propertyids = propertyids + item?.propertyId + ",";
      consumercodes = consumercodes + item?.applicationNo + ",";
    });

    let propertyfilter = { propertyIds: propertyids.substring(0, propertyids.length - 1) };

    if (propertyids !== "" && filters?.locality) propertyfilter.locality = filters?.locality;

    config = { enabled: propertyids !== "" ? true : false };

    let properties = null;
    if (propertyfilter.propertyIds && propertyfilter.propertyIds !== "undefined" && propertyfilter.propertyIds !== "") {
      properties = await WSSearch.property(tenantId, propertyfilter);
    }

    const { Demands: BillDemandDetails } = await PaymentService.demandSearch(tenantId, filtersForWSSearch?.connectionNumber, billAmendSearchService);
    const billServiceTaxHeadMaster = await MdmsService.getWSTaxHeadMaster(tenantId, "WS");
    const billServiceTaxHeadMasterForBillAmendment = billServiceTaxHeadMaster?.BillingService?.TaxHeadMaster?.filter((w) => w.IsBillamend);
    const actualFieldsAndAmountOfBillDetails =
      BillDemandDetails?.[0]?.demandDetails?.filter((e) =>
        billServiceTaxHeadMasterForBillAmendment?.find((taxHeadMaster) => taxHeadMaster.code === e.taxHeadMasterCode)
      ) || [];
    const billData = await WSSearch.searchBills(tenantId, consumercodes);

    if (filters?.applicationNumber) businessIds = filters?.applicationNumber;

    const workflowDetails = await WSSearch.workflowDataDetails(tenantId, applicationNumber);

    const wsDataDetails = cloneDeep(response?.WaterConnection?.[0] || response?.SewerageConnections?.[0]);
    const propertyDataDetails = cloneDeep(properties?.Properties?.[0]);
    const billDetails = cloneDeep(billData);
    const workFlowDataDetails = cloneDeep(workflowDetails);
    const serviceDataType = cloneDeep(serviceType);

    const applicationHeaderDetails = {
      title: " ",
      asSectionHeader: true,
      values: [{ title: "PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL", value: wsDataDetails?.connectionNo || t("NA") }],
    };

    const propertyDetails = {
      title: "WS_AMOUNT_DETAILS",
      asSectionHeader: true,
      values: [
        ...(actualFieldsAndAmountOfBillDetails?.map((e) => ({
          title: e?.taxHeadMasterCode,
          value: `₹ ${e?.taxAmount}`,
        })) || []),
        {
          title: "WS_REVISED_DEMAND",
          value: `₹ ${Math.round(actualFieldsAndAmountOfBillDetails?.reduce((acc, curr) => (curr?.taxAmount || 0) + acc, 0) || 0)}`,
        },
      ],
    };

    const tableData = amendment?.additionalDetails?.searchBillDetails;
    const action = tableData?.action;
    const tableHeader = ["WS_TAX_HEAD", "WS_CURRENT_DEMAND", `WS_${action}_HEAD`, "WS_REVISED_DEMAND"];
    const tableRows = [];
    const taxHeads = Object.keys(tableData?.actionPerformed);
    const actionPerformed = tableData?.actionPerformed;
    const originalDemand = tableData?.originalDemand;
    const getTaxHeadAmount = (obj, taxHead) => {
      return parseInt(obj[taxHead] ? obj[taxHead] : 0);
    };

    let sumCurrent = 0;
    let sumApplied = 0;
    let sumRevised = 0;
    taxHeads.map((taxHead) => {
      const currentDemand = getTaxHeadAmount(originalDemand, taxHead);
      const appliedDemand = getTaxHeadAmount(actionPerformed, taxHead);
      const revisedDemand = action === "REBATE" ? currentDemand - appliedDemand : currentDemand + appliedDemand;
      sumCurrent += currentDemand;
      sumApplied += appliedDemand;
      sumRevised += revisedDemand;
      tableRows.push([taxHead, `₹${currentDemand}`, `₹${appliedDemand}`, `₹${revisedDemand}`]);
    });
    tableRows.push(["WS_TOTAL_DUE", `₹${sumCurrent}`, `₹${sumApplied}`, `₹${sumRevised}`]);

    const tableDetails = {
      title: "WS_AMOUNT_DETAILS",
      asSectionHeader: true,
      isTable: true,
      headers: tableHeader,
      action,
      tableRows,
    };

    function getReasonDocNoHeader(amendmentReason) {
      if (amendmentReason === "COURT_CASE_SETTLEMENT") return "WS_COURT_ORDER_NO";
      else if (amendmentReason === "ARREAR_WRITE_OFF" || amendmentReason === "ONE_TIME_SETTLEMENT") return "WS_GOVERNMENT_NOTIFICATION_NUMBER";
      else return "WS_DOCUMENT_NO";
    }

    let connectionHolderDetails = {
      title: "WS_DEMAND_REVISION_BASIS_DETAILS",
      asSectionHeader: true,
      values: [
        { title: "WS_DEMAND_REVISION_BASIS", value: billAmendmentSearch?.Amendments?.[0]?.amendmentReason },
        {
          title: getReasonDocNoHeader(billAmendmentSearch?.Amendments?.[0]?.amendmentReason),
          value: billAmendmentSearch?.Amendments?.[0]?.reasonDocumentNumber,
        },
        { title: "WS_COMMON_FROM_DATE_LABEL", value: Digit.DateUtils.ConvertTimestampToDate(billAmendmentSearch?.Amendments?.[0]?.effectiveFrom) },
        {
          ...(billAmendmentSearch?.Amendments?.[0]?.amendmentReason !== "COURT_CASE_SETTLEMENT" && {
            title: "WS_COMMON_TO_DATE_LABEL",
            value: Digit.DateUtils.ConvertTimestampToDate(billAmendmentSearch?.Amendments?.[0]?.effectiveTill),
          }),
        },
      ]?.filter((ob) => JSON.stringify(ob) !== "{}"),
    };
    const documentDetails = {
      title: "",
      asSectionHeader: true,
      additionalDetails: {
        documents: [
          {
            title: "BILL_AMEND_DOCS_UPLOADED",
            BS: "BillAmend",
            values: billAmendmentSearch.Amendments[0]?.documents?.map((document) => {
              return {
                title: `WS_${document?.documentType}`,
                documentType: document?.documentType,
                documentUid: document?.documentUid,
                fileStoreId: document?.fileStoreId,
              };
            }),
          },
        ],
      },
    };

    const details = [applicationHeaderDetails, tableDetails, connectionHolderDetails, documentDetails];
    wsDataDetails.serviceType = serviceDataType;

    if (billAmendmentSearch?.Amendments?.[0]) {
      wsDataDetails.billAmendmentDetails = billAmendmentSearch.Amendments[0];
      wsDataDetails.isBillAmend = true;
    }

    return {
      applicationData: wsDataDetails,
      applicationDetails: details,
      tenantId: wsDataDetails?.tenantId,
      applicationNo: wsDataDetails?.applicationNo,
      applicationStatus: wsDataDetails?.applicationStatus,
      propertyDetails: propertyDataDetails,
      billDetails: billDetails?.Bill,
      processInstancesDetails: workFlowDataDetails?.ProcessInstances,
      amendment: billAmendmentSearch.Amendments[0],
      businessServiceWf,
    };
  },
  applicationDetailsBillAmendmentv2: async () => {},
  connectionDetails: async (t, tenantId, connectionNumber, serviceType = "WATER", config = {}) => {
    const filters = { connectionNumber, searchType: "CONNECTION" };

    let propertyids = "",
      consumercodes = "",
      businessIds = [];

    const response = await WSSearch.application(tenantId, filters, serviceType);

    const wsData = cloneDeep(serviceType == "WATER" ? response?.WaterConnection : response?.SewerageConnections);

    wsData?.forEach((item) => {
      propertyids = propertyids + item?.propertyId + ",";
      consumercodes = consumercodes + item?.connectionNo + ",";
    });

    let propertyfilter = { propertyIds: propertyids.substring(0, propertyids.length - 1) };

    if (propertyids !== "" && filters?.locality) propertyfilter.locality = filters?.locality;

    config = { enabled: propertyids !== "" ? true : false };

    let properties = null;
    if (propertyfilter.propertyIds && propertyfilter.propertyIds !== "undefined" && propertyfilter.propertyIds !== "") {
      properties = await WSSearch.property(tenantId, propertyfilter);
    }

    const wsResponseForWorkflow = await WSSearch.application(tenantId, { connectionNumber }, serviceType);

    const wsResponseForWorkflowData = cloneDeep(
      serviceType == "WATER" ? wsResponseForWorkflow?.WaterConnection : wsResponseForWorkflow?.SewerageConnections
    );

    const noOfConnections = cloneDeep(wsResponseForWorkflowData);
    let isDisconnectionDone = false;
    if (noOfConnections?.length > 0) {
      const data = noOfConnections?.filter(
        (data) => data?.applicationStatus == "DISCONNECTION_EXECUTED" && data?.applicationType.includes("DISCONNECT")
      );
      if (data?.length) isDisconnectionDone = true;
    }

    wsResponseForWorkflowData?.forEach((item) => {
      item?.applicationNo && businessIds.push(item?.applicationNo);
    });

    const workflowDetails = await WSSearch.workflowDataDetails(tenantId, businessIds.join(","));

    const wsDataDetails = cloneDeep(serviceType == "WATER" ? response?.WaterConnection?.[0] : response?.SewerageConnections?.[0]);

    const propertyDataDetails = cloneDeep(properties?.Properties?.[0]);
    const workFlowDataDetails = cloneDeep(workflowDetails);
    const serviceDataType = cloneDeep(serviceType);

    const serviceTypeOfData = serviceType == "WATER" ? "WS" : "SW";
    const collectionNumber = wsDataDetails?.connectionNo;
    const colletionOFData = await WSSearch.colletionData({ tenantId, serviceTypeOfData, collectionNumber }, {});
    const fetchBills = await WSSearch.fetchBillData({ tenantId, serviceTypeOfData, collectionNumber });

    const applicationHeaderDetails = {
      title: "WS_COMMON_SERV_DETAIL",
      asSectionHeader: true,
      values:
        serviceType == "WATER"
          ? [
              { title: "PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL", value: wsDataDetails?.connectionNo || t("NA") },
              {
                title: "WS_SERVICE_NAME_LABEL",
                value: t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType ? wsDataDetails?.applicationType : wsDataDetails?.serviceType}`),
              },
              {
                title: "WS_SERV_DETAIL_CONN_TYPE",
                value: wsDataDetails?.connectionType
                  ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${stringReplaceAll(wsDataDetails?.connectionType?.toUpperCase(), " ", "_")}`)
                  : t("NA"),
              },
              { title: "WS_SERV_DETAIL_NO_OF_TAPS", value: wsDataDetails?.noOfTaps || t("NA") },
              { title: "WS_PIPE_SIZE_IN_INCHES_LABEL", value: wsDataDetails?.pipeSize || t("NA") },
              {
                title: "WS_SERV_DETAIL_WATER_SOURCE",
                value: wsDataDetails?.waterSource
                  ? t(`WS_SERVICES_MASTERS_WATERSOURCE_${wsDataDetails?.waterSource?.toUpperCase()?.split(".")[0]}`)
                  : t("NA"),
              },
              {
                title: "WS_SERV_DETAIL_WATER_SUB_SOURCE",
                value: wsDataDetails?.waterSource ? t(`${wsDataDetails?.waterSource?.toUpperCase()?.split(".")[1]}`) : t("NA"),
              },
              {
                title: "WS_SERV_DETAIL_CONN_EXECUTION_DATE",
                value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
              },
              { title: "WS_SERV_DETAIL_METER_ID", value: wsDataDetails?.meterId || t("NA") },
              {
                title: "WS_INSTALLATION_DATE_LABEL",
                value: wsDataDetails?.meterInstallationDate ? convertEpochToDate(wsDataDetails?.meterInstallationDate) : t("NA"),
              },
              { title: "WS_INITIAL_METER_READING_LABEL", value: wsDataDetails?.additionalDetails?.initialMeterReading || t("NA") },
              {
                title: "WS_VIEW_CONSUMPTION_DETAIL",
                to: `/digit-ui/employee/ws/consumption-details?applicationNo=${wsDataDetails?.connectionNo}&tenantId=${
                  wsDataDetails?.tenantId
                }&service=${serviceType}&from=${
                  window.location.href.includes("bill-details") ? "ABG_BILL_DETAILS_HEADER" : "WS_COMMON_CONNECTION_DETAIL"
                }`,
                value: "",
                isLink: wsDataDetails?.connectionType === "Metered" ? true : false,
              },
            ]
          : [
              { title: "PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL", value: wsDataDetails?.connectionNo || t("NA") },
              {
                title: "WS_SERVICE_NAME_LABEL",
                value: t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType ? wsDataDetails?.applicationType : wsDataDetails?.serviceType}`),
              },
              { title: "WS_NUMBER_WATER_CLOSETS_LABEL", value: wsDataDetails?.noOfWaterClosets || t("NA") },
              { title: "WS_SERV_DETAIL_NO_OF_TOILETS", value: wsDataDetails?.noOfToilets || t("NA") },
              {
                title: "WS_SERV_DETAIL_CONN_EXECUTION_DATE",
                value: wsDataDetails?.connectionExecutionDate ? convertEpochToDate(wsDataDetails?.connectionExecutionDate) : t("NA"),
              },
            ],
    };

    const propertyDetails = {
      title: "WS_COMMON_PROPERTY_DETAILS",
      asSectionHeader: true,
      values: [
        // { title: "WS_PROPERTY_ID_LABEL", value: propertyDataDetails?.propertyId },
        {
          title: "WS_COMMON_OWNER_NAME_LABEL",
          value: getOwnerNames(propertyDataDetails, t),
          privacy: {
            uuid: propertyDataDetails?.owners?.[0]?.uuid,
            fieldName: "name",
            model: "User",
          },
        },
        {
          title: "WS_PROPERTY_ADDRESS_LABEL",
          value: getAddress(propertyDataDetails?.address, t),
          privacy: {
            uuid: propertyDataDetails?.owners?.[0]?.uuid,
            fieldName: ["doorNo", "street", "landmark"],
            model: "Property",
            showValue: true,
            loadData: {
              serviceName: "/property-services/property/_search",
              requestBody: {},
              requestParam: { tenantId, propertyIds: propertyids },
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
          },
        },
        {
          title: "WS_VIEW_PROPERTY_DETAIL",
          to: `/digit-ui/employee/commonpt/view-property?propertyId=${propertyDataDetails?.propertyId}&tenantId=${
            propertyDataDetails?.tenantId || tenantId
          }&from=${window.location.href.includes("bill-details") ? "ABG_BILL_DETAILS_HEADER" : "WS_COMMON_CONNECTION_DETAIL"}`,
          value: "",
          isLink: true,
        },
      ],
    };

    const appTypeRaw =
      wsDataDetails?.additionalDetails?.applicantType?.code ||
      wsDataDetails?.additionalDetails?.applicantType?.name ||
      wsDataDetails?.additionalDetails?.applicantType?.i18nKey ||
      wsDataDetails?.additionalDetails?.applicantType ||
      wsDataDetails?.applicantType ||
      "";
    const isAuthRepApp = String(appTypeRaw).toLowerCase().includes("authorized") || String(appTypeRaw).toLowerCase().includes("representative");
    const connectionHolderTitle = isAuthRepApp ? t("WS_APPLICANT_DETAILS_AUTHORIZED_REPRESENTATIVE") : t("WS_CONNECTION_HOLDER_DETAILS");

    const connectionHolderDetails = {
      title: connectionHolderTitle,
      asSectionHeader: true,
      values:
        wsDataDetails?.connectionHolders != null && wsDataDetails?.connectionHolders.length > 0
          ? [
              {
                title: "WS_OWN_DETAIL_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.name || t("NA"),
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: "name",
                  model: "WnSConnectionOwner",
                },
              },
              {
                title: "WS_OWN_DETAIL_MIDDLE_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.middleName || t("NA"),
              },
              {
                title: "WS_OWN_DETAIL_LAST_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.lastName || t("NA"),
              },
              {
                title: "WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.gender,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: "gender",
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, connectionNumber, searchType: "CONNECTION" },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].gender"
                        : "SewerageConnections[0].connectionHolders[0].gender",
                    isArray: false,
                  },
                },
              },
              {
                title: "CORE_COMMON_MOBILE_NUMBER",
                value: wsDataDetails?.connectionHolders?.[0]?.mobileNumber,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: "connectionHoldersMobileNumber",
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, connectionNumber, searchType: "CONNECTION" },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].mobileNumber"
                        : "SewerageConnections[0].connectionHolders[0].mobileNumber",
                    isArray: false,
                  },
                },
              },
              {
                title: "WS_CONN_HOLDER_COMMON_FATHER_OR_HUSBAND_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.fatherOrHusbandName,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: "fatherOrHusbandName",
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, connectionNumber, searchType: "CONNECTION" },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].fatherOrHusbandName"
                        : "SewerageConnections[0].connectionHolders[0].fatherOrHusbandName",
                    isArray: false,
                  },
                },
              },
              {
                title: "WS_CONN_HOLDER_OWN_DETAIL_RELATION_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.relationship,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["relationship"],
                  model: "WnSConnection",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, connectionNumber, searchType: "CONNECTION" },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].relationship"
                        : "SewerageConnections[0].connectionHolders[0].relationship",
                    isArray: false,
                  },
                },
              },

              {
                title: "WS_OWNER_SPECIAL_CATEGORY",
                value: wsDataDetails?.connectionHolders?.[0]?.ownerType
                  ? !wsDataDetails?.connectionHolders?.[0]?.ownerType?.includes("*")
                    ? `PROPERTYTAX_OWNERTYPE_${wsDataDetails?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`
                    : wsDataDetails?.connectionHolders?.[0]?.ownerType
                  : "NA",
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["ownerType"],
                  model: "WnSConnection",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, connectionNumber, searchType: "CONNECTION" },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].ownerType"
                        : "SewerageConnections[0].connectionHolders[0].ownerType",
                    isArray: false,
                    d: (res) => {
                      let resultString = res?.WaterConnection?.[0]
                        ? t(`PROPERTYTAX_OWNERTYPE_${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`)
                        : t(`PROPERTYTAX_OWNERTYPE_${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`);
                      return resultString;
                    },
                  },
                },
              },
              {
                title: "CORE_COMMON_EMAIL_ID",
                value: wsDataDetails?.connectionHolders?.[0]?.emailId,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: "connectionHoldersEmailId",
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, connectionNumber, searchType: "CONNECTION" },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].emailId"
                        : "SewerageConnections[0].connectionHolders[0].emailId",
                    isArray: false,
                  },
                },
              },
            ]
          : [{ title: "WS_CONN_HOLDER_SAME_AS_OWNER_DETAILS", value: t("SCORE_YES") }],
    };

    const isApplicationApproved = workFlowDataDetails?.ProcessInstances?.[0]?.state.isTerminateState;
    const isLabelShow = {
      title: "",
      asSectionHeader: true,
      isLabelShow: true,
      additionalDetails: { isLabelShow: true },
    };

    let details = [];
    const djbEmployeeDetails =
      wsDataDetails?.additionalDetails?.isDjbEmployee === true || String(wsDataDetails?.additionalDetails?.isDjbEmployee) === "true"
        ? {
            title: "WS_DJB_EMPLOYEE",
            asSectionHeader: true,
            values: [
              { title: "WS_DJB_EMPLOYEE", value: t("CORE_COMMON_YES") },
              { title: "WS_EMPLOYEE_ID", value: wsDataDetails?.additionalDetails?.employeeId || t("NA") },
              { title: "WS_EMPLOYEE_DESIGNATION", value: wsDataDetails?.additionalDetails?.designation || t("NA") },
            ],
          }
        : null;

    details = [
      ...details,
      isLabelShow,
      applicationHeaderDetails,
      propertyDetails,
      connectionHolderDetails,
      ...(djbEmployeeDetails ? [djbEmployeeDetails] : []),
    ];
    wsDataDetails.serviceType = serviceDataType;
    wsDataDetails.property = propertyDataDetails;
    return {
      applicationData: wsDataDetails,
      applicationDetails: details,
      tenantId: wsDataDetails?.tenantId,
      applicationNo: wsDataDetails?.applicationNo,
      applicationStatus: wsDataDetails?.applicationStatus,
      propertyDetails: propertyDataDetails,
      processInstancesDetails: workFlowDataDetails?.ProcessInstances,
      colletionOfData: colletionOFData?.Payments,
      fetchBillsData: fetchBills?.Bill,
      isApplicationApproved: isApplicationApproved,
      isDisconnectionDone: isDisconnectionDone,
    };
  },

  disConnectionDetails: async (t, tenantId, applicationNumber, serviceType = "WATER", config = {}) => {
    const filters = { applicationNumber };
    let propertyids = "",
      consumercodes = "",
      businessIds = "";

    const response = await WSSearch.application(tenantId, filters, serviceType);

    const appSessionDetails = sessionStorage.getItem("WS_SESSION_APPLICATION_DETAILS");
    const wsApplicationDetails = appSessionDetails ? JSON.parse(appSessionDetails) : "";
    if (
      response?.WaterConnection?.[0] &&
      wsApplicationDetails?.applicationType &&
      wsApplicationDetails?.applicationNo == response?.WaterConnection?.[0]?.applicationNo
    ) {
      response.WaterConnection[0] = wsApplicationDetails;
    }

    if (
      response?.SewerageConnections?.[0] &&
      wsApplicationDetails?.applicationType &&
      wsApplicationDetails?.applicationNo == response?.SewerageConnections?.[0]?.applicationNo
    ) {
      response.SewerageConnections[0] = wsApplicationDetails;
    }

    const wsData = cloneDeep(serviceType == "WATER" ? response?.WaterConnection : response?.SewerageConnections);

    wsData?.forEach((item) => {
      propertyids = propertyids + item?.propertyId + ",";
      consumercodes = consumercodes + item?.applicationNo + ",";
    });

    let propertyfilter = { propertyIds: propertyids.substring(0, propertyids.length - 1) };

    if (propertyids !== "" && filters?.locality) propertyfilter.locality = filters?.locality;

    config = { enabled: propertyids !== "" ? true : false };

    let properties = null;
    if (propertyfilter.propertyIds && propertyfilter.propertyIds !== "undefined" && propertyfilter.propertyIds !== "") {
      properties = await WSSearch.property(tenantId, propertyfilter);
    }

    if (filters?.applicationNumber) businessIds = filters?.applicationNumber;

    const workflowDetails = await WSSearch.workflowDataDetails(tenantId, businessIds);

    tenantId = wsData?.[0]?.tenantId ? wsData?.[0]?.tenantId : tenantId;
    const serviceTypeOfData = serviceType == "WATER" ? "WS.DISCONNECTION" : "SW.DISCONNECTION";
    const collectionNumber = filters?.applicationNumber || wsData?.[0]?.applicationNo || wsData?.[0]?.connectionNo;

    const fetchBillData = await WSSearch.fetchBillData({ tenantId, serviceTypeOfData, collectionNumber });

    const wsDataDetails = cloneDeep(wsData?.[0]);
    const propertyDataDetails = cloneDeep(properties?.Properties?.[0]);
    const workFlowDataDetails = cloneDeep(workflowDetails);
    const serviceDataType = cloneDeep(serviceType);
    const wsApplicationType = cloneDeep(wsDataDetails?.applicationType);
    let applicationType = "";
    if (wsApplicationType.includes("DISCONNECT") && wsDataDetails?.isDisconnectionTemporary) applicationType = "WS_DISCONNECTIONTYPE_TEMPORARY";
    else applicationType = "WS_DISCONNECTIONTYPE_PERMANENT";

    const applicationHeaderDetails = {
      title: " ",
      asSectionHeader: true,
      values: [
        { title: "PDF_STATIC_LABEL_APPLICATION_NUMBER_LABEL", value: wsDataDetails?.applicationNo || t("NA") },
        { title: "PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL", value: wsDataDetails?.connectionNo || t("NA") },
        {
          title: "WS_SERVICE_NAME_LABEL",
          value: t(`WS_APPLICATION_TYPE_${wsDataDetails?.applicationType ? wsDataDetails?.applicationType : wsDataDetails?.serviceType}`),
        },
        { title: "PDF_STATIC_LABEL_WS_CONSOLIDATED_ACKNOWELDGMENT_DISCONNECTION_TYPE", value: t(`${applicationType}`) },
        {
          title: "WNS_COMMON_TABLE_COL_AMT_DUE_LABEL",
          value: fetchBillData.Bill[0]?.totalAmount ? "₹ " + fetchBillData.Bill[0]?.totalAmount : "₹ 0",
        },
        {
          title: "WS_DISCONNECTION_PROPOSED_DATE",
          value: wsDataDetails?.dateEffectiveFrom ? convertEpochToDate(wsDataDetails?.dateEffectiveFrom) : t("NA"),
        },
        {
          title: "WS_DISCONNECTION_EXECUTED_DATE",
          value: wsDataDetails?.disconnectionExecutionDate ? convertEpochToDate(wsDataDetails?.disconnectionExecutionDate) : t("NA"),
        },
        { title: "WS_DISCONNECTION_REASON", value: wsDataDetails?.disconnectionReason || t("NA") },
      ],
    };

    const propertyDetails = {
      title: "WS_COMMON_PROPERTY_DETAILS",
      asSectionHeader: true,
      values: [
        // { title: "WS_PROPERTY_ID_LABEL", value: propertyDataDetails?.propertyId },
        { title: "WS_COMMON_OWNER_NAME_LABEL", value: getOwnerNames(propertyDataDetails, t) },
        {
          title: "WS_PROPERTY_ADDRESS_LABEL",
          value: getAddress(propertyDataDetails?.address, t),
          privacy: {
            uuid: propertyDataDetails?.owners?.[0]?.uuid,
            fieldName: ["doorNo", "street", "landmark"],
            model: "Property",
            showValue: true,
            loadData: {
              serviceName: "/property-services/property/_search",
              requestBody: {},
              requestParam: { tenantId, propertyIds: propertyids },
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
          },
        },
      ],
      additionalDetails: {
        redirectUrl: {
          title: t("WS_VIEW_PROPERTY_DETAILS"),
          url: `/digit-ui/employee/commonpt/view-property?propertyId=${propertyDataDetails?.propertyId}&tenantId=${
            propertyDataDetails?.tenantId || tenantId
          }&from=WS_APPLICATION_DETAILS_HEADER`,
        },
      },
    };

    const appTypeRaw =
      wsDataDetails?.additionalDetails?.applicantType?.code ||
      wsDataDetails?.additionalDetails?.applicantType?.name ||
      wsDataDetails?.additionalDetails?.applicantType?.i18nKey ||
      wsDataDetails?.additionalDetails?.applicantType ||
      wsDataDetails?.applicantType ||
      "";
    const isAuthRepApp = String(appTypeRaw).toLowerCase().includes("authorized") || String(appTypeRaw).toLowerCase().includes("representative");
    const connectionHolderTitle = isAuthRepApp ? t("WS_APPLICANT_DETAILS_AUTHORIZED_REPRESENTATIVE") : t("WS_CONNECTION_HOLDER_DETAILS");

    const connectionHolderDetails = {
      title: connectionHolderTitle,
      asSectionHeader: true,
      values:
        wsDataDetails?.connectionHolders?.length > 0
          ? [
              {
                title: "WS_OWN_DETAIL_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.name || t("NA"),
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["name"],
                  model: "WnSConnectionOwner",
                },
              },
              {
                title: "WS_OWN_DETAIL_MIDDLE_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.middleName || t("NA"),
              },
              {
                title: "WS_OWN_DETAIL_LAST_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.lastName || t("NA"),
              },
              {
                title: "WS_CONN_HOLDER_OWN_DETAIL_GENDER_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.gender,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["gender"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].gender"
                        : "SewerageConnections[0].connectionHolders[0].gender",
                    isArray: false,
                  },
                },
              },
              {
                title: "CORE_COMMON_MOBILE_NUMBER",
                value: wsDataDetails?.connectionHolders?.[0]?.mobileNumber,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["connectionHoldersMobileNumber"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].mobileNumber"
                        : "SewerageConnections[0].connectionHolders[0].mobileNumber",
                    isArray: false,
                  },
                },
              },
              {
                title: "WS_CONN_HOLDER_COMMON_FATHER_OR_HUSBAND_NAME",
                value: wsDataDetails?.connectionHolders?.[0]?.fatherOrHusbandName,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["fatherOrHusbandName"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].fatherOrHusbandName"
                        : "SewerageConnections[0].connectionHolders[0].fatherOrHusbandName",
                    isArray: false,
                  },
                },
              },
              {
                title: "WS_CONN_HOLDER_OWN_DETAIL_RELATION_LABEL",
                value: wsDataDetails?.connectionHolders?.[0]?.relationship,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["relationship"],
                  model: "WnSConnection",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].relationship"
                        : "SewerageConnections[0].connectionHolders[0].relationship",
                    isArray: false,
                  },
                },
              },

              {
                title: "WS_OWNER_SPECIAL_CATEGORY",
                value: wsDataDetails?.connectionHolders?.[0]?.ownerType
                  ? !wsDataDetails?.connectionHolders?.[0]?.ownerType?.includes("*")
                    ? `PROPERTYTAX_OWNERTYPE_${wsDataDetails?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`
                    : wsDataDetails?.connectionHolders?.[0]?.ownerType
                  : "NA",
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["ownerType"],
                  model: "WnSConnection",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].ownerType"
                        : "SewerageConnections[0].connectionHolders[0].ownerType",
                    isArray: false,
                    d: (res) => {
                      let resultString = res?.WaterConnection?.[0]
                        ? t(`PROPERTYTAX_OWNERTYPE_${res?.WaterConnection?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`)
                        : t(`PROPERTYTAX_OWNERTYPE_${res?.SewerageConnections?.[0]?.connectionHolders?.[0]?.ownerType?.toUpperCase()}`);
                      return resultString;
                    },
                  },
                },
              },
              {
                title: "CORE_COMMON_EMAIL_ID",
                value: wsDataDetails?.connectionHolders?.[0]?.emailId,
                privacy: {
                  uuid: wsDataDetails?.connectionHolders?.[0]?.uuid,
                  fieldName: ["connectionHoldersMobileNumber"],
                  model: "WnSConnectionOwner",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].connectionHolders[0].emailId"
                        : "SewerageConnections[0].connectionHolders[0].emailId",
                    isArray: false,
                  },
                },
              },
            ]
          : [{ title: "WS_CONN_HOLDER_SAME_AS_OWNER_DETAILS", value: t("SCORE_YES") }],
    };

    const plumberDetails = {
      title: "WS_COMMON_PLUMBER_DETAILS",
      asSectionHeader: true,
      values:
        wsDataDetails?.additionalDetails?.detailsProvidedBy === "ULB"
          ? [
              // {
              //   title: "WS_ADDN_DETAILS_PLUMBER_PROVIDED_BY",
              //   value: wsDataDetails?.additionalDetails?.detailsProvidedBy
              //     ? t(`WS_PLUMBER_${wsDataDetails?.additionalDetails?.detailsProvidedBy?.toUpperCase()}`)
              //     : t("NA"),
              // },
              { title: "WS_ADDN_DETAILS_PLUMBER_LICENCE_NO_LABEL", value: wsDataDetails?.plumberInfo?.[0]?.licenseNo || t("NA") },
              { title: "WS_ADDN_DETAILS_PLUMBER_NAME_LABEL", value: wsDataDetails?.plumberInfo?.[0]?.name || t("NA") },
              {
                title: "WS_PLUMBER_MOBILE_NO_LABEL",
                value: wsDataDetails?.plumberInfo?.[0]?.mobileNumber || t("NA"),
                privacy: {
                  uuid: wsDataDetails?.applicationNo,
                  fieldName: ["plumberInfoMobileNumber"],
                  model: "WnSConnectionPlumber",
                  showValue: false,
                  loadData: {
                    serviceName: serviceType === "WATER" ? "/ws-services/wc/_search" : "/sw-services/swc/_search",
                    requestBody: {},
                    requestParam: { tenantId, applicationNumber },
                    jsonPath:
                      serviceType === "WATER"
                        ? "WaterConnection[0].plumberInfo[0].mobileNumber"
                        : "SewerageConnections[0].plumberInfo[0].mobileNumber",
                    isArray: false,
                  },
                },
              },
            ]
          : [
              // {
              //   title: "WS_ADDN_DETAILS_PLUMBER_PROVIDED_BY",
              //   value: wsDataDetails?.additionalDetails?.detailsProvidedBy
              //     ? t(`WS_PLUMBER_${wsDataDetails?.additionalDetails?.detailsProvidedBy?.toUpperCase()}`)
              //     : t("NA"),
              // },
            ],
    };

    const documentDetails = {
      title: "",
      asSectionHeader: true,
      additionalDetails: {
        documents: [
          {
            title: "WS_COMMON_DOCS",
            values: wsDataDetails?.documents?.map((document) => {
              return {
                title: `WS_${document?.documentType}`,
                documentType: document?.documentType,
                documentUid: document?.documentUid,
                documentNumber: document?.documentNumber,
                fileStoreId: document?.fileStoreId,
                originalDoc: document,
              };
            }),
          },
        ],
      },
    };

    let details = [];
    const djbEmployeeDetails =
      wsDataDetails?.additionalDetails?.isDjbEmployee === true || String(wsDataDetails?.additionalDetails?.isDjbEmployee) === "true"
        ? {
            title: "WS_DJB_EMPLOYEE",
            asSectionHeader: true,
            values: [
              { title: "WS_DJB_EMPLOYEE", value: t("CORE_COMMON_YES") },
              { title: "WS_EMPLOYEE_ID", value: wsDataDetails?.additionalDetails?.employeeId || t("NA") },
              { title: "WS_EMPLOYEE_DESIGNATION", value: wsDataDetails?.additionalDetails?.designation || t("NA") },
            ],
          }
        : null;

    const isDisconnectionApplication = wsApplicationType?.includes("DISCONNECT");
    const filteredConnectionHolderDetails = isDisconnectionApplication
      ? {
          ...connectionHolderDetails,
          values: connectionHolderDetails.values?.filter(
            ({ title }) =>
              !["WS_CONN_HOLDER_COMMON_FATHER_OR_HUSBAND_NAME", "WS_CONN_HOLDER_OWN_DETAIL_RELATION_LABEL", "WS_OWNER_SPECIAL_CATEGORY"].includes(
                title
              )
          ),
        }
      : connectionHolderDetails;
    details = [
      ...details,
      applicationHeaderDetails,
      propertyDetails,
      filteredConnectionHolderDetails,
      ...(djbEmployeeDetails ? [djbEmployeeDetails] : []),
      ...(isDisconnectionApplication ? [] : [plumberDetails, documentDetails]),
    ];
    wsDataDetails.serviceType = serviceDataType;
    //for unmasking of plumber mobilenumber in FI/DV edit disconnection
    sessionStorage.removeItem("IsDetailsExists");

    return {
      applicationData: wsDataDetails,
      applicationDetails: details,
      tenantId: wsDataDetails?.tenantId,
      applicationNo: wsDataDetails?.applicationNo,
      applicationStatus: wsDataDetails?.applicationStatus,
      propertyDetails: propertyDataDetails,
      processInstancesDetails: workFlowDataDetails?.ProcessInstances,
    };
  },
};
