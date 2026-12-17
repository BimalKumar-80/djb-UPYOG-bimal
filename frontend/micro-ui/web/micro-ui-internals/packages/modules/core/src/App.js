import React, { useEffect } from "react";
import { AccessibilityProvider } from "./context/AccessibilityContext";
import { Redirect, Route, Switch, useHistory, useLocation } from "react-router-dom";
import EmployeeApp from "./pages/employee";
import CitizenApp from "./pages/citizen";
import AccessDenied from "./components/AccessDenied";
import LandingPage from "./pages/LandingPage/LandingPage";
import About from "./pages/LandingPage/About";
import ContactUs from "./pages/LandingPage/ContactUs";
import PrivacyPolicy from "./pages/LandingPage/PrivacyPolicy";
import UserGuide from "./pages/LandingPage/UserGuide";

import useInitializeUser from "./hooks/useInitializeUser";

export const DigitApp = ({ stateCode, modules, appTenants, logoUrl, initData}) => {
  const history = useHistory();
  const { pathname } = useLocation();
  const innerWidth = window.innerWidth;
  const cityDetails = Digit.ULBService.getCurrentUlb();
  const { data: storeData } = Digit.Hooks.useStore.getInitData();
  const { stateInfo } = storeData || {};

  const keycloak = window.keycloak;
  const keycloakAuthenticated = keycloak?.authenticated === true;

  // --------------------------------------------------
  // USER INITIALIZATION
  // --------------------------------------------------

  const {
    user: userDetails,
    loading: userLoading,
    error: userError,
    fetchUser,
  } = useInitializeUser({
    enabled: keycloakAuthenticated,
  });

  const userType = (
    userDetails?.info?.type ||
    keycloak?.idTokenParsed?.type ||
    keycloak?.tokenParsed?.type ||
    ""
  ).toUpperCase();

  const isEmployee =
    userType === "EMPLOYEE" ||
    pathname.split("/").includes("employee");

  const CITIZEN = userType
    ? userType === "CITIZEN"
    : !isEmployee;

  const sessionReady =
    keycloakAuthenticated &&
    !userLoading &&
    !!userDetails?.info;

  const DSO = Digit.UserService.hasAccess(["FSM_DSO"]);

  // --------------------------------------------------
  // SESSION STORAGE CLEANUP
  // --------------------------------------------------

  useEffect(() => {
    if (!pathname?.includes("application-details")) {
      if (!pathname?.includes("inbox")) {
        Digit.SessionStorage.del("fsm/inbox/searchParams");
      }
      if (pathname?.includes("search")) {
        Digit.SessionStorage.del("fsm/search/searchParams");
      }
    }
    if (!pathname?.includes("dss")) {
      Digit.SessionStorage.del("DSS_FILTERS");
    }
    if (pathname === "/digit-ui/employee") {
      Digit.SessionStorage.del("SEARCH_APPLICATION_DETAIL");
      Digit.SessionStorage.del("WS_EDIT_APPLICATION_DETAILS");
      Digit.SessionStorage.del("WS_DISCONNECTION");
    }
  }, [pathname]);

  useEffect(() => {
    const unlisten = history.listen(() => {
      window?.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    });
    // ✅ Cleanup listener on unmount to prevent memory leaks
    return () => unlisten();
  }, [history]);

  const handleUserDropdownSelection = (option) => {
    option.func();
  };

  const mobileView = innerWidth <= 640;
  const sourceUrl = `${window.location.origin}/employee`;

  const commonProps = {
    stateInfo,
    userDetails,
    CITIZEN,
    cityDetails,
    mobileView,
    handleUserDropdownSelection,
    logoUrl,
    DSO,
    stateCode,
    modules,
    appTenants,
    sourceUrl,
    pathname,
    initData,
  };

  // --------------------------------------------------
  // PROTECTED ROUTE HANDLING
  // --------------------------------------------------

  const renderProtectedApp = (appType) => {
    // No Keycloak authentication.
    if (!keycloakAuthenticated) {
      if (appType === "employee") {
        return <EmployeeApp {...commonProps} />;
      }

      return <Redirect to="/digit-ui/employee/user/login" />;
    }

    // Wait until application user details are initialized.
    if (userLoading || !sessionReady) {
      if (userError) {
        return (
          <div style={{ padding: 20, textAlign: "center" }}>
            <p>Unable to initialize your session.</p>
            <button onClick={fetchUser}>Retry</button>
          </div>
        );
      }

      return (
        <div style={{ padding: 20, textAlign: "center" }}>
          <p>Initializing user session...</p>
        </div>
      );
    }

    // Prevent users from accessing the wrong application.
    if (appType === "employee" && userType === "CITIZEN") {
      return <Redirect to="/digit-ui/citizen" />;
    }

    if (appType === "citizen" && userType === "EMPLOYEE") {
      return <Redirect to="/digit-ui/employee" />;
    }

    return appType === "employee" ? <EmployeeApp {...commonProps} /> : <CitizenApp {...commonProps} />;
  };

  // --------------------------------------------------
  // CALLBACK REDIRECT
  // --------------------------------------------------

  const renderKeycloakCallback = () => {
    if (!keycloakAuthenticated) {
      return <Redirect to="/digit-ui/home" />;
    }

    if (userLoading || !sessionReady) {
      if (userError) {
        return (
          <div style={{ padding: 20, textAlign: "center" }}>
            <p>Unable to initialize your session.</p>
            <button onClick={fetchUser}>Retry</button>
          </div>
        );
      }

      return (
        <div style={{ padding: 20, textAlign: "center" }}>
          <p>Initializing user session...</p>
        </div>
      );
    }

    const redirectPath = sessionStorage.getItem(
      "post_keycloak_redirect"
    );

    if (redirectPath) {
      sessionStorage.removeItem("post_keycloak_redirect");
      return <Redirect to={redirectPath} />;
    }

    return (
      <Redirect
        to={
          userType === "CITIZEN"
            ? "/digit-ui/citizen"
            : "/digit-ui/employee"
        }
      />
    );
  };

  return (
    <AccessibilityProvider>
    <Switch>
      <Route path="/digit-ui/employee">
          {renderProtectedApp("employee")}
      </Route>
      <Route path="/digit-ui/home/about">
        <About {...commonProps} />
      </Route>
      <Route path="/digit-ui/home/contact">
        <ContactUs {...commonProps} />
      </Route>
      <Route path="/digit-ui/home/privacy-policy">
        <PrivacyPolicy {...commonProps} />
      </Route>
      <Route path="/digit-ui/home/user-guide">
        <UserGuide {...commonProps} />
      </Route>
      <Route path="/digit-ui/home/training">
        <UserGuide {...commonProps} />
      </Route>
      <Route exact path="/digit-ui/home">
        <LandingPage {...commonProps} />
      </Route>
      <Route path="/digit-ui/citizen/home">
          {renderKeycloakCallback()}
      </Route>
      <Route path="/digit-ui/citizen/about">
        <About {...commonProps} />
      </Route>
      <Route path="/digit-ui/citizen/contact">
        <ContactUs {...commonProps} />
      </Route>
      <Route path="/digit-ui/citizen/privacy-policy">
        <PrivacyPolicy {...commonProps} />
      </Route>
      <Route path="/digit-ui/citizen/user-guide">
        <UserGuide {...commonProps} />
      </Route>
      <Route path="/digit-ui/citizen/training">
        <UserGuide {...commonProps} />
      </Route>
      <Route path="/digit-ui/citizen">
          {renderProtectedApp("citizen")}
      </Route>
      <Route path="/digit-ui/access-denied">
        <AccessDenied props={(props) => props} />
      </Route>
      <Route>
        <Redirect to="/digit-ui/home" />
      </Route>
    </Switch>
    </AccessibilityProvider>
  );
};