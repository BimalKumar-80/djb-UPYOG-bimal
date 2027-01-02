import React from "react";
import { SearchIconSvg } from "@djb25/digit-ui-react-components";

/* What a citizen can do in Bill Genie: the cards of the service page and the tabs above its pages.
   innerPaths are the other pages that belong to the same feature */
export const getCitizenLinks = (t, matchPath) => [
  {
    link: `${matchPath}/billSearch`,
    i18nKey: t("ABG_SEARCH_BILL_COMMON_HEADER"),
    description: t("BILLS_HOME_SEARCH_DESC", "Find a bill and pay it"),
    Icon: <SearchIconSvg />,
  },
];
