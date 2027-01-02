import {
  AppContainer,
  PrivateRoute,
  ModuleHeader,
  ArrowLeft,
  HomeIcon,
  CitizenHomeCard,
  CHBIcon,
  PropertyHouse,
  InboxIcon,
  SearchIconSvg,
  TankerIcon,
  DocumentIcon,
  VendorManagementIcon,
  ModuleNav,
} from "@djb25/digit-ui-react-components";
import React from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { APPLICATION_PATH } from "../../utils";
import SearchApp from "../employee/SearchApp";
import { getCitizenLinks, isFormStep } from "../../config/citizenLinks";

// Main Routing Page used for routing accorss the Water Tanker Module
const App = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const { path } = Digit.Hooks.useModuleBasePath();
  const WTCreate = Digit?.ComponentRegistryService?.getComponent("WTCreate");
  const WTApplicationDetails = Digit?.ComponentRegistryService?.getComponent("WTApplicationDetails");
  const MTApplicationDetails = Digit?.ComponentRegistryService?.getComponent("MTApplicationDetails");
  const TPApplicationDetails = Digit?.ComponentRegistryService?.getComponent("TPApplicationDetails");
  const WTMyApplications = Digit?.ComponentRegistryService?.getComponent("WTMyApplications");
  const Inbox = Digit.ComponentRegistryService.getComponent("WTEmpInbox");
  const ApplicationDetails = Digit?.ComponentRegistryService?.getComponent("ApplicationDetails");

  const getDynamicBreadcrumbs = () => {
    const pathname = location.pathname;

    let crumbs = [
      { icon: HomeIcon, path: "/digit-ui/citizen" },
      { label: t("WT_MODULE_NAME"), path: `${path}/wt-Vendor` },
    ];

    if (pathname.includes("/inbox")) {
      let label = "ES_COMMON_INBOX";
      if (pathname.includes("/mt/inbox")) {
        crumbs = [
          { icon: HomeIcon, path: "/digit-ui/citizen" },
          { label: t("ACTION_TEST_MT"), path: `${path}/mt-Vendor` },
        ];
      }
      crumbs.push({ label: t(label) });
    } else if (pathname.includes("/my-bookings")) {
      let label = "WT_SEARCH_BOOKINGS";
      if (pathname.includes("/mt/my-bookings")) label = "MT_SEARCH_BOOKINGS";
      crumbs.push({ label: t(label) });
    } else if (pathname.includes("/status")) {
      crumbs.push({ label: t("MY_BOOKINGS") });
    } else if (pathname.includes("/booking/") || pathname.includes("/booking-details") || pathname.includes("/bookingsearch/booking-details")) {
      crumbs.push({ label: t("ES_COMMON_INBOX"), path: pathname.includes("/mt/") ? `${path}/mt/inbox` : `${path}/inbox` });
      crumbs.push({ label: t("WT_BOOKING_DETAILS") });
    }

    return crumbs;
  };

  const getInboxInitialState = (service) => ({
    searchParams: {
      uuid: { code: "ASSIGNED_TO_ALL", name: "ES_INBOX_ASSIGNED_TO_ALL" },
      services: [service],
      applicationStatus: [],
      locality: [],
    },
  });
  // Initial state for waterTanker inbox and mobileToilet inbox
  const inboxInitialStateWT = getInboxInitialState("watertanker");
  const inboxInitialStateMT = getInboxInitialState("mobileToilet");

  return (
    <span style={{ width: "100%" }}>
      <AppContainer>
        <div className="ground-container employee-app-container form-container">
          <ModuleHeader
            leftContent={
              <React.Fragment>
                <ArrowLeft className="icon" />
                {t("CS_COMMON_BACK")}
              </React.Fragment>
            }
            onLeftClick={() => window.history.back()}
            breadcrumbs={getDynamicBreadcrumbs()}
          />
          {!isFormStep(location.pathname) && <ModuleNav label={t("WT_MODULE_NAME")} links={getCitizenLinks(t, path, location.pathname)} />}
          <div className="employee-form-content abcd">
            <Routes>
              <Route
                path="inbox/*"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["WT_VENDOR"]) ? (
                      <Inbox
                        useNewInboxAPI
                        parentRoute={path}
                        moduleCode="WT"
                        businessService="watertanker"
                        filterComponent="WT_INBOX_FILTER"
                        initialStates={inboxInitialStateWT}
                        isInbox
                      />
                    ) : (
                      <Navigate replace to="/digit-ui/access-denied" />
                    )}
                  </PrivateRoute>
                }
              />
              <Route
                path="mt/inbox/*"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["MT_VENDOR"]) ? (
                      <Inbox
                        useNewInboxAPI
                        parentRoute={path}
                        businessService="mobileToilet"
                        moduleCode="MT"
                        filterComponent="WT_INBOX_FILTER"
                        initialStates={inboxInitialStateMT}
                        isInbox
                      />
                    ) : (
                      <Navigate replace to="/digit-ui/access-denied" />
                    )}
                  </PrivateRoute>
                }
              />
              <Route
                path="request-service/*"
                element={
                  <PrivateRoute>
                    <WTCreate />
                  </PrivateRoute>
                }
              />
              <Route
                path="status/*"
                element={
                  <PrivateRoute>
                    <WTMyApplications />
                  </PrivateRoute>
                }
              />
              <Route
                path="booking/waterTanker/:acknowledgementIds/:tenantId"
                element={
                  <PrivateRoute>
                    <WTApplicationDetails />
                  </PrivateRoute>
                }
              />
              <Route
                path="booking/mobileToilet/:acknowledgementIds/:tenantId"
                element={
                  <PrivateRoute>
                    <MTApplicationDetails />
                  </PrivateRoute>
                }
              />
              <Route
                path="booking/treePruning/:acknowledgementIds/:tenantId"
                element={
                  <PrivateRoute>
                    <TPApplicationDetails />
                  </PrivateRoute>
                }
              />
              <Route
                path="booking-details/:id"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["WT_VENDOR", "MT_VENDOR"]) ? (
                      <ApplicationDetails parentRoute={path} />
                    ) : (
                      <Navigate replace to="/digit-ui/access-denied" />
                    )}
                  </PrivateRoute>
                }
              />
              <Route
                path="bookingsearch/booking-details/:id"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["WT_VENDOR", "MT_VENDOR"]) ? (
                      <ApplicationDetails parentRoute={path} />
                    ) : (
                      <Navigate replace to="/digit-ui/access-denied" />
                    )}
                  </PrivateRoute>
                }
              />
              <Route
                path="wt-Vendor"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["WT_VENDOR"]) ? (
                      <div style={{ display: "flex", gap: "24px", flexWrap: "wrap", width: "100%", padding: "8px 0" }}>
                        <CitizenHomeCard
                          header={t("WT_MODULE_NAME")}
                          links={[
                            { i18nKey: t("ES_COMMON_INBOX"), description: t("WT_HOME_INBOX_DESC", "Check and act on requests"), Icon: <InboxIcon />, link: `${APPLICATION_PATH}/citizen/wt/inbox` },
                            { i18nKey: t("ES_COMMON_APPLICATION_SEARCH"), description: t("WT_HOME_SEARCH_DESC", "Find a booking"), Icon: <SearchIconSvg />, link: `${APPLICATION_PATH}/citizen/wt/my-bookings` },
                            { i18nKey: t("WT_REQUEST_TANKER"), description: t("WT_HOME_REQUEST_DESC", "Book a water tanker for your address"), Icon: <TankerIcon />, link: `${APPLICATION_PATH}/citizen/wt/request-service` },
                          ]}
                          Icon={() => <CHBIcon className="fill-path-primary-main" />}
                        />
                        <CitizenHomeCard
                          header={t("TITLE_VENDOR_MANAGEMENT")}
                          links={[{ i18nKey: t("SEARCH_VENDOR", "Vendor Service Search"), description: t("VENDOR_HOME_SEARCH_DESC", "Search and manage vendors"), Icon: <VendorManagementIcon />, link: `${APPLICATION_PATH}/citizen/vendor/search-vendor` }]}
                          Icon={() => <PropertyHouse className="fill-path-primary-main" />}
                        />
                      </div>
                    ) : (
                      <Navigate
                        replace
                        to={{ pathname: `${APPLICATION_PATH}/citizen/login`, state: { from: `${path}/wt-Vendor`, role: "WT_VENDOR" } }}
                      />
                    )}
                  </PrivateRoute>
                }
              />
              <Route
                path="mt-Vendor"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["MT_VENDOR"]) ? (
                      <div style={{ display: "flex", gap: "24px", flexWrap: "wrap", width: "100%", padding: "8px 0" }}>
                        <CitizenHomeCard
                          header={t("ACTION_TEST_MT")}
                          links={[
                            { i18nKey: t("ES_COMMON_INBOX"), description: t("WT_HOME_INBOX_DESC", "Check and act on requests"), Icon: <InboxIcon />, link: `${APPLICATION_PATH}/citizen/wt/mt/inbox` },
                            { i18nKey: t("ES_COMMON_APPLICATION_SEARCH"), description: t("WT_HOME_SEARCH_DESC", "Find a booking"), Icon: <SearchIconSvg />, link: `${APPLICATION_PATH}/citizen/wt/mt/my-bookings` },
                            { i18nKey: t("MT_REQUEST_TANKER", "Request Mobile Toilet"), description: t("MT_HOME_REQUEST_DESC", "Book a mobile toilet for your address"), Icon: <DocumentIcon />, link: `${APPLICATION_PATH}/citizen/wt/request-service` },
                          ]}
                          Icon={() => <CHBIcon className="fill-path-primary-main" />}
                        />
                        <CitizenHomeCard
                          header={t("TITLE_VENDOR_MANAGEMENT")}
                          links={[{ i18nKey: t("SEARCH_VENDOR", "Vendor Service Search"), description: t("VENDOR_HOME_SEARCH_DESC", "Search and manage vendors"), Icon: <VendorManagementIcon />, link: `${APPLICATION_PATH}/citizen/vendor/search-vendor` }]}
                          Icon={() => <PropertyHouse className="fill-path-primary-main" />}
                        />
                      </div>
                    ) : (
                      <Navigate
                        replace
                        to={{ pathname: `${APPLICATION_PATH}/citizen/login`, state: { from: `${path}/mt-Vendor`, role: "MT_VENDOR" } }}
                      />
                    )}
                  </PrivateRoute>
                }
              />
              <Route
                path="my-bookings/*"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["WT_VENDOR"]) ? (
                      <SearchApp parentRoute={path} moduleCode="WT" />
                    ) : (
                      <Navigate replace to="/digit-ui/access-denied" />
                    )}
                  </PrivateRoute>
                }
              />
              <Route
                path="mt/my-bookings/*"
                element={
                  <PrivateRoute>
                    {Digit.UserService.hasAccess(["MT_VENDOR"]) ? (
                      <SearchApp parentRoute={path} moduleCode="MT" />
                    ) : (
                      <Navigate replace to="/digit-ui/access-denied" />
                    )}
                  </PrivateRoute>
                }
              />
              <Route path="*" element={<Navigate replace to="wt-Vendor" />} />
            </Routes>
          </div>
        </div>
      </AppContainer>
    </span>
  );
};

export default App;
