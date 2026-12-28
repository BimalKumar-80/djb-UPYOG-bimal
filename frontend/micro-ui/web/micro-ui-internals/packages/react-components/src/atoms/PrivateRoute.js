import React from "react";
import { Navigate, useLocation } from "react-router-dom";

const PrivateRoute = ({ children }) => {
  const kc = window.keycloak;
  const location = useLocation();

  const userInfo = Digit.SessionStorage.get("User");
  const userType = userInfo?.info?.type?.toLowerCase();

  const currentPath = location.pathname.toLowerCase();

  const isEmployeeRoute = currentPath.includes("/employee");
  const isCitizenRoute = currentPath.includes("/citizen");

  const getLoginRedirectionLink = () => {
    return "/digit-ui/user/login";
  };

  // Check authentication
  if (!userInfo || kc?.authenticated !== true) {
    return (
      <Navigate
        to={getLoginRedirectionLink()}
        state={{
          from: location.pathname + location.search,
        }}
        replace
      />
    );
  }

  // Prevent cross-portal access
  const isUnauthorized =
    (isEmployeeRoute && userType === "citizen") ||
    (isCitizenRoute && userType === "employee");

  if (isUnauthorized) {
    return <Navigate to="/digit-ui/access-denied" replace />;
  }

  return children;
};

export default PrivateRoute;