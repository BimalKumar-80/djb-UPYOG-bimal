import React from "react";
import { ReopenComplaint } from "./ReopenComplaint/index";
import SelectRating from "./Rating/SelectRating";
import { PgrRoutes, getRoute } from "../../constants/Routes";
import { useLocation, Route, Routes } from "react-router-dom";
import { AppContainer, ArrowLeft, HomeIcon, ModuleHeader, ModuleNav, PrivateRoute } from "@djb25/digit-ui-react-components";
import { LOCALE } from "../../constants/Localization";

import { CreateComplaint } from "./Create";
import { ComplaintsList } from "./ComplaintsList";
import ComplaintDetailsPage from "./ComplaintDetails";
import Response from "./Response";
import { useTranslation } from "react-i18next";
import { getCitizenLinks, isFormStep } from "../../config/citizenLinks";

const App = () => {
  const { t } = useTranslation();
  const { path, url, ...match } = Digit.Hooks.useModuleBasePath();
  const location = useLocation();

  const CreateComplaint = Digit?.ComponentRegistryService?.getComponent("PGRCreateComplaintCitizen");
  const ComplaintsList = Digit?.ComponentRegistryService?.getComponent("PGRComplaintsList");
  const ComplaintDetailsPage = Digit?.ComponentRegistryService?.getComponent("PGRComplaintDetailsPage");
  const SelectRating = Digit?.ComponentRegistryService?.getComponent("PGRSelectRating");
  const Response = Digit?.ComponentRegistryService?.getComponent("PGRResponseCitzen");

  const hasResponse = location.pathname.includes("/response");

  const getBreadcrumbs = () => {
    const pages = [
      ["/create-complaint", "CS_COMMON_FILE_A_COMPLAINT"],
      ["/complaints/", "CS_HEADER_COMPLAINT_SUMMARY"],
      ["/complaints", LOCALE.MY_COMPLAINTS],
    ];
    const page = pages.find(([part]) => location.pathname.includes(part));

    return [
      { icon: HomeIcon, path: "/digit-ui/citizen" },
      { label: t("CS_COMMON_HOME_COMPLAINTS"), path: "/digit-ui/citizen/pgr-home" },
      ...(page ? [{ label: t(page[1]) }] : []),
    ];
  };

  return (
    <AppContainer>
      <div className="ground-container employee-app-container form-container">
        <ModuleHeader
          leftContent={
            hasResponse ? null : (
              <React.Fragment>
                <ArrowLeft className="icon" />
                {t("CS_COMMON_BACK")}
              </React.Fragment>
            )
          }
          onLeftClick={hasResponse ? undefined : () => window.history.back()}
          breadcrumbs={getBreadcrumbs()}
        />
        <div className="employee-form employee-form--with-nav">
          {!isFormStep(location.pathname) && <ModuleNav label={t("CS_COMMON_HOME_COMPLAINTS")} links={getCitizenLinks(t, path)} />}
          <div className="employee-form-content">
              <Routes>
                <Route
                  path={`create-complaint/*`}
                  element={
                    <PrivateRoute>
                      <CreateComplaint />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="complaints/:id"
                  element={
                    <PrivateRoute>
                      <ComplaintDetailsPage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="complaints/*"
                  element={
                    <PrivateRoute>
                      <ComplaintsList />
                    </PrivateRoute>
                  }
                />
                <Route
                  path={`/reopen/*`}
                  element={
                    <PrivateRoute>
                      <ReopenComplaint match={{ ...match, url, path: `/reopen` }} parentRoute={path} />
                    </PrivateRoute>
                  }
                />
                <Route
                  path={`/rate/:id/*`}
                  element={
                    <PrivateRoute>
                      <SelectRating parentRoute={path} />
                    </PrivateRoute>
                  }
                />
                <Route
                  path={`response`}
                  element={
                    <PrivateRoute>
                      <Response match={{ ...match, url, path }} />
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

export default App;
