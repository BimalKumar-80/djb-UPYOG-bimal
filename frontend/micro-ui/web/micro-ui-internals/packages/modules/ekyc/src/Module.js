import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMatch, Navigate, useLocation } from "react-router-dom";
import {
  CitizenHomeCard,
  DocumentIcon,
  Loader,
  ViewReportIcon,
  InboxIcon,
  PersonIcon,
  CollectionIcon,
  VendorManagementIcon,
} from "@djb25/digit-ui-react-components";
import EKYCCard from "./components/EKYCCard";
import Inbox from "./components/Dashboard";
import EmployeeApp from "./pages/employee";
import CitizenApp from "./pages/citizen";
import { EKYC_PERMISSIONS } from "./config/accessControl";
import { getUserRoles, hasPermission } from "./utils/accessControl";

export const EkycModule = ({ stateCode, userType, tenants }) => {
  const match = useMatch(`/digit-ui/${userType}/ekyc/*`);
  const path = match?.pathnameBase || `/digit-ui/${userType}/ekyc`;
  const moduleCode = "EKYC";
  const language = Digit.StoreData.getCurrentLanguage();
  const { isLoading } = Digit.Services.useStore({ stateCode, moduleCode, language });

  Digit.SessionStorage.set("EKYC_TENANTS", tenants);

  useEffect(() => {
    let isMounted = true;

    const loadLocale = async () => {
      try {
        await Digit.LocalizationService.getLocale({
          modules: [`rainmaker-${Digit.ULBService.getCurrentTenantId()}`],
          locale: Digit.StoreData.getCurrentLanguage(),
          tenantId: Digit.ULBService.getCurrentTenantId(),
        });
      } catch (error) {
        if (isMounted) {
          console.error("Failed to load eKYC localization:", error);
        }
      }
    };

    loadLocale();

    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return <Loader type="page" />;
  }

  if (userType === "employee") {
    return <EmployeeApp path={path} userType={userType} tenants={tenants} />;
  } else return <CitizenApp />;
};

export const EkycLinks = ({ matchPath, userType }) => {
  const { t } = useTranslation();
  const location = useLocation();

  const links = [];

  const user = Digit.SessionStorage.get("User");
  const isAuthenticated = !!window.keycloak?.authenticated || !!user?.access_token;
  if (!isAuthenticated) {
    return (
      <Navigate
        to={{
          pathname: "/digit-ui/user/login",
          state: { from: location.pathname + location.search },
        }}
      />
    );
  }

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

  return <CitizenHomeCard header={t("EKYC_MODULE_NAME")} links={links} Icon={() => <DocumentIcon className="fill-path-primary-main" />} />;
};

const componentsToRegister = {
  EKYCModule: EkycModule,
  EKYCCard,
  EKYCInbox: Inbox,
  EkycLinks,
};

export const initEkycComponents = () => {
  Object.entries(componentsToRegister).forEach(([key, value]) => {
    Digit.ComponentRegistryService.setComponent(key, value);
  });
};

export default EkycModule;
