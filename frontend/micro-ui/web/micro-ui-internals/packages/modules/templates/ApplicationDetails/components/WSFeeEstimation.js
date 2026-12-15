import React, { useState, Fragment, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Card,
  CardSectionHeader,
  CardLabel,
  LabelFieldPair,
  Modal,
  Dropdown,
  Row,
  StatusTable,
  TextInput,
  Toast,
  BreakLine,
} from "@djb25/digit-ui-react-components";
import cloneDeep from "lodash/cloneDeep";
import _ from "lodash";

const Penality_menu = [
  {
    title: "PT_PENDING_DUES_FROM_EARLIER",
    value: "Pending dues from earlier",
  },
  {
    title: "PT_MISCALCULATION_OF_EARLIER_ASSESSMENT",
    value: "Miscalculation of earlier Assessment",
  },
  {
    title: "PT_ONE_TIME_PENALITY",
    value: "One time penality",
  },
  {
    title: "PT_OTHERS",
    value: "Others",
  },
];
const Rebate_menu = [
  {
    title: "PT_ADVANCED_PAID_BY_CITIZEN_EARLIER",
    value: "Advanced Paid By Citizen Earlier",
  },
  {
    title: "PT_REBATE_PROVIDED_BY_COMMISSIONER_EO",
    value: "Rebate provided by commissioner/EO",
  },
  {
    title: "PT_ADDITIONAL_AMOUNT_CHARGED_FROM_THE_CITIZEN",
    value: "Additional amount charged from the citizen",
  },
  {
    title: "PT_OTHERS",
    value: "Others",
  },
];

const WSFeeEstimation = ({ wsAdditionalDetails, workflowDetails, onlyDisconnectionFee = false, onlyReconnectionFee = false }) => {
  const { t } = useTranslation();
  const [sessionFormData, setSessionFormData, clearSessionFormData] = Digit.Hooks.useSessionStorage("ADHOC_ADD_REBATE_DATA", {});
  const [sessionBillFormData, setSessionBillFormData, clearBillSessionFormData] = Digit.Hooks.useSessionStorage("ADHOC_BILL_ADD_REBATE_DATA", {});
  const appStatus =
    wsAdditionalDetails?.additionalDetails?.appDetails?.applicationStatus ||
    wsAdditionalDetails?.additionalDetails?.data?.applicationStatus ||
    workflowDetails?.data?.processInstances?.[0]?.state?.applicationStatus ||
    workflowDetails?.data?.processInstances?.[0]?.state?.state;

  const timeline =
    workflowDetails?.data?.processInstances ||
    workflowDetails?.ProcessInstances ||
    wsAdditionalDetails?.additionalDetails?.appDetails?.processInstancesDetails ||
    wsAdditionalDetails?.additionalDetails?.processInstancesDetails ||
    [];

  const allTimelineSteps = workflowDetails?.data?.timeline || [];

  const isSendBackToCitizen =
    (Array.isArray(timeline) &&
      timeline.some(
        (step) =>
          step?.action === "SEND_BACK_TO_CITIZEN" ||
          step?.action === "SEND_BACK_TO_CITIZEN_DIRECT"
      )) ||
    (Array.isArray(allTimelineSteps) &&
      allTimelineSteps.some(
        (step) =>
          step?.performedAction === "SEND_BACK_TO_CITIZEN" ||
          step?.performedAction === "SEND_BACK_TO_CITIZEN_DIRECT"
      ));

  const hasPaymentInTimeline =
    (Array.isArray(timeline) &&
      timeline.some(
        (step) =>
          step?.action === "PAY" ||
          step?.state?.state === "PENDING_FOR_PAYMENT" ||
          step?.state?.applicationStatus === "PENDING_FOR_PAYMENT" ||
          step?.state?.state === "PENDING_FOR_ZRO_APPROVAL" ||
          step?.state?.state === "PENDING_FOR_EE_APPROVAL" ||
          step?.state?.applicationStatus === "PENDING_FOR_ZRO_APPROVAL" ||
          step?.state?.applicationStatus === "PENDING_FOR_EE_APPROVAL"
      )) ||
    (Array.isArray(allTimelineSteps) &&
      allTimelineSteps.some(
        (step) =>
          step?.performedAction === "PAY" ||
          step?.state === "PENDING_FOR_PAYMENT" ||
          step?.status === "PENDING_FOR_PAYMENT" ||
          step?.state === "PENDING_FOR_ZRO_APPROVAL" ||
          step?.state === "PENDING_FOR_EE_APPROVAL" ||
          step?.status === "PENDING_FOR_ZRO_APPROVAL" ||
          step?.status === "PENDING_FOR_EE_APPROVAL"
      ));

  const isCitizenActionPostPayment =
    (appStatus === "PENDING_FOR_CITIZEN_ACTION" || appStatus === "PENDING FOR CITIZEN ACTION") &&
    (isSendBackToCitizen || hasPaymentInTimeline);

  const isPostPaymentState =
    (hasPaymentInTimeline || isSendBackToCitizen) &&
    appStatus !== "PENDING_FOR_PAYMENT" &&
    appStatus !== "INITIATED" &&
    appStatus !== "PENDING_FOR_DOCUMENT_VERIFICATION" &&
    (appStatus !== "PENDING_FOR_CITIZEN_ACTION" || isCitizenActionPostPayment) &&
    appStatus !== "PENDING_FOR_FIELD_INSPECTION";

  const isWorkflowPaid =
    appStatus &&
    appStatus !== "INITIATED" &&
    appStatus !== "PENDING_FOR_DOCUMENT_VERIFICATION" &&
    (appStatus !== "PENDING_FOR_CITIZEN_ACTION" || isCitizenActionPostPayment) &&
    appStatus !== "PENDING_FOR_FIELD_INSPECTION" &&
    appStatus !== "PENDING_FOR_PAYMENT" &&
    appStatus !== "PENDING_FOR_FINAL_PAYMENT" &&
    appStatus !== "PENDING_FOR_ADDITIONAL_PAYMENT" &&
    appStatus !== "PENDING_APPROVAL_FOR_MUTATION";

  const isPaid =
    wsAdditionalDetails?.additionalDetails?.isPaid ||
    isWorkflowPaid ||
    isPostPaymentState ||
    isCitizenActionPostPayment
      ? true
      : false;
  const [popup, showPopUp] = useState(false);
  const [fields, setFields] = useState(sessionFormData ? sessionFormData : {});
  const [showToast, setShowToast] = useState(null);
  const [billDetails, setBillDetails] = useState(wsAdditionalDetails.additionalDetails.data ? wsAdditionalDetails.additionalDetails.data : {});
  const [values, setValues] = useState(wsAdditionalDetails.additionalDetails.values ? wsAdditionalDetails.additionalDetails.values : []);
  const isDisconnectionExecuted = wsAdditionalDetails?.additionalDetails?.appDetails?.applicationStatus === "DISCONNECTION_EXECUTED";
  const appType =
    wsAdditionalDetails?.additionalDetails?.appDetails?.applicationType ||
    wsAdditionalDetails?.additionalDetails?.data?.applicationType ||
    "";
  const appNo =
    wsAdditionalDetails?.additionalDetails?.appDetails?.applicationNo ||
    wsAdditionalDetails?.additionalDetails?.data?.applicationNo ||
    "";
  const wfBusinessService =
    workflowDetails?.data?.processInstances?.[0]?.businessService ||
    workflowDetails?.ProcessInstances?.[0]?.businessService ||
    "";
  const isDisconnection =
    appType?.includes("DISCONNECT") || wfBusinessService?.includes("Disconnect") || appNo?.includes("DC");
  const isDisconnectionFeeOnly =
    onlyDisconnectionFee ||
    isDisconnectionExecuted ||
    wsAdditionalDetails?.additionalDetails?.onlyDisconnectionFee ||
    (isDisconnection &&
      [
        "PENDING_FOR_PAYMENT",
        "PENDING_FOR_FINAL_PAYMENT",
        "PENDING_FOR_ADDITIONAL_PAYMENT",
        "PENDING_APPROVAL_FOR_DISCONNECTION",
        "PENDING_FOR_DISCONNECTION_EXECUTION",
        "DISCONNECTION_EXECUTED",
      ].includes(appStatus));
  const isReconnection =
    appType?.includes("RECONNECT") || wfBusinessService?.includes("Reconnection") || appNo?.includes("RC");
  const isReconnectionFeeOnly =
    onlyReconnectionFee ||
    wsAdditionalDetails?.additionalDetails?.onlyReconnectionFee ||
    (isReconnection &&
      ["PENDING_FOR_PAYMENT", "PENDING_APPROVAL_FOR_RECONNECTION", "PENDING_FOR_RECONNECTION_EXECUTION", "CONNECTION_ACTIVATED"].includes(appStatus));

  const billRows = billDetails?.billDetails?.[0]?.billAccountDetails || billDetails?.taxHeadEstimates || [];
  const disconnectionFee = billRows.find((row) => row?.taxHeadCode === "WS_DISCONNECTION_FEE" || row?.taxHeadCode === "SW_DISCONNECTION_FEE");
  const reopeningFee = billRows.find((row) => row?.taxHeadCode === "WS_REOPENING_FEE" || row?.taxHeadCode === "SW_REOPENING_FEE");
  const displayedValues =
    isDisconnectionFeeOnly
      ? values.filter((value) => value?.title === "WS_DISCONNECTION_FEE" || value?.title === "SW_DISCONNECTION_FEE")
      : isReconnectionFeeOnly
      ? values.filter((value) => value?.title === "WS_REOPENING_FEE" || value?.title === "SW_REOPENING_FEE")
      : values;
  const displayedTotalAmount =
    isDisconnectionFeeOnly
      ? disconnectionFee?.amount ?? disconnectionFee?.estimateAmount ?? 0
      : isReconnectionFeeOnly
      ? reopeningFee?.amount ?? reopeningFee?.estimateAmount ?? 0
      : billDetails?.totalAmount;

  const hasAdditionalInfraCharge = Boolean(
    wsAdditionalDetails?.additionalDetails?.hasAdditionalInfraCharge ||
    billRows.some((b) => b?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE") ||
    values.some((v) => v?.title === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" || v?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE")
  );
  const isPropUpdated = Boolean(
    hasAdditionalInfraCharge ||
    wsAdditionalDetails?.additionalDetails?.isPropUpdated ||
    wsAdditionalDetails?.additionalDetails?.isPropertyUpdated ||
    wsAdditionalDetails?.additionalDetails?.appDetails?.additionalDetails?.isPropertyUpdated ||
    wsAdditionalDetails?.additionalDetails?.appDetails?.additionalDetails?.isPropUpdated
  );

  const hasUnpaidCharge =
    isPropUpdated &&
    Boolean(
      wsAdditionalDetails?.additionalDetails?.hasUnpaidCharge !== undefined
        ? wsAdditionalDetails?.additionalDetails?.hasUnpaidCharge
        : (
            billRows.some((b) => {
              const st = String(b?.status || "").toUpperCase();
              return st === "UNPAID" || (b?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" && st !== "PAID");
            }) ||
            values.some((v) => {
              const st = String(v?.status || "").toUpperCase();
              return st === "UNPAID" || ((v?.title === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" || v?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE") && st !== "PAID");
            })
          )
    );

  const displayedIsPaid = isPropUpdated
    ? !hasUnpaidCharge
    : isDisconnectionExecuted
    ? disconnectionFee?.status === "PAID" || isPaid
    : isPaid;

  const stateCode = Digit.ULBService.getStateId();
  const { isMdmsLoading, data: mdmsRes } = Digit.Hooks.ws.useMDMS(stateCode, "BillingService", ["TaxHeadMaster"]);

  useEffect(() => {
    const data = { ...wsAdditionalDetails?.additionalDetails?.appDetails?.additionalDetails };
    if (sessionFormData?.billDetails?.length > 0) {
      const billAccountDetails = sessionFormData?.billDetails?.[0]?.billAccountDetails || sessionFormData?.billDetails?.[0]?.taxHeadEstimates || [];
      const values = billAccountDetails.length > 0 
        ? billAccountDetails.map((bill) => ({
            title: bill?.taxHeadCode,
            value: <span>&#8377;{Number(bill?.amount ?? bill?.estimateAmount ?? 0).toFixed(2)}</span>,
            status: bill?.status,
            taxHeadCode: bill?.taxHeadCode,
            amount: bill?.amount ?? bill?.estimateAmount ?? 0,
          }))
        : [
            { title: "WS_APPLICATION_FEE_HEADER", value: <span>&#8377;{sessionFormData?.billDetails?.[0]?.fee || 0}</span>, amount: sessionFormData?.billDetails?.[0]?.fee || 0 },
            { title: "WS_SERVICE_FEE_HEADER", value: <span>&#8377;{sessionFormData?.billDetails?.[0]?.charge || 0}</span>, amount: sessionFormData?.billDetails?.[0]?.charge || 0 },
            { title: "WS_TAX_HEADER", value: <span>&#8377;{sessionFormData?.billDetails?.[0]?.taxAmount || 0}</span>, amount: sessionFormData?.billDetails?.[0]?.taxAmount || 0 },
          ];
      setValues(values);
      setBillDetails(sessionFormData?.billDetails?.[0]);
    } else {
      setSessionFormData(data);
      setFields(data);
    }
  }, []);

  useEffect(() => {
    if (wsAdditionalDetails?.additionalDetails?.values?.length > 0 && (!sessionFormData?.billDetails || sessionFormData?.billDetails?.length === 0)) {
      setValues(wsAdditionalDetails.additionalDetails.values);
    }
    if (wsAdditionalDetails?.additionalDetails?.data && (!sessionFormData?.billDetails || sessionFormData?.billDetails?.length === 0)) {
      setBillDetails(wsAdditionalDetails.additionalDetails.data);
    }
  }, [wsAdditionalDetails?.additionalDetails?.values, wsAdditionalDetails?.additionalDetails?.data]);

  let validation = {};

  const Heading = (props) => {
    return <h1 className="heading-m">{props.label}</h1>;
  };

  const Close = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF">
      <path d="M0 0h24v24H0V0z" fill="none" />
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
    </svg>
  );

  const CloseBtn = (props) => {
    return (
      <div className="icon-bg-secondary" onClick={props.onClick}>
        <Close />
      </div>
    );
  };

  const closeToast = () => {
    setShowToast(false);
  };

  const addAdhocRebatePenality = (e) => {
    const adhocAmount = fields?.adhocPenalty ? Number(fields?.adhocPenalty) : 0;
    const rebateAmount = fields?.adhocRebate ? Number(fields?.adhocRebate) : 0;
    if (adhocAmount || rebateAmount) {
      const totalAmount = wsAdditionalDetails?.additionalDetails?.data?.totalAmount;
      const demandId = wsAdditionalDetails?.additionalDetails?.data?.billDetails?.[0]?.demandId;

      if (rebateAmount > totalAmount) {
        setShowToast({ isError: false, isWarning: true, key: "error", message: t("ERR_WS_REBATE_GREATER_THAN_AMOUNT") });
      } else {
        const applicationNo = wsAdditionalDetails?.additionalDetails?.appDetails?.applicationNo;
        const tenantId = wsAdditionalDetails?.additionalDetails?.appDetails?.tenantId;
        const appAdditionalDetails = { ...wsAdditionalDetails?.additionalDetails?.appDetails?.additionalDetails, ...fields };
        wsAdditionalDetails.additionalDetails.appDetails.additionalDetails = appAdditionalDetails;

        const data = {
          CalculationCriteria:
            wsAdditionalDetails?.additionalDetails?.appDetails?.service == "WATER"
              ? [
                  {
                    applicationNo: applicationNo,
                    tenantId: tenantId,
                    waterConnection: wsAdditionalDetails.additionalDetails.appDetails,
                  },
                ]
              : [
                  {
                    applicationNo: applicationNo,
                    tenantId: tenantId,
                    sewerageConnection: wsAdditionalDetails.additionalDetails.appDetails,
                  },
                ],
          isconnectionCalculation: false,
          isDisconnectionRequest: Boolean(isDisconnection),
        };

        let businessService = wsAdditionalDetails?.additionalDetails?.appDetails?.service == "WATER" ? "WS" : "SW";
        Digit.WSService.wsCalculationEstimate(data, businessService)
          .then((result, err) => {
            if (result?.Calculation?.[0]?.taxHeadEstimates?.length > 0) {
              result?.Calculation?.[0]?.taxHeadEstimates?.forEach((data) => (data.amount = data.estimateAmount));
            }

            result.Calculation[0].billSlabData = _.groupBy(result?.Calculation?.[0]?.taxHeadEstimates, "category");
            const taxHeadEstimates = result?.Calculation?.[0]?.taxHeadEstimates || [];
            const values = taxHeadEstimates.length > 0 
              ? taxHeadEstimates.map((data) => ({
                  title: data?.taxHeadCode,
                  value: <span>&#8377;{Number(data?.estimateAmount ?? data?.amount ?? 0).toFixed(2)}</span>,
                  status: data?.status,
                  taxHeadCode: data?.taxHeadCode,
                  amount: data?.estimateAmount ?? data?.amount ?? 0,
                }))
              : [
                  { title: "WS_APPLICATION_FEE_HEADER", value: <span>&#8377;{result.Calculation?.[0]?.fee || 0}</span>, amount: result.Calculation?.[0]?.fee || 0 },
                  { title: "WS_SERVICE_FEE_HEADER", value: <span>&#8377;{result.Calculation?.[0]?.charge || 0}</span>, amount: result.Calculation?.[0]?.charge || 0 },
                  { title: "WS_TAX_HEADER", value: <span>&#8377;{result.Calculation?.[0]?.taxAmount || 0}</span>, amount: result.Calculation?.[0]?.taxAmount || 0 },
                ];
            setSessionBillFormData(cloneDeep(result.Calculation[0]));
            setBillDetails(result?.Calculation?.[0]);
            setValues(values);
            fields.billDetails = result?.Calculation;
            setSessionFormData(fields);
            showPopUp(false);
          })
          .catch((e) => {
            setShowToast({
              isError: true,
              isWarning: false,
              key: "error",
              message: e?.response?.data?.Errors[0]?.message ? t(`${e?.response?.data?.Errors[0]?.code}`) : t("PT_COMMON_ADD_REBATE_PENALITY"),
            });
          });
      }
    } else {
      setShowToast({ isError: false, isWarning: true, key: "warning", message: t("ERR_WS_ENTER_ATLEAST_ONE_FIELD") });
    }
  };

  const selectedValuesData = (value, isDropDownValue = false, e) => {
    let values = { ...fields };
    if ((value == "adhocPenalty" || value == "adhocRebate") && e.target.value) {
      const targetValueSign = e?.target?.value == 0 ? 1 : Math.sign(e?.target?.value) || -1;
      if (targetValueSign == 1) {
        values[value] = e.target.value;
      } else {
        values[value] = "";
      }
    } else if (isDropDownValue) {
      values[`${value}_data`] = e;
      values[value] = e.title;
      if (e.title == "PT_OTHERS" && value == "adhocPenaltyReason") values[`adhocPenaltyComment`] = "";
      if (e.title == "PT_OTHERS" && value == "adhocRebateReason") values[`adhocRebateComment`] = "";
    } else {
      values[value] = e.target.value;
    }
    setFields(values);
  };

  return (
    <Fragment>
      <div style={{ lineHeight: "19px", maxWidth: "100%", minWidth: "280px" }}>
        {values && (
          <StatusTable>
            <div>
              {displayedValues?.map((value, index) => {
                const billRow = billRows?.find((b) => b?.taxHeadCode === value?.title || b?.taxHeadCode === value?.taxHeadCode);
                const rawStatus = value?.status || billRow?.status || (value?.title === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" || value?.taxHeadCode === "WS_ADDITIONAL_INFRASTRUCTURE_CHARGE" ? "UNPAID" : "");
                const status = String(rawStatus || "").toUpperCase();
                const isItemPaid = status === "PAID";
                const isItemUnpaid = status === "UNPAID";
                const showItemStatus = isPropUpdated && (isItemPaid || isItemUnpaid);

                return (
                  <Row
                    className="border-none"
                    key={`${value.title || index}`}
                    label={`${t(`${value.title}`)}`}
                    text={
                      showItemStatus ? (
                        <span>
                          {value?.value ? value?.value : <span>&#8377;{Number(value?.amount ?? (billRow?.amount ?? billRow?.estimateAmount ?? 0)).toFixed(2)}</span>}
                          <span
                            style={{
                              color: isItemPaid ? "#2E9E8F" : "#D83A2F",
                              marginLeft: "8px",
                              fontWeight: "600",
                              fontSize: "14px",
                            }}
                          >
                            {isItemPaid ? "(paid)" : "(unpaid)"}
                          </span>
                        </span>
                      ) : (
                        value?.value ? value?.value : ""
                      )
                    }
                  />
                );
              })}
            </div>
            <hr style={{ border: "1px solid #D6D5D4", color: "#D6D5D4", margin: "16px 0px" }} />
            <div>
              <Row
                className="border-none"
                key={`WS_COMMON_TOTAL_AMT`}
                label={`${t(`WS_COMMON_TOTAL_AMT`)}`}
                text={<span>&#8377;{displayedTotalAmount ? Number(displayedTotalAmount).toFixed(2) : "0.00"}</span>}
                textStyle={{ fontSize: "24px", fontWeight: "700" }}
              />
              <Row
                className="border-none"
                key={`CS_INBOX_STATUS_FILTER`}
                label={`${t(`CS_INBOX_STATUS_FILTER`)}`}
                text={displayedIsPaid ? (t("WS_COMMON_PAID_LABEL") || "PAID") : (isPropUpdated ? "UNPAID" : t("WS_COMMON_NOT_PAID"))}
                textStyle={!displayedIsPaid ? { color: "#D83A2F" } : { color: "#2E9E8F" }}
              />
            </div>
          </StatusTable>
        )}

        {popup && (
          <Modal
            headerBarMain={<Heading label={t("PT_ADD_REBATE_PENALITY")} />}
            headerBarEnd={
              <CloseBtn
                onClick={() => {
                  setFields(sessionFormData);
                  showPopUp(false);
                }}
              />
            }
            actionCancelLabel={t("PT_CANCEL")}
            actionCancelOnSubmit={() => {
              setFields(sessionFormData);
              showPopUp(false);
            }}
            actionSaveLabel={t("PT_ADD")}
            actionSaveOnSubmit={(e) => addAdhocRebatePenality(e)}
            hideSubmit={false}
            popupStyles={{ overflowY: "auto", background: "#f0f3f7" }}
          >
            {
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <Card>
                  <CardSectionHeader style={{ fontSize: "16px", fontWeight: "700", lineHeight: "18px", padding: "0px", margin: "0px 0px 10px 0px" }}>
                    {t("PT_AD_PENALTY")}
                  </CardSectionHeader>
                  <LabelFieldPair>
                    <CardLabel>{t("PT_TX_HEADS")}</CardLabel>
                    <div className="field">
                      <Dropdown
                        isMandatory
                        option={Penality_menu}
                        optionKey="title"
                        select={(e) => selectedValuesData("adhocPenaltyReason", true, e)}
                        selected={fields?.adhocPenaltyReason_data || ""}
                        isPropertyAssess={true}
                        name={"adhocPenaltyReason_data"}
                        t={t}
                      />
                    </div>
                  </LabelFieldPair>
                  {fields?.adhocPenaltyReason_data?.title === "PT_OTHERS" && (
                    <LabelFieldPair>
                      <CardLabel>{t("PT_REASON")}</CardLabel>
                      <div className="field">
                        <TextInput
                          style={{ background: "#FAFAFA" }}
                          t={t}
                          type={"text"}
                          isMandatory={false}
                          name="adhocPenaltyComment"
                          value={fields?.adhocPenaltyComment || ""}
                          onChange={(e) => selectedValuesData("adhocPenaltyComment", false, e)}
                          {...(validation = {
                            isRequired: true,
                            pattern: "^[a-zA-Z ]*$",
                            type: "text",
                            title: t("TL_NAME_ERROR_MESSAGE"),
                          })}
                        />
                      </div>
                    </LabelFieldPair>
                  )}
                  <LabelFieldPair>
                    <CardLabel>{t("PT_HEAD_AMT")}</CardLabel>
                    <div className="field">
                      <TextInput
                        style={{ background: "#FAFAFA" }}
                        t={t}
                        type={"number"}
                        isMandatory={false}
                        name="adhocPenalty"
                        value={fields?.adhocPenalty || ""}
                        onChange={(e) => selectedValuesData("adhocPenalty", false, e)}
                        {...(validation = {
                          isRequired: true,
                          pattern: "^[1-9]+[0-9]*$",
                          title: t("ERR_DEFAULT_INPUT_FIELD_MSG"),
                        })}
                      />
                    </div>
                  </LabelFieldPair>
                </Card>

                <Card>
                  <CardSectionHeader style={{ fontSize: "16px", fontWeight: "700", lineHeight: "18px", padding: "0px", margin: "0px 0px 10px 0px" }}>
                    {t("PT_AD_REBATE")}
                  </CardSectionHeader>
                  <LabelFieldPair>
                    <CardLabel>{t("PT_TX_HEADS")}</CardLabel>
                    <div className="field">
                      <Dropdown
                        isMandatory
                        option={Rebate_menu}
                        optionKey="title"
                        select={(e) => selectedValuesData("adhocRebateReason", true, e)}
                        selected={fields?.adhocRebateReason_data || ""}
                        name={"adhocRebateReason_data"}
                        isPropertyAssess={true}
                        t={t}
                      />
                    </div>
                  </LabelFieldPair>
                  {fields?.adhocRebateReason_data?.title === "PT_OTHERS" && (
                    <LabelFieldPair>
                      <CardLabel>{t("PT_REASON")}</CardLabel>
                      <TextInput
                        style={{ background: "#FAFAFA" }}
                        t={t}
                        type={"text"}
                        isMandatory={false}
                        name="adhocRebateComment"
                        value={fields?.adhocRebateComment || ""}
                        onChange={(e) => selectedValuesData("adhocRebateComment", false, e)}
                        {...(validation = {
                          isRequired: true,
                          pattern: "^[a-zA-Z ]*$",
                          type: "text",
                          title: t("TL_NAME_ERROR_MESSAGE"),
                        })}
                      />
                    </LabelFieldPair>
                  )}
                  <LabelFieldPair>
                    <CardLabel>{t("PT_HEAD_AMT")}</CardLabel>
                    <div className="field">
                      <TextInput
                        style={{ background: "#FAFAFA" }}
                        t={t}
                        type={"number"}
                        isMandatory={false}
                        name="adhocRebate"
                        value={fields?.adhocRebate || ""}
                        onChange={(e) => selectedValuesData("adhocRebate", false, e)}
                        {...(validation = {
                          isRequired: true,
                          pattern: "^[1-9]+[0-9]*$",
                          title: t("ERR_DEFAULT_INPUT_FIELD_MSG"),
                        })}
                      />
                    </div>
                  </LabelFieldPair>
                </Card>
              </div>
            }
          </Modal>
        )}
        {showToast && (
          <Toast
            style={{ zIndex: "10000" }}
            warning={showToast?.isWarning}
            error={showToast?.isWarning ? false : true}
            label={t(showToast?.message)}
            onClose={closeToast}
            isDleteBtn={true}
          />
        )}
      </div>
    </Fragment>
  );
};
export default WSFeeEstimation;
