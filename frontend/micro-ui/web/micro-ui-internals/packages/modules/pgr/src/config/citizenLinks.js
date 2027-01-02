import React from "react";
import { ComplaintIcon, DocumentIcon } from "@djb25/digit-ui-react-components";
import { LOCALE } from "../constants/Localization";

/* What a citizen can do in Complaints: the cards of the service page and the tabs above its pages.
   innerPaths are the other pages that belong to the same feature */
export const getCitizenLinks = (t, matchPath) => [
  {
    link: `${matchPath}/create-complaint/complaint-type`,
    innerPaths: [`${matchPath}/create-complaint`],
    i18nKey: t("CS_COMMON_FILE_A_COMPLAINT"),
    description: t("PGR_HOME_FILE_COMPLAINT_DESC", "Report a problem with a DJB service"),
    Icon: <ComplaintIcon />,
  },
  {
    link: `${matchPath}/complaints`,
    innerPaths: [`${matchPath}/reopen`, `${matchPath}/rate`],
    i18nKey: t(LOCALE.MY_COMPLAINTS),
    description: t("PGR_HOME_MY_COMPLAINTS_DESC", "Track the complaints you made"),
    Icon: <DocumentIcon />,
  },
];

/* Steps of an application that is being filled in. Leaving them loses what was typed, so the tabs are not offered there */
const FORM_STEPS = /\/(create-complaint\/(?!complaint-type$)[^/]+|reopen|rate|response)(\/|$)/;

export const isFormStep = (pathname) => FORM_STEPS.test(pathname);
