import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Routes, useLocation, Route } from "react-router-dom";
import { PrivateRoute, BackButton, LayoutWrapper, ModuleHeader, ArrowLeft, AppContainer, ModuleNav } from "@djb25/digit-ui-react-components";
import TestAcknowledgment from "./TestAcknowledgment";
import { WSMyApplications } from "./WSMyApplications";
import WSResponse from "../employee/WSResponse";
import Response from "../employee/Response";
import ResponseBillAmend from "../employee/ResponseBillAmend";
import ApplicationBillAmendment from "../employee/ApplicationBillAmendment";
import ApplicationDetailsBillAmendment from "../employee/ApplicationDetailsBillAmendment";
import RequiredDocuments from "../employee/RequiredDocuments";
import { getCitizenLinks, isFormStep } from "../../config/citizenLinks";
import { HomeIcon } from "@djb25/digit-ui-react-components";

const App = ({ path }) => {
  const location = useLocation();
  const { t } = useTranslation();
  let isMobile = window.Digit.Utils.browser.isMobile();
  let isCommonPTPropertyScreen = window.location.href.includes("/ws/create-application/property-details");
  let isAcknowledgement = window.location.href.includes("/acknowledgement") || window.location.href.includes("/disconnect-acknowledge");
  const WSDisconnectAcknowledgement = Digit?.ComponentRegistryService?.getComponent("WSDisconnectAcknowledgement");
  const WSRestorationAcknowledgement = Digit?.ComponentRegistryService?.getComponent("WSRestorationAcknowledgement");
  const getBackPageNumber = () => {
    let goBacktoFromProperty = -1;
    if (sessionStorage.getItem("VisitedCommonPTSearch") === "true" && isCommonPTPropertyScreen) {
      goBacktoFromProperty = -4;
      return goBacktoFromProperty;
    }
    return goBacktoFromProperty;
  };

  const [myPaymentsCount, setMyPaymentsCount] = useState(null);
  const [myBillsCount, setMyBillsCount] = useState(null);
  const user = window.Digit.UserService.getUser();
  const tenantId = "dl.djb";
  const userMobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber;
  const showTabs = !isFormStep(location.pathname);
  const isMyApps = location.pathname.includes("/my-applications");

  const { data: wsData } = window.Digit.Hooks.ws.useMyApplicationSearch(
    { filters: { tenantId, mobileNumber: userMobileNumber } },
    { filters: { tenantId, mobileNumber: userMobileNumber }, enabled: isMyApps },
  );
  const { data: swData } = window.Digit.Hooks.ws.useMyApplicationSearch(
    { filters: { tenantId, mobileNumber: userMobileNumber }, BusinessService: "SW" },
    { filters: { tenantId, mobileNumber: userMobileNumber }, enabled: isMyApps },
  );

  let wsCount = wsData?.WaterConnection?.filter((ob) => ob?.applicationType !== "MODIFY_WATER_CONNECTION")?.length || 0;
  let swCount = swData?.SewerageConnections?.filter((ob) => ob?.applicationType !== "MODIFY_SEWERAGE_CONNECTION")?.length || 0;
  let totalAppsCount = wsCount + swCount;

  useEffect(() => {
    const fetchToken = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get("code");

      if (code) {
        try {
          const TokenReq = {
            module: "WS",
            code: code,
            dlReqRef: sessionStorage.getItem("code_verfier_register"),
          };
          const tenantId = Digit.ULBService.getCurrentTenantId() || "dl.djb";
          const res = await Digit.DigiLockerService.token({ TokenReq }, tenantId);
          const accessToken = res?.TokenRes?.access_token || res?.access_token;
          if (accessToken) {
            sessionStorage.setItem("DigiLocker.token1", accessToken);
          }

          // Clean up the URL by removing code and state
          urlParams.delete("code");
          urlParams.delete("state");
          const search = urlParams.toString();
          const newUrl = window.location.pathname + (search ? "?" + search : "");
          window.history.replaceState({}, document.title, newUrl);
        } catch (error) {
          console.error("Error fetching DigiLocker token", error);
        }
      }
    };

    fetchToken();
  }, []);

  const crumbs = [
    // {
    //   path: "/digit-ui/citizen",
    //   label: t("CS_COMMON_HOME"),
    //   show: true,
    // },
    {
      path: "/digit-ui/citizen",
      show: true,
      style: isMobile ? { width: "20%" } : {},
      icon: HomeIcon,
    },
    {
      path: "/digit-ui/citizen/ws-home",
      label: t("ES_TITLE_WATER_AND_SEWERAGE"),
      show: true,
    },
    {
      path: "/digit-ui/citizen/ws/info",
      label: t("WS_COMMON_APPL_NEW_CONNECTION"),
      show: location.pathname.includes("/create-application") || location.pathname.includes("/info"),
    },
    {
      path: "/digit-ui/citizen/ws/search",
      label: t("CS_WS_SEARCH_CONNECTION"),
      show: location.pathname.includes("/search"),
    },
    {
      path: "/digit-ui/citizen/ws/my-applications",
      label: `${t("CS_HOME_MY_APPLICATIONS")} ${totalAppsCount ? `(${totalAppsCount})` : ""}`,
      show:
        location.pathname.includes("/my-applications") ||
        location.pathname.includes("/connection/application") ||
        location.pathname.includes("/edit-application"),
    },
    {
      path: "/digit-ui/citizen/ws/my-connections",
      label: t("WS_MYCONNECTIONS_HEADER"),
      show:
        location.pathname.includes("/my-connections") ||
        location.pathname.includes("/connection/details") ||
        location.pathname.includes("/modify-connection") ||
        location.pathname.includes("/consumption/details"),
    },
    {
      path: "/digit-ui/citizen/ws/my-bills",
      label: `${t("CS_WS_MY_BILLS")}${myBillsCount !== null ? ` (${myBillsCount})` : ""}`,
      show: location.pathname.includes("/my-bills"),
    },
    {
      path: "/digit-ui/citizen/ws/my-payments",
      label: `${t("CS_WS_MY_PAYMENTS")}${myPaymentsCount !== null ? ` (${myPaymentsCount})` : ""}`,
      show: location.pathname.includes("/my-payments"),
    },
    {
      path: "/digit-ui/citizen/ws/old-application",
      label: t("WS_COMMON_APPL_NEW_CONNECTION"),
      show: location.pathname.includes("/old-application"),
    },
    {
      path: sessionStorage.getItem("ApplicationNoState")
        ? `/digit-ui/citizen/ws/connection/application/${sessionStorage.getItem("ApplicationNoState")}`
        : location.pathname,
      label: t("WS_APPLICATION_DETAILS_HEADER"),
      show: location.pathname.includes("/connection/application") || location.pathname.includes("/edit-application"),
    },
    {
      path: location.pathname.includes("/consumption/details")
        ? `/digit-ui/citizen/ws/connection/details/${new URLSearchParams(location.search).get("applicationNo") || ""}`
        : location.pathname,
      label: t("WS_COMMON_CONNECTION_DETAIL"),
      show:
        location.pathname.includes("/connection/details") ||
        location.pathname.includes("/modify-connection") ||
        location.pathname.includes("/consumption/details"),
    },
    {
      path: location.pathname,
      label: t("WS_VIEW_CONSUMPTION_DETAIL"),
      show: location.pathname.includes("/consumption/details"),
    },
    {
      path: location.pathname,
      label: t("WS_EDIT_CONNECTION") || "Edit Connection",
      show: location.pathname.includes("/edit-application"),
    },
    {
      path: location.pathname,
      label: t("WS_APPLICATION_DETAILS_HEADER"),
      show: location.pathname.includes("ws-response"),
    },
    {
      path: "/digit-ui/citizen/ws/required-documents",
      label: t("ES_COMMON_WS_DOCUMENTS_REQUIRED"),
      show: location.pathname.includes("/required-documents"),
    },
    {
      path: "/digit-ui/citizen/ws/bill-amendment",
      label: t("WS_BILL_AMEND_APP"),
      show: location.pathname.includes("/bill-amendment"),
    },
    {
      path: "/digit-ui/citizen/ws/response",
      label: t("WS_ACK_SCREEN"),
      show: location.pathname.includes("/response"),
    },
    {
      path: "/digit-ui/citizen/ws/bill-amendment/application-details",
      label: t("WS_BILL_AMEND_APP_DETAILS"),
      show: location.pathname.includes("/bill-amendment/application-details"),
    },
  ];

  const getDynamicBreadcrumbs = () => {
    let activeCrumbs = crumbs.filter((crumb) => crumb.show);
    if (activeCrumbs.length > 0) {
      activeCrumbs[activeCrumbs.length - 1].path = "";
    }
    return activeCrumbs;
  };

  const WSCreate = Digit?.ComponentRegistryService?.getComponent("WSCreate");
  const WSDisconnection = Digit?.ComponentRegistryService?.getComponent("WSDisconnection");
  const WSRestoration = Digit?.ComponentRegistryService?.getComponent("WSRestoration");
  const WSSearchConnectionComponent = Digit?.ComponentRegistryService?.getComponent("WSSearchConnectionComponent");
  const WSSearchResultsComponent = Digit?.ComponentRegistryService?.getComponent("WSSearchResultsComponent");
  const WSCitizenApplicationDetails = Digit?.ComponentRegistryService?.getComponent("WSCitizenApplicationDetails");
  const WSAdditionalDetails = Digit?.ComponentRegistryService?.getComponent("WSAdditionalDetails");
  const WSCitizenConnectionDetails = Digit?.ComponentRegistryService?.getComponent("WSCitizenConnectionDetails");
  const WSCitizenConsumptionDetails = Digit?.ComponentRegistryService?.getComponent("WSCitizenConsumptionDetails");
  const WSMyPayments = Digit?.ComponentRegistryService?.getComponent("WSMyPayments");
  const WSCitizenEditApplication = Digit?.ComponentRegistryService?.getComponent("WSCitizenEditApplication");
  const WSReSubmitDisconnectionApplication = Digit?.ComponentRegistryService?.getComponent("WSReSubmitDisconnectionApplication");
  const WSMyConnections = Digit?.ComponentRegistryService?.getComponent("WSMyConnections");
  const WNSMyBillsComponent = Digit?.ComponentRegistryService?.getComponent("WNSMyBillsComponent");
  const WSOLDApplication = Digit?.ComponentRegistryService?.getComponent("WSOLDApplication");
  const WSInfoPage = Digit?.ComponentRegistryService?.getComponent("WSInfoPage");
  const WSMutationApplication = Digit?.ComponentRegistryService?.getComponent("WSMutationApplication");
  const WSExecuteDisconnection = Digit?.ComponentRegistryService?.getComponent("WSExecuteDisconnection");
  const WSActivateConnection = Digit?.ComponentRegistryService?.getComponent("WSActivateConnection");
  const WSApplicationBillAmendment = Digit?.ComponentRegistryService?.getComponent("WSApplicationBillAmendment") || ApplicationBillAmendment;
  const WSRequiredDocuments = Digit?.ComponentRegistryService?.getComponent("WSRequiredDocuments") || RequiredDocuments;
  const WSApplicationDetailsBillAmendment =
    Digit?.ComponentRegistryService?.getComponent("WSApplicationDetailsBillAmendment") || ApplicationDetailsBillAmendment;
  return (
    <React.Fragment>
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
          <div className={`employee-form ${showTabs ? "employee-form--with-nav" : ""}`}>
            {showTabs && <ModuleNav label={t("ES_TITLE_WATER_AND_SEWERAGE")} links={getCitizenLinks(t, "/digit-ui/citizen/ws")} />}
            <div className="employee-form-content">
              <Routes>
                <Route
                  path="create-application/*"
                  element={
                    <PrivateRoute>
                      <WSInfoPage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="disconnect-application/*"
                  element={
                    <PrivateRoute>
                      <WSDisconnection />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="execute-disconnection/*"
                  element={
                    <PrivateRoute>
                      <WSExecuteDisconnection />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="activate-connection/*"
                  element={
                    <PrivateRoute>
                      <LayoutWrapper layoutClass="action">
                        <WSActivateConnection />
                      </LayoutWrapper>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="restore-application/*"
                  element={
                    <PrivateRoute>
                      <WSRestoration />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="disconnect-acknowledge"
                  element={
                    <PrivateRoute>
                      <WSDisconnectAcknowledgement />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="restoration-acknowledge"
                  element={
                    <PrivateRoute>
                      <WSRestorationAcknowledgement />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="resubmit-disconnect-application/*"
                  element={
                    <PrivateRoute>
                      <WSReSubmitDisconnectionApplication />
                    </PrivateRoute>
                  }
                />
                <Route path="search/*" element={<WSSearchConnectionComponent />} />
                <Route
                  path="my-bills/*"
                  element={
                    <PrivateRoute>
                      <WNSMyBillsComponent onCountChange={setMyBillsCount} />
                    </PrivateRoute>
                  }
                />
                <Route path="search-results/*" element={<WSSearchResultsComponent />} />
                <Route path="test-acknowledgment" element={<TestAcknowledgment />} />
                <Route
                  path="my-payments/*"
                  element={
                    <PrivateRoute>
                      <WSMyPayments onCountChange={setMyPaymentsCount} />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="my-applications/*"
                  element={
                    <PrivateRoute>
                      <WSMyApplications />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="my-connections/*"
                  element={
                    <PrivateRoute>
                      <WSMyConnections />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="connection/application/*"
                  element={
                    <PrivateRoute>
                      <WSCitizenApplicationDetails />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="connection/additional/*"
                  element={
                    <PrivateRoute>
                      <WSAdditionalDetails />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="connection/details/*"
                  element={
                    <PrivateRoute>
                      <WSCitizenConnectionDetails />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="consumption/details"
                  element={
                    <PrivateRoute>
                      <LayoutWrapper layoutClass="action">
                        <WSCitizenConsumptionDetails />
                      </LayoutWrapper>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="edit-application/:tenantId/*"
                  element={
                    <PrivateRoute>
                      <WSCitizenEditApplication />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="modify-connection/:tenantId/*"
                  element={
                    <PrivateRoute>
                      <WSCitizenEditApplication />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="old-application"
                  element={
                    <PrivateRoute>
                      <LayoutWrapper layoutClass="action">
                        <WSOLDApplication />
                      </LayoutWrapper>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="info"
                  element={
                    <PrivateRoute>
                      <WSInfoPage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="ws-response"
                  element={
                    <PrivateRoute>
                      <WSResponse />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="mutation-application/*"
                  element={
                    <PrivateRoute>
                      <WSMutationApplication />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="bill-amendment/application-details"
                  element={
                    <PrivateRoute>
                      <WSApplicationDetailsBillAmendment path={path} />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="bill-amendment"
                  element={
                    <PrivateRoute>
                      <WSApplicationBillAmendment path={path} />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="required-documents"
                  element={
                    <PrivateRoute>
                      <WSRequiredDocuments path={path} />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="response"
                  element={
                    <PrivateRoute>
                      <Response path={path} />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="response-bill-amend"
                  element={
                    <PrivateRoute>
                      <ResponseBillAmend path={path} />
                    </PrivateRoute>
                  }
                />
              </Routes>
            </div>
          </div>
        </div>
      </AppContainer>
    </React.Fragment>
  );
};

export default App;
