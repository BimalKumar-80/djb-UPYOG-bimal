import { AppContainer, ModuleHeader, ArrowLeft, HomeIcon, PrivateRoute, ModuleNav } from "@djb25/digit-ui-react-components";
import React from "react";
import { Route, Routes } from "react-router-dom";
import Inbox from "../../pages/citizen/SearchBill/Inbox";
import { useTranslation } from "react-i18next";
import { getCitizenLinks } from "../../config/citizenLinks";

const App = () => {
  const { path, url, ...match } = Digit.Hooks.useModuleBasePath();
  const { t } = useTranslation();
  const breadcrumbs = [
    { path: "/digit-ui/citizen", icon: HomeIcon },
    { path: "/digit-ui/citizen/bills-home", label: t("ACTION_TEST_BILLGENIE") || "Bill Genie" },
    { label: t("ABG_SEARCH_BILL_COMMON_HEADER") || "Search Bill" },
  ];
  return (
    <span className={"bill-citizen"}>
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
          <div className="employee-form employee-form--with-nav">
            <ModuleNav label={t("ACTION_TEST_BILLGENIE")} links={getCitizenLinks(t, "/digit-ui/citizen/bills")} />
            <div className="employee-form-content">
              <Routes>
                <Route
                  path="billSearch"
                  element={
                    <PrivateRoute>
                      <Inbox />
                    </PrivateRoute>
                  }
                />
              </Routes>
            </div>
          </div>
        </div>
      </AppContainer>
    </span>
  );
};
export default App;
