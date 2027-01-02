import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";

import { AppModules } from "../../components/AppModules";
import ErrorBoundary from "../../components/ErrorBoundaries";
import AppFooter from "../../components/AppFooter";
import TopBarSideBar from "../../components/TopBarSideBar";

import ChangePassword from "./ChangePassword";
import ForgotPassword from "./ForgotPassword";
import LanguageSelection from "./LanguageSelection";

import UserProfile from "../citizen/Home/UserProfile";
import ErrorComponent from "../../components/ErrorComponent";

import { PrivateRoute } from "@djb25/digit-ui-react-components";

const userScreensExempted = ["user/profile", "user/error"];

const EmployeeApp = ({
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
  initData,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const { t } = useTranslation();

  const showLanguageChange = location.pathname.includes("language-selection");

  const isUserProfile = userScreensExempted.some((url) => location.pathname.includes(url));

  useEffect(() => {
    Digit.UserService.setType("employee");

    const userType = userDetails?.info?.type?.toUpperCase();

    if (userType === "CITIZEN" && !location.pathname.includes("/vendor/")) {
      navigate("/digit-ui/citizen", { replace: true });
    }
  }, [userDetails, navigate, location.pathname]);

  const commonProps = {
    t,
    stateInfo,
    userDetails,
    CITIZEN,
    cityDetails,
    mobileView,
    handleUserDropdownSelection,
    logoUrl,
  };

  const goToHome = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      const homePath = Digit.UserService.getType() === "employee" ? "/digit-ui/employee" : "/digit-ui/citizen";

      window.location.href = homePath;
    }
  };

  return (
    <div className="employee">
      <Routes>
        {/* Employee user routes */}
        <Route
          path="user/*"
          element={
            <>
              {isUserProfile && <TopBarSideBar {...commonProps} showSidebar={true} showLanguageChange={!showLanguageChange} />}

              <div
                className={isUserProfile ? "main" : "loginContainer"}
                style={
                  isUserProfile
                    ? { padding: 0, paddingTop: "72px" }
                    : {
                        "--banner-url": `url(${stateInfo?.bannerUrl})`,
                        padding: "0px",
                      }
                }
              >
                <div className="employee-app-wrapper">
                  <div className="ground-container employee-app-container form-container" style={{ width: "100%" }}>
                    <div className="login">
                      <Routes>
                        <Route path="forgot-password" element={<ForgotPassword />} />

                        <Route path="change-password" element={<ChangePassword />} />

                        <Route
                          path="profile"
                          element={
                            <PrivateRoute>
                              <UserProfile stateCode={stateCode} userType="employee" cityDetails={cityDetails} />
                            </PrivateRoute>
                          }
                        />

                        <Route path="error" element={<ErrorComponent initData={initData} goToHome={() => navigate("/digit-ui/employee")} />} />

                        <Route path="language-selection" element={<LanguageSelection />} />

                        {/* User routes fallback */}
                        {/* <Route path="*" element={<Navigate to="/digit-ui/employee/user/language-selection" replace />} /> */}
                      </Routes>
                    </div>
                  </div>
                </div>
              </div>
            </>
          }
        />

        {/* Employee application routes */}
        <Route
          path="*"
          element={
            <>
              <TopBarSideBar {...commonProps} modules={modules} />

              <div className={`main ${DSO ? "m-auto" : ""}`}>
                <div className="employee-app-wrapper">
                  <ErrorBoundary initData={initData} goToHome={goToHome}>
                    <AppModules stateCode={stateCode} userType="employee" modules={modules} appTenants={appTenants} />
                  </ErrorBoundary>
                </div>

                <AppFooter />
              </div>
            </>
          }
        />
      </Routes>
    </div>
  );
};

export default EmployeeApp;
