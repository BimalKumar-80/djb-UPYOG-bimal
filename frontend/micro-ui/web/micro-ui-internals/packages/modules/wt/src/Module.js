import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";

import {
  CitizenHomeCard,
  PTIcon,
  ApplicantDetails,
  AddressDetails,
  Loader,
} from "@djb25/digit-ui-react-components";

import {
  ReportSearchApplication,
  EnhancedReport,
} from "@djb25/digit-ui-module-reports";

// Citizen pages
import WTCreate from "./pages/citizen/Create";
import CitizenApp from "./pages/citizen";
import { WTMyApplications } from "./pages/citizen/MyApplications";
import WTApplicationDetails from "./pages/citizen/WTApplicationDetails";
import MTApplicationDetails from "./pages/citizen/MTApplicationDetails";
import TPApplicationDetails from "./pages/citizen/TPApplicationDetails";

// Employee pages
import EmployeeApp from "./pages/employee";
import ApplicationDetails from "./pages/employee/ApplicationDetails";
import Inbox from "./pages/employee/Inbox";
import FixedPointScheduleManagement from "./pages/employee/FixedPointScheduleManagement";

// Create and request components
import InfoPage from "./pageComponents/InfoPage";
import RequestDetails from "./pageComponents/RequestDetails";
import ServiceTypes from "./pageComponents/ServiceTypes";
import ToiletRequestDetails from "./pageComponents/ToiletRequestDetails";
import TreePruningRequestDetails from "./pageComponents/TreePruningRequestDetails";

import WTCheckPage from "./pages/citizen/Create/CheckPage";
import WTAcknowledgement from "./pages/citizen/Create/WTAcknowledgement";
import MTAcknowledgement from "./pages/citizen/Create/MTAcknowledgement";
import TPAcknowledgement from "./pages/citizen/Create/TPAcknowledgement";

// Workflow components
import WFApplicationTimeline from "./pageComponents/WFApplicationTimeline";
import WFCaption from "./pageComponents/WFCaption";

// Cards and other components
import WTCard from "./components/WTCard";
import MTCard from "./components/MTCard";
import TPCard from "./components/TPCard";
import WTCitizenCard from "./components/WTCitizenCard";
import MTCitizenCard from "./components/MTCitizenCard";

// Inbox components
import { TableConfig } from "./config/inbox-table-config";
import InboxFilter from "./components/inbox/NewInboxFilter";

// Fixed-point and vendor components
import LiveTrackingSystem from "./components/LiveTrackingSystem";
import AddFillingPointAddress from "./components/AddFillingPointAddress";
import AddFixPointAddress from "./components/AddFixPointAddress";
import AddFillingPointMetaData from "./components/AddFillingPointMetaData";
import WTSearchPointAddress from "./components/SearchFillingPointAddress";
import VendorAssign from "./components/VendorAssign";

// Emergency fixed-point components
import EmergencyFixedPointInfoPage from "./pageComponents/EmergencyFixedPoint/InfoPage";
import EmergencyFixedPointRequestDetails from "./pageComponents/EmergencyFixedPoint/RequestDetails";
import EmergencyFixedPointCheckPage from "./pageComponents/EmergencyFixedPoint/CheckPage";

import WTEmergencyFixedPointAcknowledgement from "./pageComponents/EmergencyFixedPoint/WTAcknowledgement";
import MTEmergencyFixedPointAcknowledgement from "./pageComponents/EmergencyFixedPoint/MTAcknowledgement";
import EmergencyFixedPointTPAcknowledgement from "./pageComponents/EmergencyFixedPoint/TPAcknowledgement";

import WTEmergencyFixedPointCreate from "./pageComponents/EmergencyFixedPoint";
import EmergencyFixedPointApplicantDetails from "./pageComponents/EmergencyFixedPoint/ApplicantDetails";
import EmergencyFixedPointDispatchDetails from "./pageComponents/EmergencyFixedPoint/DispatchDetails";

/**
 * All components registered with Digit.ComponentRegistryService.
 *
 * Keep component names consistent with the names used by:
 * Digit.ComponentRegistryService.getComponent().
 */
const componentsToRegister = {
  // Common form components
  ApplicantDetails,
  AddressDetails,

  // WT citizen create flow
  WTCreate,
  InfoPage,
  RequestDetails,
  WTCheckPage,
  WTAcknowledgement,

  // Citizen application components
  WTApplicationDetails,
  MTApplicationDetails,
  TPApplicationDetails,
  WTMyApplications,

  // Employee application components
  ApplicationDetails,
  WTEmpInbox: Inbox,

  // Workflow components
  WFApplicationTimeline,
  WFCaption,

  // Citizen cards
  WTCitizenCard,
  MTCitizenCard,

  // Service-type components
  ServiceTypes,
  ToiletRequestDetails,
  TreePruningRequestDetails,

  // MT and TP acknowledgements
  MTAcknowledgement,
  TPAcknowledgement,

  // Employee schedule management
  FixedPointScheduleManagement,

  // Fixed-point and vendor components
  LiveTrackingSystem,
  AddFillingPointAddress,
  AddFixPointAddress,
  AddFillingPointMetaData,
  WTSearchPointAddress,
  VendorAssign,

  // Emergency fixed-point components
  EmergencyFixedPointInfoPage,
  EmergencyFixedPointRequestDetails,
  EmergencyFixedPointCheckPage,
  WTEmergencyFixedPointAcknowledgement,
  MTEmergencyFixedPointAcknowledgement,
  EmergencyFixedPointTPAcknowledgement,
  WTEmergencyFixedPointCreate,
  EmergencyFixedPointApplicantDetails,
  EmergencyFixedPointDispatchDetails,

  // Reports module components
  EnhancedReport,
  ReportSearchApplication,
};

/**
 * Register WT module components.
 *
 * Call this function during module initialization,
 * not directly inside the React component render.
 */
export const initWTComponents = () => {
  Object.entries(componentsToRegister).forEach(([key, component]) => {
    if (!component) {
      console.error(`WT Module: Component "${key}" is undefined.`);
      return;
    }

    Digit.ComponentRegistryService.setComponent(key, component);
  });
};

/**
 * Parent component of WT module.
 */
export const WTModule = ({ stateCode, userType, tenants }) => {
  const { path, url } = Digit.Hooks.useModuleBasePath();

  const moduleCode = "WT";
  const language = Digit.StoreData.getCurrentLanguage();

  Digit.SessionStorage.set("WT_TENANTS", tenants);

  const { isLoading } = Digit.Services.useStore({
    stateCode,
    moduleCode,
    language,
  });

  useEffect(() => {
    if (userType === "employee") {
      Digit.LocalizationService.getLocale({
        modules: [
          `rainmaker-${Digit.ULBService.getCurrentTenantId()}`,
        ],
        locale: Digit.StoreData.getCurrentLanguage(),
        tenantId: Digit.ULBService.getCurrentTenantId(),
      });
    }
  }, [userType]);

  if (isLoading) {
    return <Loader type="page" />;
  }

  if (userType === "employee") {
    return (
      <EmployeeApp
        path={path}
        url={url}
        userType={userType}
      />
    );
  }

  return <CitizenApp />;
};

/**
 * WT module navigation links.
 */
export const WTLinks = ({ matchPath, userType }) => {
  const { t } = useTranslation();

  const [, , clearParams] = Digit.Hooks.useSessionStorage("WT", {});

  useEffect(() => {
    clearParams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const links = [
    {
      link: `${matchPath}/wt`,
      i18nKey: t("WT_REQUEST_TANKER"),
    },
    {
      link: `${matchPath}/wt/status`,
      i18nKey: t("WT_VIEW_APPLICATIONS"),
    },
    {
      link: `${matchPath}/wt/wt-Vendor`,
      i18nKey: t("Vendor Management"),
    },
  ];

  return (
    <CitizenHomeCard
      header={t("WATER_TANKER_SERVICE")}
      links={links}
      Icon={() => (
        <PTIcon className="fill-path-primary-main" />
      )}
    />
  );
};

/**
 * Components exposed outside the WT module.
 */
export const WTComponents = {
  WTCard,
  WTModule,
  MTCard,
  TPCard,
  WTLinks,

  WT_INBOX_FILTER: (props) => <InboxFilter {...props} />,

  WTInboxTableConfig: TableConfig,
};