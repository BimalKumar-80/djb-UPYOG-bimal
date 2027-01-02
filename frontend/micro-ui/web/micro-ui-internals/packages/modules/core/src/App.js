import { Loader } from "@djb25/digit-ui-react-components";
import React, { useEffect, useRef } from "react";
import { Navigate, Route, Routes, useNavigate, useLocation } from "react-router-dom";

import { AccessibilityProvider } from "./context/AccessibilityContext";

import EmployeeApp from "./pages/employee";
import CitizenApp from "./pages/citizen";
import AccessDenied from "./components/AccessDenied";

import LandingPage from "./pages/LandingPage/LandingPage";
import About from "./pages/LandingPage/About";
import ContactUs from "./pages/LandingPage/ContactUs";
import PrivacyPolicy from "./pages/LandingPage/PrivacyPolicy";
import UserGuide from "./pages/LandingPage/UserGuide";
import Register from "./pages/citizen/Login/Register";

import useInitializeUser from "./hooks/useInitializeUser";
import Login from "./auth/Login";

const KeycloakCallback = ({ keycloakAuthenticated, userLoading, sessionReady, userType, renderUserInitialization }) => {
  const navigate = useNavigate();
  const redirectTargetRef = useRef(null);

  useEffect(() => {
    if (!keycloakAuthenticated) {
      navigate("/digit-ui/home", { replace: true });
      return;
    }

    if (userLoading || !sessionReady) {
      return;
    }

    if (!redirectTargetRef.current) {
      const redirectPath = sessionStorage.getItem("post_keycloak_redirect");
      if (redirectPath) {
        sessionStorage.removeItem("post_keycloak_redirect");
        redirectTargetRef.current = redirectPath;
      } else {
        redirectTargetRef.current = userType === "CITIZEN" ? "/digit-ui/citizen" : "/digit-ui/employee";
      }
    }

    navigate(redirectTargetRef.current, { replace: true });
  }, [keycloakAuthenticated, userLoading, sessionReady, userType, navigate]);

  if (keycloakAuthenticated && (userLoading || !sessionReady)) {
    return renderUserInitialization();
  }

  return null;
};

export const DigitApp = ({ stateCode, modules, appTenants, logoUrl, initData }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const innerWidth = window.innerWidth;
  const cityDetails = Digit.ULBService.getCurrentUlb();

  const { data: storeData } = Digit.Hooks.useStore.getInitData();
  const { stateInfo } = storeData || {};

  // --------------------------------------------------
  // KEYCLOAK AUTHENTICATION
  // --------------------------------------------------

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

  const userType = (userDetails?.info?.type || keycloak?.idTokenParsed?.type || keycloak?.tokenParsed?.type || "").toUpperCase();

  const isEmployee = userType === "EMPLOYEE" || pathname.split("/").includes("employee");

  const CITIZEN = userType ? userType === "CITIZEN" : !isEmployee;

  const sessionReady = keycloakAuthenticated && !userLoading && !!userDetails?.info;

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

  // --------------------------------------------------
  // SCROLL TO TOP ON NAVIGATION
  // --------------------------------------------------

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "smooth",
    });
  }, [pathname]);

  // --------------------------------------------------
  // COMMON PROPS
  // --------------------------------------------------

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
  // USER INITIALIZATION ERROR
  // --------------------------------------------------

  const renderUserInitialization = () => {
    if (userError) {
      return (
        <div style={{ padding: 20, textAlign: "center" }}>
          <p>Unable to initialize your session.</p>

          <button type="button" className="submit-bar fit" onClick={fetchUser}>
            Retry
          </button>
        </div>
      );
    }

    return <Loader page={true} />;
  };

  // --------------------------------------------------
  // PROTECTED ROUTE HANDLING
  // --------------------------------------------------

  const renderProtectedApp = (appType) => {
    // Allow employee login page to render without authentication.
    if (!keycloakAuthenticated) {
      if (appType === "employee") {
        return <EmployeeApp {...commonProps} />;
      }
    }

    // Wait until application user details are initialized.
    if (userLoading || !sessionReady) {
      return renderUserInitialization();
    }

    // Prevent users from accessing the wrong application.
    if (appType === "employee" && userType === "CITIZEN") {
      return <Navigate to="/digit-ui/citizen" replace />;
    }

    if (appType === "citizen" && userType === "EMPLOYEE") {
      return <Navigate to="/digit-ui/employee" replace />;
    }

    return appType === "employee" ? <EmployeeApp {...commonProps} /> : <CitizenApp {...commonProps} />;
  };

  // --------------------------------------------------
  // ROUTES
  // --------------------------------------------------

  return (
    <AccessibilityProvider>
      <Routes>
        {/* Employee application */}
        <Route path="/digit-ui/employee/*" element={renderProtectedApp("employee")} />

        {/* Public landing pages */}
        <Route path="/digit-ui/home" element={<LandingPage {...commonProps} />} />

        <Route path="/digit-ui/user/login" element={<Login />} />

        <Route path="/digit-ui/home/about" element={<About {...commonProps} />} />

        <Route path="/digit-ui/home/contact" element={<ContactUs {...commonProps} />} />

        <Route path="/digit-ui/home/privacy-policy" element={<PrivacyPolicy {...commonProps} />} />

        <Route path="/digit-ui/home/user-guide" element={<UserGuide {...commonProps} />} />

        <Route path="/digit-ui/home/training" element={<UserGuide {...commonProps} />} />

        {/* Keycloak callback */}
        <Route
          path="/digit-ui/citizen/home"
          element={
            <KeycloakCallback
              keycloakAuthenticated={keycloakAuthenticated}
              userLoading={userLoading}
              sessionReady={sessionReady}
              userType={userType}
              renderUserInitialization={renderUserInitialization}
            />
          }
        />

        {/* Citizen public pages */}
        <Route path="/digit-ui/citizen/about" element={<About {...commonProps} />} />

        <Route path="/digit-ui/citizen/contact" element={<ContactUs {...commonProps} />} />

        <Route path="/digit-ui/citizen/privacy-policy" element={<PrivacyPolicy {...commonProps} />} />

        <Route path="/digit-ui/citizen/user-guide" element={<UserGuide {...commonProps} />} />

        <Route path="/digit-ui/citizen/training" element={<UserGuide {...commonProps} />} />

        {/* Citizen public registration */}
        <Route
          path="/digit-ui/citizen/register/*"
          element={<Register stateCode={stateCode} />}
        />

        {/* Citizen application */}
        <Route path="/digit-ui/citizen/*" element={renderProtectedApp("citizen")} />

        {/* Access denied */}
        <Route path="/digit-ui/access-denied" element={<AccessDenied />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/digit-ui/home" replace />} />
      </Routes>
    </AccessibilityProvider>
  );
};

export default DigitApp;
