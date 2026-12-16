import { EmployeeModuleCard, WSICon } from "@djb25/digit-ui-react-components";
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { checkForEmployee } from "../utils";

const WSCard = () => {
  if (!Digit.Utils.wsAccess()) {
    return null;
  }
  const { t } = useTranslation();
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const [totalCount, setTotalCount] = useState(0);
  sessionStorage.removeItem("Digit.PT_CREATE_EMP_WS_NEW_FORM");
  sessionStorage.removeItem("IsDetailsExists");
  sessionStorage.removeItem("Digit.WS_DISCONNECTION");

  const filterFormDefaultValues = {
    businessService: ["NewWS1", "ModifyWSConnection", "DisconnectWSConnection", "mutationWSConnection", "WSReconnection"],
    moduleName: "ws-services",
    locality: [],
    applicationStatus: [],
    applicationType: [],
  };

  const tableOrderFormDefaultValues = {
    sortBy: "auditDetails.lastModifiedTime",
    // limit: 10,
    // offset: 0,
    sortOrder: "DESC",
  };

  const searchFormDefaultValues = {};

  const formInitValue = {
    filterForm: filterFormDefaultValues,
    searchForm: searchFormDefaultValues,
    tableForm: tableOrderFormDefaultValues,
  };

  const { isLoading: isWSInboxLoading, data: wsData } = Digit.Hooks.ws.useInbox({
    tenantId,
    filters: { ...formInitValue },
  });

  useEffect(() => {
    if (!isWSInboxLoading) {
      const waterCount = wsData?.totalCount ? wsData?.totalCount : 0;
      setTotalCount(waterCount);
    }
  }, [wsData]);

  let links = [
    // {
    //   label: t("WS_APPLY_NEW_CONNECTION_HOME_CARD_LABEL"),
    //   link: `/digit-ui/employee/ws/create-application`,
    //   roles: ["WS_CEMP", "SW_CEMP"],
    // },
    // {
    //   label: t("WS_APPLY_NEW_CONNECTION_HOME_CARD_LABEL"),
    //   link: `/digit-ui/employee/ws/info`,
    //   roles: ["WS_CEMP", "SW_CEMP"],
    // },
  ];

  links = links.filter((link) => (link.roles ? checkForEmployee(link.roles) : true));

  const propsForModuleCard = {
    Icon: <WSICon />,
    moduleName: t("ACTION_TEST_WATER"),
    kpis: [
      {
        count: isWSInboxLoading ? "-" : totalCount,
        label: t("TOTAL_WS"),
        link: `/digit-ui/employee/ws/water/inbox`,
      },
      {
        count: isWSInboxLoading ? "-" : wsData?.slaCount,
        label: t("TOTAL_NEARING_SLA"),
        link: `/digit-ui/employee/ws/water/inbox`,
      },
    ],
    links: [
      {
        count: isWSInboxLoading ? "-" : wsData?.totalCount,
        label: t("WATER_INBOX"),
        link: `/digit-ui/employee/ws/water/inbox`,
        roles: ["WS_CEMP", "WS_ZRO", "EE"],
      },
      {
        label: t("WS_BILL_AMENDMENT_INBOX"),
        link: `/digit-ui/employee/ws/water/bill-amendment/inbox`,
        roles: ["WS_CEMP", "WS_ZRO", "EE"],
      },
      {
        label: t("WS_BILL_AMENDMENT_APPLICATION_SEARCH"),
        link: `/digit-ui/employee/ws/water/bill-amendment/search-application`,
        roles: ["WS_CEMP", "WS_ZRO", "EE"],
      },
      // {
      //   count: isWSInboxLoading ? "-" : wsData?.totalCount,
      //   label: t("SEWERAGE_INBOX"),
      //   link: `/digit-ui/employee/ws/sewerage/inbox`,
      //   roles: ["SW_CEMP", "SW_APPROVER", "SW_FIELD_INSPECTOR", "SW_DOC_VERIFIER", "SW_CLERK"],
      // },
      ...links,
      {
        label: t("WS_WATER_CONNECTION_SEARCH_LABEL"),
        link: `/digit-ui/employee/ws/water/search-connection`,
        roles: ["WS_CEMP", "WS_ZRO", "EE"],
      },
      {
        label: t("WS_WATER_APPLICATION_SEARCH"),
        link: `/digit-ui/employee/ws/water/search-application`,
        roles: ["WS_CEMP", "WS_ZRO", "EE"],
      },
      {
        label: t("WS_CALCULATION"),
        link: `/digit-ui/employee/ws/water/calculation`,
        roles: ["WS_CEMP", "WS_ZRO"],
      },
      {
        label: t("WS_ADD_METER_READING_DETAILS"),
        link: `/digit-ui/employee/ws/add-meter-reading-details`,
        roles: ["WS_CEMP", "WS_ZRO"],
      },
      {
        label: t("WS_APPLY_MUTATION"),
        link: `/digit-ui/employee/ws/mutation-application`,
        roles: [
          // "WS_CEMP",
          // "WS_APPROVER",
          // "WS_FIELD_INSPECTOR",
          // "WS_DOC_VERIFIER",
          // "WS_CLERK",
          // "SW_CEMP",
          // "SW_APPROVER",
          // "SW_FIELD_INSPECTOR",
          // "SW_DOC_VERIFIER",
          // "SW_CLERK",
        ],
      },
      {
        label: t("WS_FIELD_INSPECTION"),
        link: `/digit-ui/employee/ws/field-inspection`,
        roles: ["WS_CEMP", "WS_FIELD_INSPECTOR", "WS_APPROVER", "WS_ZRO", "EE", "WS_CLERK", "SW_FIELD_INSPECTOR"],
      },
      {
        label: t("WS_ZRO_VERIFICATION"),
        link: `/digit-ui/employee/ws/zro-application`,
        roles: ["WS_CEMP", "WS_ZRO"],
      },
      {
        label: t("WS_MUTATION_POST_VERIFICATION", "Mutation Post Verification"),
        link: `/digit-ui/employee/ws/mutation-post-verification`,
      },
      {
        label: t("WS_DISCONNECTION"),
        link: `/digit-ui/employee/ws/new-disconnection`,
        roles: [
          // "WS_CEMP",
          // "WS_APPROVER",
          // "WS_FIELD_INSPECTOR",
          // "WS_DOC_VERIFIER",
          // "WS_CLERK",
          // "SW_CEMP",
          // "SW_APPROVER",
          // "SW_FIELD_INSPECTOR",
          // "SW_DOC_VERIFIER",
          // "SW_CLERK",
        ],
      },
      // {
      //   label: t("WS_RECONNECTION"),
      //   link: `/digit-ui/employee/ws/new-restoration`,
      //   roles: [
      //     // "WS_CEMP",
      //     // "WS_APPROVER",
      //     // "WS_FIELD_INSPECTOR",
      //     // "WS_DOC_VERIFIER",
      //     // "WS_CLERK",
      //     // "SW_CEMP",
      //     // "SW_APPROVER",
      //     // "SW_FIELD_INSPECTOR",
      //     // "SW_DOC_VERIFIER",
      //     // "SW_CLERK",
      //   ],
      // },
    ].filter((link) => (link.roles ? checkForEmployee(link.roles) : true)),
  };
  return <EmployeeModuleCard {...propsForModuleCard} />;
};

export default WSCard;
