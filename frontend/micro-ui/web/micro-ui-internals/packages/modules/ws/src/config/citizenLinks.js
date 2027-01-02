import React from "react";
import { BillsIcon, RupeeSymbol, DropIcon, DocumentIcon, PropertyHouse, EditIcon, Close } from "@djb25/digit-ui-react-components";

/* What a citizen can do in Water and Sewerage: the cards of ws-home and the tabs above the pages.
   innerPaths are the other pages that belong to the same feature */
export const getCitizenLinks = (t, matchPath) => [
  {
    link: `${matchPath}/my-bills`,
    i18nKey: t("ACTION_TEST_WNS_MY_BILLS"),
    description: t("WS_HOME_MY_BILLS_DESC", "See and pay your water bills"),
    Icon: <BillsIcon />,
  },
  {
    link: `${matchPath}/my-payments`,
    i18nKey: t("ACTION_TEST_MY_PAYMENTS"),
    description: t("WS_HOME_MY_PAYMENTS_DESC", "See your payments and receipts"),
    Icon: <RupeeSymbol />,
  },
  {
    link: `${matchPath}/info`,
    innerPaths: [`${matchPath}/create-application`],
    i18nKey: t("ACTION_TEST_APPLY_NEW_CONNECTION"),
    description: t("WS_HOME_INFO_DESC", "Apply for water or sewer service"),
    Icon: <DropIcon />,
  },
  // {
  //   link: `${matchPath}/search`,
  //   i18nKey: t("ACTION_TEXT_WS_SEARCH_AND_PAY"),
  // },
  {
    link: `${matchPath}/my-applications`,
    innerPaths: [`${matchPath}/connection/application`, `${matchPath}/connection/additional`],
    i18nKey: t("ACTION_TEXT_WS_MY_APPLICATION"),
    description: t("WS_HOME_MY_APPLICATIONS_DESC", "Track the applications you made"),
    Icon: <DocumentIcon />,
  },
  {
    link: `${matchPath}/my-connections`,
    innerPaths: [`${matchPath}/connection/details`, `${matchPath}/consumption/details`],
    i18nKey: t("ACTION_TEXT_WS_MY_CONNECTION"),
    description: t("WS_HOME_MY_CONNECTIONS_DESC", "See your connections and their details"),
    Icon: <PropertyHouse />,
  },
  {
    link: `${matchPath}/mutation-application`,
    i18nKey: t("WS_APPLY_MUTATION"),
    description: t("WS_HOME_MUTATION_APPLICATION_DESC", "Change the name on a connection"),
    Icon: <EditIcon />,
  },
  {
    link: `${matchPath}/disconnect-application`,
    innerPaths: [`${matchPath}/disconnect-acknowledge`],
    i18nKey: t("WS_DISCONNECTION", "Apply for Disconnection"),
    description: t("WS_HOME_DISCONNECT_APPLICATION_DESC", "Close a connection you no longer need"),
    Icon: <Close />,
  },
  // {
  //   link: `${matchPath}/restore-application/k-number`,
  //   i18nKey: t("WS_RECONNECTION") || "Apply Reconnection",
  // },
  // {
  //   link: `${matchPath}/bill-amendment`,
  //   i18nKey: t("WS_APPLY_BILL_AMENDMENT") || "Apply for Bill Amendment",
  // },
];

/* Steps of an application that is being filled in. Leaving them loses what was typed, so the tabs are not offered there */
const FORM_STEPS = [
  /\/(old-application|edit-application|modify-connection|resubmit-disconnect-application|execute-disconnection)(\/|$)/,
  /\/mutation-application\/(existing-connection|consumer-details|document|preview|verification)(\/|$)/,
  /\/disconnect-application\/(consumer-details|application-form|check)(\/|$)/,
];

export const isFormStep = (pathname) => FORM_STEPS.some((step) => step.test(pathname));
