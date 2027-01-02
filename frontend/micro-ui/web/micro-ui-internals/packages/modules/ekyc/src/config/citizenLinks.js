import React from "react";
import { CollectionIcon, DocumentIcon, InboxIcon, PersonIcon, VendorManagementIcon, ViewReportIcon } from "@djb25/digit-ui-react-components";
import { EKYC_PERMISSIONS } from "./accessControl";
import { getUserRoles, hasPermission } from "../utils/accessControl";

/* What the signed-in person can do in eKYC, by role: the cards of the service page and the tabs above its pages */
export const getCitizenLinks = (t) => {
  const links = [];
  const addLink = (permission, link) => {
    if (hasPermission(permission)) {
      links.push(link);
    }
  };

  // Surveyor only
  addLink(EKYC_PERMISSIONS.SURVEYOR_DASHBOARD_VIEW, {
    link: "/digit-ui/citizen/ekyc/surveyor-dashboard",
    i18nKey: t("SURVEYOR_DASHBOARD", "Surveyor Dashboard"),
    description: t("EKYC_HOME_SURVEYOR_DASHBOARD_DESC", "See the eKYC work given to you"),
    Icon: <ViewReportIcon />,
  });

  // Supervisor and Vendor
  addLink(EKYC_PERMISSIONS.INBOX_VIEW, {
    link: "/digit-ui/citizen/ekyc/inbox",
    innerPaths: ["/digit-ui/citizen/ekyc/review"],
    i18nKey: t("EKYC_INBOX", "eKYC Inbox"),
    description: t("EKYC_HOME_INBOX_DESC", "Check and act on eKYC applications"),
    Icon: <InboxIcon />,
  });

  // Supervisor only
  addLink(EKYC_PERMISSIONS.SUPERVISOR_DASHBOARD_VIEW, {
    link: "/digit-ui/citizen/ekyc/supervisor-dashboard",
    i18nKey: t("EKYC_SUPERVISOR_DASHBOARD", "eKYC Supervisor Dashboard"),
    description: t("EKYC_HOME_SUPERVISOR_DASHBOARD_DESC", "See the progress of your surveyors"),
    Icon: <ViewReportIcon />,
  });

  addLink(EKYC_PERMISSIONS.ASSIGN_SURVEYOR, {
    link: "/digit-ui/citizen/ekyc/assign",
    i18nKey: t("EKYC_ASSIGN", "eKYC Assign"),
    description: t("EKYC_HOME_ASSIGN_DESC", "Give eKYC work to surveyors"),
    Icon: <PersonIcon />,
  });

  // Vendor only
  addLink(EKYC_PERMISSIONS.VENDOR_DASHBOARD_VIEW, {
    link: "/digit-ui/citizen/ekyc/vendor-dashboard",
    i18nKey: t("EKYC_VENDOR_DASHBOARD", "Vendor Dashboard"),
    description: t("EKYC_HOME_VENDOR_DASHBOARD_DESC", "See the progress of your team"),
    Icon: <ViewReportIcon />,
  });
  addLink(EKYC_PERMISSIONS.VENDOR_DASHBOARD_VIEW, {
    link: "/digit-ui/citizen/ekyc/data-report",
    i18nKey: t("EKYC_DATA_REPORT", "Data Report"),
    description: t("EKYC_HOME_DATA_REPORT_DESC", "See the eKYC data"),
    Icon: <CollectionIcon />,
  });

  // Supervisor and Vendor
  addLink(EKYC_PERMISSIONS.VENDOR_MANAGEMENT_VIEW, {
    link: "/digit-ui/citizen/vendor/search-vendor",
    i18nKey: t("TITLE_VENDOR_MANAGEMENT", "Vendor Management"),
    description: t("EKYC_HOME_VENDOR_MANAGEMENT_DESC", "Search and manage vendors"),
    Icon: <VendorManagementIcon />,
  });

  // Citizen only
  if (getUserRoles().length === 1 && getUserRoles().includes("CITIZEN")) {
    links.push({
      link: "/digit-ui/citizen/ekyc/status",
      i18nKey: t("EKYC_EKYC_STATUS", "eKYC Status"),
      description: t("EKYC_HOME_STATUS_DESC", "See how far your eKYC has reached"),
      Icon: <DocumentIcon />,
    });
  }

  return links;
};
