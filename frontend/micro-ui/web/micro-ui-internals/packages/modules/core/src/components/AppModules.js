import React from "react";
import { Route, Routes, Navigate, useLocation, useNavigate } from "react-router-dom";

import { AppHome } from "./Home";
import ErrorBoundary from "./ErrorBoundaries";
import ChangePassword from "../pages/employee/ChangePassword/index";
import ForgotPassword from "../pages/employee/ForgotPassword/index";

import { ExpandedViewContext, ExpandedViewPage } from "@djb25/digit-ui-react-components";

const getTenants = (codes = [], tenants = []) => {
  const tenantCodes = codes.map((item) => item.code);

  return tenants.filter((tenant) => tenantCodes.includes(tenant.code));
};

export const AppModules = ({ stateCode, userType, modules = [], appTenants = [], initData }) => {
  const appBasePath = `/digit-ui/${userType}`;
  const location = useLocation();
  const navigate = useNavigate();

  const user = Digit.UserService.getUser();
  const kc = window.keycloak;

  // Authentication check
  if (!user || !kc?.authenticated || !user?.info) {
    return (
      <Navigate
        to={`${appBasePath}/user/login`}
        state={{
          from: location.pathname + location.search,
        }}
        replace
      />
    );
  }

  // Dynamically generate module routes
  const appRoutes = modules.map(({ code, tenants }) => {
    const Module = Digit.ComponentRegistryService.getComponent(`${code}Module`);

    return (
      <Route
        key={code}
        path={`${code.toLowerCase()}/*`}
        element={
          Module ? (
            <Module stateCode={stateCode} moduleCode={code} userType={userType} tenants={getTenants(tenants, appTenants)} />
          ) : (
            <Navigate
              to={`${appBasePath}/user/error?type=notfound`}
              state={{
                from: location.pathname + location.search,
              }}
              replace
            />
          )
        }
      />
    );
  });

  // Render module sidebar
  const renderSidebar = () => {
    const pathname = location.pathname;

    const isTopLevelPage =
      pathname.includes("/login") ||
      pathname.includes("/forgot-password") ||
      pathname.includes("/change-password") ||
      pathname === appBasePath ||
      pathname.includes("/module/details");

    if (isTopLevelPage) return null;

    const modulePrefix = `${appBasePath}/`;

    const modulePathPart = pathname.replace(modulePrefix, "").split("/")[0];

    const activeModule = modules.find((module) => module.code.toLowerCase() === modulePathPart.toLowerCase());

    if (!activeModule) return null;

    const CardComponent = Digit.ComponentRegistryService.getComponent(`${activeModule.code}Card`);

    if (!CardComponent) return null;

    return (
      <div className="collapsible-sidebar-container">
        <ExpandedViewContext.Provider value={{ isModuleSidebar: true }}>
          <CardComponent />
        </ExpandedViewContext.Provider>
      </div>
    );
  };

  const sidebarContent = renderSidebar();

  const appWrapperClass = `app-wrapper${sidebarContent ? " emtb-page-push" : ""}`;

  return (
    <div style={{ display: "flex", width: "100vw", height: "100%" }}>
      {sidebarContent}

      <div className={appWrapperClass}>
        {/* Around the page only, so the side menu stays usable when a page fails */}
        <ErrorBoundary initData={initData} pathname={location.pathname} goToHome={() => navigate(appBasePath)}>
          <Routes>
            {/* Dynamic module routes */}
            {appRoutes}

            {/* Login redirect */}
            <Route
              path="login"
              element={
                <Navigate
                  to={`${appBasePath}/user/login`}
                  state={{
                    from: location.pathname + location.search,
                  }}
                  replace
                />
              }
            />

            {/* Forgot password */}
            <Route path="forgot-password" element={<ForgotPassword />} />

            {/* Change password */}
            <Route path="change-password" element={<ChangePassword />} />

            {/* Expanded module details */}
            <Route path="module/details" element={<ExpandedViewPage modules={modules} />} />

            {/* Default application home */}
            <Route path="*" element={<AppHome userType={userType} modules={modules} />} />
          </Routes>
        </ErrorBoundary>
      </div>
    </div>
  );
};
