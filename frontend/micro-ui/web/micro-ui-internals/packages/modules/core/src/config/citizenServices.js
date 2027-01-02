import React from "react";
import {
  CollectionIcon,
  ComplaintIcon,
  DocumentIcon,
  DropIcon,
  PTIcon,
  SepticTankIcon,
  TankerIcon,
  VendorManagementIcon,
} from "@djb25/digit-ui-react-components";

const firstTranslated = (t, keys, fallback) => {
  const key = keys.find((item) => t(item) !== item);
  return key ? t(key) : fallback;
};

/* Services offered to a citizen: used by the home page cards and by the side menu */
export const getCitizenServices = (t) => [
  {
    name: t("WT_MODULE_NAME"),
    description: t("CS_HOME_WT_DESC", "Request a water tanker"),
    Icon: <TankerIcon />,
    link: "/digit-ui/citizen/wt-home",
  },
  {
    name: t("EKYC_MODULE_NAME"),
    description: t("CS_HOME_EKYC_DESC", "Verify your identity and connection details"),
    Icon: <DocumentIcon className="fill-path-primary-main" />,
    link: "/digit-ui/citizen/ekyc",
    isRoleCard: true,
  },
  {
    name: t("ACTION_TEST_WATER_AND_SEWERAGE"),
    description: t("CS_HOME_WS_DESC", "Apply for a new water connection"),
    Icon: <DropIcon className="fill-path-primary-main" />,
    link: "/digit-ui/citizen/ws-home",
  },
  {
    name: firstTranslated(t, ["CS_HOME_FSM_SERVICES", "ES_TITLE_FAECAL_SLUDGE_MGMT"], t("CS_HOME_FSM_SERVICES_DEFAULT", "Septic Tank Cleaning (FSM)")),
    description: firstTranslated(t, ["CS_HOME_FSM_DESC"], t("CS_HOME_FSM_DESC", "Request septic tank cleaning")),
    Icon: <SepticTankIcon className="fill-path-primary-main" />,
    link: "/digit-ui/citizen/fsm-home",
  },
  ...(Digit.UserService.hasAccess(["WT_VENDOR", "EKYC_VENDOR", "EKYC_SUPERVISOR"])
    ? [
        {
          name: t("ACTION_VENDOR_MANAGEMENT"),
          description: t("CS_HOME_VENDOR_DESC", "Manage vendor services"),
          Icon: <VendorManagementIcon className="fill-path-primary-main" />,
          link: "/digit-ui/citizen/vendor",
          isRoleCard: true,
        },
      ]
    : []),
  {
    name: t("ACTION_TEST_COMMON_PROPERTY_TAX"),
    description: t("CS_HOME_COMMONPT_DESC", "Search and pay property tax"),
    Icon: <PTIcon className="fill-path-primary-main" />,
    link: "/digit-ui/citizen/commonpt-home",
  },
  {
    name: t("ACTION_TEST_BILLGENIE"),
    description: t("CS_HOME_BILLS_DESC", "Search and pay your bills"),
    Icon: <CollectionIcon className="fill-path-primary-main" />,
    link: "/digit-ui/citizen/bills-home",
  },
];

/* The complaint card takes its name and address from the home page settings in MDMS */
export const getComplaintService = (t, uiHomePage) => {
  const complaint = uiHomePage?.citizenServicesCard?.props?.[0];
  return {
    name: t(complaint?.label),
    description: t("CS_HOME_PGR_DESC", "File and track your grievances and complaints"),
    Icon: <ComplaintIcon className="fill-path-primary-main" width="40" height="40" />,
    link: complaint?.navigationUrl,
  };
};
