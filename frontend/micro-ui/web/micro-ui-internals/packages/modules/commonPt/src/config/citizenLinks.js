import React from "react";
import { PropertyHouse, SearchIconSvg } from "@djb25/digit-ui-react-components";

/* What a citizen can do in Common Property: the cards of the service page and the tabs above its pages.
   innerPaths are the other pages that belong to the same feature */
export const getCitizenLinks = (t, matchPath) => [
  {
    link: `${matchPath}/property/citizen-search`,
    innerPaths: [`${matchPath}/search`, `${matchPath}/property/search-results`, `${matchPath}/property/citizen-otp`, `${matchPath}/property/link-success`, `${matchPath}/view-property`],
    i18nKey: t("PT_SEARCH_AND_PAY"),
    description: t("CPT_HOME_SEARCH_DESC", "Find your property and pay its bill"),
    Icon: <SearchIconSvg />,
  },
  {
    link: `${matchPath}/property/new-application`,
    i18nKey: t("PT_CREATE_PROPERTY"),
    description: t("CPT_HOME_NEW_PROPERTY_DESC", "Register a new property"),
    Icon: <PropertyHouse />,
  },
];

/* Steps of an application that is being filled in. Leaving them loses what was typed, so the tabs are not offered there */
const FORM_STEPS = /\/(property\/new-application\/(?!info$)[^/]+|edit-property)(\/|$)/;

export const isFormStep = (pathname) => FORM_STEPS.test(pathname);
