// import React from 'react';
// import { createRoot } from 'react-dom/client';
// import { initLibraries } from "@djb25/digit-ui-libraries";
// import { initKeycloak } from "@djb25/digit-ui-module-core";
// /* if you want to run the css locally, then you have to add import "@djb25/upyog-css/src/index.scss" and comment out the import "@djb25/upyog-css/index.css"
// If you want the npm published css to run here, then you have to add   import "@djb25/upyog-css/index.css" and comment out the import "@djb25/upyog-css/src/index.scss" */
// import "@djb25/upyog-css/src/index.scss";
// import "./styles/employee-module-cards.scss";
// // import "@djb25/upyog-css/index.css";
// import App from './App';

// initLibraries().then(async () => {
//   const kc = await initKeycloak();
//   window.keycloak = kc;
// }).then(()=>{
//   console.log("[Keycloak] Initialization completed:", {
//   authenticated: _kc.authenticated,
//   token: !!_kc.token,
// })
// });

// const user = window.Digit.SessionStorage.get("User");

// if (!user || !user.access_token || !user.info) {
//   // login detection

//   const parseValue = (value) => {
//     try {
//       return JSON.parse(value);
//     } catch (e) {
//       return value;
//     }
//   };

//   const getFromStorage = (key) => {
//     const value = window.localStorage.getItem(key);
//     return value && value !== "undefined" ? parseValue(value) : null;
//   };

//   const token = getFromStorage("token");

//   const citizenToken = getFromStorage("Citizen.token");
//   const citizenInfo = getFromStorage("Citizen.user-info");
//   const citizenTenantId = getFromStorage("Citizen.tenant-id");

//   const employeeToken = getFromStorage("Employee.token");
//   const employeeInfo = getFromStorage("Employee.user-info");
//   const employeeTenantId = getFromStorage("Employee.tenant-id");

//   const userType = token === citizenToken ? "citizen" : "employee";
//   window.Digit.SessionStorage.set("user_type", userType);
//   window.Digit.SessionStorage.set("userType", userType);

//   const getUserDetails = (access_token, info) => ({ token: access_token, access_token, info })

//   const userDetails = userType === "citizen" ? getUserDetails(citizenToken, citizenInfo) : getUserDetails(employeeToken, employeeInfo)

//   window.Digit.SessionStorage.set("User", userDetails);
//   window.Digit.SessionStorage.set("Citizen.tenantId", citizenTenantId);
//   window.Digit.SessionStorage.set("Employee.tenantId", employeeTenantId);
// }

// // ✅ React 18+ root API
// const root = createRoot(document.getElementById('root'));

// root.render(
//   <React.StrictMode>
//     <App />
//   </React.StrictMode>
// );

import React from "react";
import { createRoot } from "react-dom/client";
import { initLibraries } from "@djb25/digit-ui-libraries";
import { initKeycloak } from "@djb25/digit-ui-module-core";

import "@djb25/upyog-css/src/index.scss";

import App from "./App";
import { startTelemetry } from "./telemetry";

startTelemetry();

// Restore the existing UPYOG session
const restoreUserSession = () => {
  const user = window.Digit.SessionStorage.get("User");

  if (!user || !user.access_token || !user.info) {
    const parseValue = (value) => {
      try {
        return JSON.parse(value);
      } catch (e) {
        return value;
      }
    };

    const getFromStorage = (key) => {
      const value = window.localStorage.getItem(key);
      return value && value !== "undefined" ? parseValue(value) : null;
    };

    const token = getFromStorage("token");

    const citizenToken = getFromStorage("Citizen.token");
    const citizenInfo = getFromStorage("Citizen.user-info");
    const citizenTenantId = getFromStorage("Citizen.tenant-id");

    const employeeToken = getFromStorage("Employee.token");
    const employeeInfo = getFromStorage("Employee.user-info");
    const employeeTenantId = getFromStorage("Employee.tenant-id");

    const userType = token === citizenToken ? "citizen" : "employee";

    window.Digit.SessionStorage.set("user_type", userType);
    window.Digit.SessionStorage.set("userType", userType);

    const getUserDetails = (access_token, info) => ({
      token: access_token,
      access_token,
      info,
    });

    const userDetails =
      userType === "citizen" ? getUserDetails(citizenToken, citizenInfo) : getUserDetails(employeeToken, employeeInfo);

    window.Digit.SessionStorage.set("User", userDetails);
    window.Digit.SessionStorage.set("Citizen.tenantId", citizenTenantId);
    window.Digit.SessionStorage.set("Employee.tenantId", employeeTenantId);
  }
};

// Render application
const renderApp = () => {
  const root = createRoot(document.getElementById("root"));

  root.render(<App />);
};

// Application bootstrap
const bootstrapApp = async () => {
  // Redirect the bare origin or base path before Keycloak initializes; its SSO check can
  // otherwise send `/` or `/digit-ui/` through the login callback before React routes mount.
  if (
    window.location.pathname === "/" ||
    window.location.pathname === "/digit-ui" ||
    window.location.pathname === "/digit-ui/"
  ) {
    window.location.replace("/digit-ui/home");
    return;
  }

  try {
    await initLibraries();

    // Restore session after Digit libraries are available
    restoreUserSession();
    const kc = await initKeycloak();
    window.keycloak = kc;
  } catch (error) {
    console.error("[App] Bootstrap error:", error);
  }

  // Render application after initialization attempts
  renderApp();
};

bootstrapApp();
