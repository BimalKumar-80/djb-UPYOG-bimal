import React from "react";
import { DocumentIcon, InboxIcon, SearchIconSvg, TankerIcon, VendorManagementIcon } from "@djb25/digit-ui-react-components";

/* What a citizen can do in Water Tanker and Mobile Toilet: the cards of the service page and the tabs above its pages.
   innerPaths are the other pages that belong to the same feature */
const getVendorLinks = (t, path) => [
  {
    link: `${path}/inbox`,
    i18nKey: t("ES_COMMON_INBOX"),
    description: t("WT_HOME_INBOX_DESC", "Check and act on requests"),
    Icon: <InboxIcon />,
  },
  {
    link: `${path}/my-bookings`,
    i18nKey: t("ES_COMMON_APPLICATION_SEARCH"),
    description: t("WT_HOME_SEARCH_DESC", "Find a booking"),
    Icon: <SearchIconSvg />,
  },
  {
    link: "/digit-ui/citizen/vendor/search-vendor",
    i18nKey: t("SEARCH_VENDOR", "Vendor Service Search"),
    description: t("VENDOR_HOME_SEARCH_DESC", "Search and manage vendors"),
    Icon: <VendorManagementIcon />,
  },
];

export const getCitizenLinks = (t, matchPath, pathname) => {
  const isMobileToilet = pathname.startsWith(`${matchPath}/mt`);
  const isVendor = Digit.UserService.hasAccess([isMobileToilet ? "MT_VENDOR" : "WT_VENDOR"]);

  return [
    {
      link: `${matchPath}/request-service`,
      i18nKey: t("WT_REQUEST_TANKER"),
      description: t("WT_HOME_REQUEST_DESC", "Book a water tanker for your address"),
      Icon: <TankerIcon />,
    },
    {
      link: `${matchPath}/status`,
      innerPaths: [`${matchPath}/booking`],
      i18nKey: t("WT_VIEW_APPLICATIONS"),
      description: t("WT_HOME_STATUS_DESC", "Track the requests you made"),
      Icon: <DocumentIcon />,
    },
    ...(isVendor ? getVendorLinks(t, isMobileToilet ? `${matchPath}/mt` : matchPath) : []),
  ];
};

/* Steps of an application that is being filled in. Leaving them loses what was typed, so the tabs are not offered there */
const FORM_STEPS = /\/request-service\/(?!(service-type|info)$)[^/]+(\/|$)/;

export const isFormStep = (pathname) => FORM_STEPS.test(pathname);
