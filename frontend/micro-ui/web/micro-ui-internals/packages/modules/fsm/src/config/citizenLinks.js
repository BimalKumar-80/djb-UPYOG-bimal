import React from "react";
import { DocumentIcon, SepticTankIcon, VendorManagementIcon } from "@djb25/digit-ui-react-components";

/* What a citizen can do in Faecal Sludge Management: the cards of the service page and the tabs above its pages.
   innerPaths are the other pages that belong to the same feature */
export const getCitizenLinks = (t, matchPath) => [
  {
    link: `${matchPath}/new-application`,
    i18nKey: t("CS_HOME_APPLY_FOR_DESLUDGING"),
    description: t("FSM_HOME_NEW_APPLICATION_DESC", "Ask for a septic tank or pit to be emptied"),
    Icon: <SepticTankIcon />,
  },
  {
    link: `${matchPath}/my-applications`,
    innerPaths: [`${matchPath}/application-details`, `${matchPath}/rate`, `${matchPath}/rate-view`],
    i18nKey: t("CS_HOME_MY_APPLICATIONS"),
    description: t("FSM_HOME_MY_APPLICATIONS_DESC", "Track the requests you made"),
    Icon: <DocumentIcon />,
  },
  Digit.UserService.hasAccess("FSM_DSO")
    ? {
        link: "/digit-ui/citizen/fsm/dso-dashboard",
        innerPaths: ["inbox", "search", "registry", "dso-application-details"].map((page) => `/digit-ui/citizen/fsm/${page}`),
        i18nKey: t("CS_LINK_DSO_DASHBOARD"),
        description: t("FSM_HOME_DSO_DASHBOARD_DESC", "See the work given to you"),
        Icon: <VendorManagementIcon />,
      }
    : {
        link: "/digit-ui/user/login",
        state: { role: "FSM_DSO", from: "/digit-ui/citizen/fsm/dso-dashboard" },
        i18nKey: t("CS_LINK_LOGIN_DSO"),
        description: t("FSM_HOME_DSO_LOGIN_DESC", "For desludging service operators"),
        Icon: <VendorManagementIcon />,
      },
];

/* Steps of an application that is being filled in. Leaving them loses what was typed, so the tabs are not offered there */
const FORM_STEPS = /\/(new-application\/(?!select-trip-number$)[^/]+|response|registry\/(new|modify)-[^/]+)(\/|$)/;

export const isFormStep = (pathname) => FORM_STEPS.test(pathname);
