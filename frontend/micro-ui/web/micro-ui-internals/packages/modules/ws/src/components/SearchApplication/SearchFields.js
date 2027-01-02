import React from "react";
import { Controller, useWatch } from "react-hook-form";
import { TextInput, SubmitBar, DatePicker, SearchField, Dropdown, Loader, MobileNumber } from "@djb25/digit-ui-react-components";

const SearchFields = ({ register, control, reset, tenantId, t, businessService, hideSubmitButton = false }) => {
  const { isLoading: applicationTypesLoading, data: applicationTypes } = Digit.Hooks.ws.useWSMDMSWS.applicationTypes(Digit.ULBService.getStateId());
  const filterString = businessService === "WS" ? "WATER" : "SEWERAGE";
  const filteredApplicationTypes = applicationTypes?.filter((e) => e?.code?.includes(filterString));
  const applicationType = useWatch({ control, name: "applicationType" });
  let businessServices = [];
  let selectedService = "";
  businessServices = [
    "NewWS1",
    "NewSW1",
    "ModifyWSConnection",
    "ModifySWConnection",
    "DisconnectWSConnection",
    "DisconnectSWConnection",
    "WSReconnection",
    "SWReconnection",
  ];

  if (applicationType && applicationType?.code === "NEW_WATER_CONNECTION") selectedService = "NewWS1";
  else if (applicationType && applicationType?.code === "NEW_SEWERAGE_CONNECTION") selectedService = "NewSW1";
  else if (applicationType && applicationType?.code === "MODIFY_WATER_CONNECTION") selectedService = "ModifyWSConnection";
  else if (applicationType && applicationType?.code === "MODIFY_SEWERAGE_CONNECTION") selectedService = "ModifySWConnection";
  else if (applicationType && applicationType?.code === "DISCONNECT_WATER_CONNECTION") selectedService = "DisconnectWSConnection";
  else if (applicationType && applicationType?.code === "DISCONNECT_SEWERAGE_CONNECTION") selectedService = "DisconnectSWConnection";
  else if (applicationType && (applicationType?.code === "RECONNECT_WATER_CONNECTION" || applicationType?.code === "WATER_RECONNECTION"))
    selectedService = "WSReconnection";
  else if (applicationType && (applicationType?.code === "RECONNECT_SEWERAGE_CONNECTION" || applicationType?.code === "SEWERAGE_RECONNECTION"))
    selectedService = "SWReconnection";

  const { data: statusData, isLoading } = Digit.Hooks.useApplicationStatusGeneral({ businessServices, tenantId }, {});

  let applicationStatuses = [];

  statusData &&
    statusData?.otherRoleStates?.map((status) => {
      if (selectedService !== "") {
        status?.stateBusinessService === selectedService &&
          applicationStatuses.push({
            code: status?.applicationStatus,
            i18nKey: `WF_NEWWS1_${status?.applicationStatus}`,
          });
        return;
      }
      let found = applicationStatuses.length > 0 ? applicationStatuses?.some((el) => el?.code === status.applicationStatus) : false;
      if (!found) applicationStatuses.push({ code: status?.applicationStatus, i18nKey: `WF_NEWWS1_${status?.applicationStatus}` });
    });

  statusData &&
    statusData?.userRoleStates?.map((status) => {
      if (selectedService !== "") {
        status?.stateBusinessService === selectedService &&
          applicationStatuses.push({
            code: status?.applicationStatus,
            i18nKey: `WF_NEWWS1_${status?.applicationStatus}`,
          });
        return;
      }
      let found = applicationStatuses.length > 0 ? applicationStatuses?.some((el) => el?.code === status.applicationStatus) : false;
      if (!found) applicationStatuses.push({ code: status?.applicationStatus, i18nKey: `WF_NEWWS1_${status?.applicationStatus}` });
    });

  //Sorting the statuses alphabetically
  applicationStatuses?.sort((a, b) => (t(a.i18nKey) > t(b.i18nKey) ? 1 : t(b.i18nKey) > t(a.i18nKey) ? -1 : 0));
  const propsForMobileNumber = {
    maxlength: 10,
    pattern: "[6-9][0-9]{9}",
    title: t("ES_SEARCH_APPLICATION_MOBILE_INVALID"),
    componentInFront: "+91",
  };
  let validation = {};
  return (
    <React.Fragment>
      <SearchField>
        <label>{t("WS_ACK_COMMON_APP_NO_LABEL")}</label>
        <TextInput
          name="applicationNumber"
          {...Digit.Utils.formField(register, "applicationNumber")}
          {...(validation = {
            isRequired: false,
            pattern: "^[a-zA-Z0-9-_/]*$",
            type: "text",
            title: t("ERR_INVALID_APPLICATION_NO"),
          })}
        />
      </SearchField>
      <SearchField>
        <label>{t("WS_MYCONNECTIONS_CONSUMER_NO")}</label>
        <TextInput
          name="connectionNumber"
          {...Digit.Utils.formField(register, "connectionNumber")}
          {...(validation = {
            isRequired: false,
            pattern: "^[a-zA-Z0-9/-]*$",
            type: "text",
            title: t("ERR_INVALID_CONSUMER_NO"),
          })}
        />
      </SearchField>
      <SearchField>
        <label>{t("CONSUMER_MOBILE_NUMBER")}</label>
        <MobileNumber name="mobileNumber" type="number" {...Digit.Utils.formField(register, "mobileNumber")} {...propsForMobileNumber} />
      </SearchField>
      {applicationTypesLoading ? (
        <Loader />
      ) : (
        <SearchField>
          <label>{t("WS_APPLICATION_TYPE_LABEL")}</label>
          <Controller
            control={control}
            name="applicationType"
            render={({ field: props }) => (
              <Dropdown
                selected={props.value}
                select={props.onChange}
                onBlur={props.onBlur}
                option={filteredApplicationTypes}
                optionKey="i18nKey"
                t={t}
              />
            )}
          />
        </SearchField>
      )}
      {isLoading ? (
        <Loader />
      ) : (
        <SearchField>
          <label>{t("WS_COMMON_TABLE_COL_APPLICATION_STATUS_LABEL")}</label>
          <Controller
            control={control}
            name="applicationStatus"
            render={({ field: props }) => (
              <Dropdown selected={props.value} select={props.onChange} onBlur={props.onBlur} option={applicationStatuses} optionKey="i18nKey" t={t} />
            )}
          />
        </SearchField>
      )}
      <SearchField>
        <label>{t("WS_COMMON_FROM_DATE_LABEL")}</label>
        <Controller render={({ field: props }) => <DatePicker date={props.value} onChange={props.onChange} />} name="fromDate" control={control} />
      </SearchField>
      <SearchField>
        <label>{t("WS_COMMON_TO_DATE_LABEL")}</label>
        <Controller render={({ field: props }) => <DatePicker date={props.value} onChange={props.onChange} />} name="toDate" control={control} />
      </SearchField>
      {!hideSubmitButton && (
        <SearchField className="submit">
          <SubmitBar label={t("ES_COMMON_SEARCH")} submit />
          <p
            onClick={() => {
              reset({
                applicationType: "",
                fromDate: "",
                toDate: "",
                connectionNumber: "",
                applicationStatus: "",
                applicationNumber: "",
                tradeName: "",
                offset: 0,
                limit: 10,
                sortBy: "commencementDate",
                sortOrder: "DESC",
              });
            }}
          >
            {t(`CS_COMMON_CLEAR_SEARCH`)}
          </p>
        </SearchField>
      )}
    </React.Fragment>
  );
};
export default SearchFields;
