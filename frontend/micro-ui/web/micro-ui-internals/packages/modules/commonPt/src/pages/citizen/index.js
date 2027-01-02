import { AppContainer, ArrowLeft, BackButton, HomeIcon, ModuleHeader, LayoutWrapper, ModuleNav } from "@djb25/digit-ui-react-components";
import React from "react";
import { Route, Routes, useMatch, useLocation, useNavigate } from "react-router-dom";
import CreateProperty from "./Create";
import SearchPropertyComponent from "./SearchProperty";
import SearchResultsComponent from "./SearchResults";
import PropertyLinkSuccess from "./LinkSuccess";
import CitizenOtp from "./Otp";
import ViewProperty from "../pageComponents/ViewProperty";
import EditProperty from "./EditProperty";
import { useTranslation } from "react-i18next";
import { getCitizenLinks, isFormStep } from "../../config/citizenLinks";

const App = ({ stateCode }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const match = useMatch("/digit-ui/citizen/commonpt/*");
  const path = match?.pathnameBase || "/digit-ui/citizen/commonpt";

  const getBreadcrumbLabel = () => {
    const pathname = location.pathname;

    if (pathname.includes("/commonpt/search")) return "SEARCH_PROPERTY";
    else if (pathname.includes("/view-property")) return "PT_PROPERTY_INFORMATION";
    else if (pathname.includes("/edit-property")) return "PT_UPDATE_PROPERTY_BUTTON";
    if (pathname.includes("/property/new-application")) return "PT_CREATE_PROPERTY";

    return "PT_SEARCH_AND_PAY";
  };

  const getDynamicBreadcrumbs = () => {
    let crumbs = [
      {
        path: "/digit-ui/citizen",
        icon: HomeIcon,
      },
    ];

    crumbs.push({
      path: "/digit-ui/citizen/commonpt-home",
      label: t("ACTION_TEST_COMMON_PROPERTY_TAX"),
    });

    if (location.state?.fromSearch) {
      crumbs.push({
        label: t("ES_COMMON_INBOX"),
        onClick: () => navigate(-1),
      });
    }

    crumbs.push({
      label: t(getBreadcrumbLabel()),
    });

    return crumbs;
  };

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
          onLeftClick={() => navigate(-1)}
          breadcrumbs={getDynamicBreadcrumbs()}
        />

        <div className="employee-form employee-form--with-nav">
          {!isFormStep(location.pathname) && <ModuleNav label={t("ACTION_TEST_COMMON_PROPERTY_TAX")} links={getCitizenLinks(t, path)} />}
          <div className="employee-form-content">
            {/* <span className={"pt-citizen"} style={{ width: "100%" }}> */}

            <Routes>
              <Route path="search" element={<SearchPropertyComponent />} />

              <Route path="property/citizen-search" element={<SearchPropertyComponent />} />

              <Route path="property/search-results" element={<SearchResultsComponent stateCode={stateCode} />} />

              <Route path="property/citizen-otp" element={<CitizenOtp stateCode={stateCode} />} />

              <Route path="property/link-success/:propertyIds" element={<PropertyLinkSuccess />} />

              <Route path="property/new-application/*" element={<CreateProperty />} />

              <Route
                path="view-property"
                element={
                  <LayoutWrapper layoutClass="action">
                    <ViewProperty />
                  </LayoutWrapper>
                }
              />

              <Route path="edit-property/:propertyId/*" element={<EditProperty />} />
            </Routes>

            {/* </span> */}
          </div>
        </div>
      </div>
    </AppContainer>
  );
};

export default App;
