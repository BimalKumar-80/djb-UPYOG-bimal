import { AppContainer, PrivateRoute, ModuleHeader, ArrowLeft, HomeIcon, LayoutWrapper } from "@djb25/digit-ui-react-components";
import React from "react";
import { useTranslation } from "react-i18next";
import { Route, Routes, useLocation } from "react-router-dom";
import RwhCreateformComponent from "../../pageComponents/RwhCreateform";

const EmployeeApp = ({ path }) => {
  const { t } = useTranslation();
  const location = useLocation();

  sessionStorage.removeItem("revalidateddone");

  const getBreadcrumbLabel = () => {
    const pathname = location.pathname;
    if (pathname.includes("/dashboard")) return "ES_COMMON_INBOX";
    if (pathname.includes("/create")) return "RWH_CREATE";
    return "ES_COMMON_INBOX";
  };

  const breadcrumbs = [{ icon: HomeIcon, path: "/digit-ui/employee" }, { label: t(getBreadcrumbLabel()) }];

  const formStepRoutes = ["consumer-details", "address-details", "property-info", "meter-details"];

  return (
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
          breadcrumbs={breadcrumbs}
        />

        <div className="employee-form">
          <div className="employee-form-content">
            <Routes>
              <Route
                path="create/*"
                element={
                  <PrivateRoute>
                    <LayoutWrapper layoutClass="action">
                      <RwhCreateformComponent />
                    </LayoutWrapper>
                  </PrivateRoute>
                }
              />
            </Routes>
          </div>
        </div>
      </div>
    </AppContainer>
  );
};

export default EmployeeApp;
