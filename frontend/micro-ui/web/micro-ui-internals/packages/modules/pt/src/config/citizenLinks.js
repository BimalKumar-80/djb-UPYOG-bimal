import React from "react";
import { BillsIcon, DocumentIcon, EditIcon, HelpIcon, InfoIcon, PTIcon, PropertyHouse, RupeeSymbol, SearchIconSvg } from "@djb25/digit-ui-react-components";

/* What a citizen can do in Property: the cards of the service page and the tabs above its pages.
   innerPaths are the other pages that belong to the same feature */
export const getCitizenLinks = (t, matchPath) => [
  {
    link: `${matchPath}/property/citizen-search`,
    innerPaths: [`${matchPath}/property/search-results`, `${matchPath}/property/search`],
    i18nKey: t("PT_SEARCH_AND_PAY"),
    description: t("PT_HOME_SEARCH_DESC", "Find your property and pay its tax"),
    Icon: <SearchIconSvg />,
  },
  {
    link: `/digit-ui/citizen/payment/my-bills/PT`,
    i18nKey: t("PT_HOME_MY_BILLS", "My Bills"),
    description: t("PT_HOME_MY_BILLS_DESC", "See and pay your property tax bills"),
    Icon: <BillsIcon />,
  },
  {
    link: `${matchPath}/property/my-payments`,
    innerPaths: [`${matchPath}/payment-details`, `${matchPath}/assessment-details`],
    i18nKey: t("PT_MY_PAYMENTS_HEADER"),
    description: t("PT_HOME_MY_PAYMENTS_DESC", "See your payments and receipts"),
    Icon: <RupeeSymbol />,
  },
  {
    link: `${matchPath}/property/new-application`,
    i18nKey: t("PT_CREATE_PROPERTY"),
    description: t("PT_HOME_NEW_PROPERTY_DESC", "Register a new property"),
    Icon: <PropertyHouse />,
  },
  {
    link: `${matchPath}/property/my-properties`,
    innerPaths: [`${matchPath}/property/properties`, `${matchPath}/property/owner-history`],
    i18nKey: t("PT_MY_PROPERTY"),
    description: t("PT_HOME_MY_PROPERTIES_DESC", "See your properties and their details"),
    Icon: <PTIcon />,
  },
  {
    link: `${matchPath}/property/my-applications`,
    innerPaths: [`${matchPath}/property/application`],
    i18nKey: t("CS_HOME_MY_APPLICATIONS"),
    description: t("PT_HOME_MY_APPLICATIONS_DESC", "Track the applications you made"),
    Icon: <DocumentIcon />,
  },
  {
    link: `${matchPath}/property/property-mutation`,
    i18nKey: t("PT_PROPERTY_MUTATION"),
    description: t("PT_HOME_MUTATION_DESC", "Change the owner of a property"),
    Icon: <EditIcon />,
  },
  {
    link: `${matchPath}-how-it-works`,
    i18nKey: t("PT_HOW_IT_WORKS"),
    description: t("PT_HOME_HOW_IT_WORKS_DESC", "Learn the steps, one by one"),
    Icon: <InfoIcon />,
  },
  {
    link: `${matchPath}-faq`,
    i18nKey: t("PT_FAQ_S"),
    description: t("PT_HOME_FAQ_DESC", "Answers to common questions"),
    Icon: <HelpIcon />,
  },
];

/* Steps of an application that is being filled in. Leaving them loses what was typed, so the tabs are not offered there */
const FORM_STEPS = /\/property\/(new-application\/(?!info$)[^/]+|edit-application|property-mutation\/(?!search-property$)[^/]+|transfer-ownership)(\/|$)/;

export const isFormStep = (pathname) => FORM_STEPS.test(pathname);
