import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMatch, Navigate, useLocation } from "react-router-dom";
import { CitizenHomeCard, DocumentIcon, Loader } from "@djb25/digit-ui-react-components";
import EKYCCard from "./components/EKYCCard";
import Inbox from "./components/Dashboard";
import EmployeeApp from "./pages/employee";
import CitizenApp from "./pages/citizen";
import { getCitizenLinks } from "./config/citizenLinks";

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

  const links = getCitizenLinks(t);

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
