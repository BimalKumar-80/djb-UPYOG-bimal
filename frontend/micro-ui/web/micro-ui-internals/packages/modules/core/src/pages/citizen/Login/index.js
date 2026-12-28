import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { initKeycloak } from "../../../auth/keyCloak";

// Helper to set user details in localStorage
const setUserDetail = (userObject, userType) => {
  const locale = JSON.parse(sessionStorage.getItem("Digit.locale"))?.value || "en_IN";

  const prefix = userType === "CITIZEN" ? "Citizen" : "Employee";

  localStorage.setItem(`${prefix}.tenant-id`, userObject?.tenantId);
  localStorage.setItem("tenant-id", userObject?.tenantId);
  localStorage.setItem("citizen.userRequestObject", JSON.stringify(userObject));
  localStorage.setItem("locale", locale);
  localStorage.setItem(`${prefix}.locale`, locale);
  // localStorage.setItem("token", token);
  // localStorage.setItem(`${prefix}.token`, token);
  localStorage.setItem("user-info", JSON.stringify(userObject));
  localStorage.setItem(`${prefix}.user-info`, JSON.stringify(userObject));
};

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);

  // Step 2: Fetch user details
  useEffect(() => {
    const loadUser = async () => {
      try {
        const kc = await initKeycloak();

        if (!kc) {
          throw new Error("Keycloak is unavailable on this page.");
        }

        if (!kc.authenticated) {
          kc.login({
            redirectUri: window.location.origin + "/digit-ui/user/login",
          });
          return;
        }

        // Single API call: Fetch user details using fetchUserDetails
        const userDetailsResponse = await await Digit.UserService.fetchUserDetails(kc);

        // Extract user info from API response
        const userInfoFromFirstCall = userDetailsResponse?.user || userDetailsResponse?.UserRequest || userDetailsResponse || {};

        // 🔄 Second Call: Fetch full user object with roles and tenantId (similar to employee login)
        const tenantId = userInfoFromFirstCall?.tenantId || Digit.ULBService.getStateId();
        const response = await axios.post(
          "/user/_search",
          {
            tenantId,
            uuid: [userInfoFromFirstCall.uuid || kc.tokenParsed?.sub],
            pageSize: "100",
            RequestInfo: {
              apiId: "Rainmaker",
              authToken: kc.token,
              userInfo: userInfoFromFirstCall,
              msgId: `${Date.now()}|en_IN`,
            },
          },
          {
            headers: { Authorization: `Bearer ${kc.token}` },
          }
        );

        const finalUser = response?.data?.user?.[0] || userInfoFromFirstCall;

        setUser({
          info: finalUser,
        });
      } catch (err) {
        console.error("User details fetch failed:", err);
        setError("Failed to load user details");
      }
    };

    loadUser();
  }, []);

  // Step 3: Setup Digit session & redirect based on user type
  useEffect(() => {
    if (!user?.info) return;

    try {
      Digit.UserService.setUser(user);
      Digit.UserService.setType("CITIZEN");

      const tenantId = user.info.tenantId || Digit.ULBService.getCurrentTenantId();

      if (user.info.roles?.length) {
        user.info.roles = user.info.roles.filter((r) => r.tenantId === tenantId);
      }

      setUserDetail(user.info, user.info.type);

      // Redirect based on user type from API response
      const userType = (user.info.type || "").toUpperCase();
      let redirectPath = userType === "CITIZEN" ? "/digit-ui/citizen" : "/digit-ui/employee";

      // Override with location.state.from (passed by vendor/module login redirects)
      if (location?.state?.from) {
        redirectPath = location.state.from;
      }
      // Override with "from" query param if present (fallback)
      else if (window.location.href.includes("from=")) {
        redirectPath = decodeURIComponent(window.location.href.split("from=")[1]) || redirectPath;
      }

      // National Admin override
      if (user.info.roles?.length && user.info.roles.every((r) => r.code === "NATADMIN")) {
        redirectPath = "/digit-ui/employee/dss/landing/NURT_DASHBOARD";
      }

      // State Admin override
      if (user.info.roles?.length && user.info.roles.every((r) => r.code === "STADMIN")) {
        redirectPath = "/digit-ui/employee/dss/landing/home";
      }

      navigate(redirectPath);
    } catch (err) {
      console.error("Citizen session setup failed:", err);
      setError("Failed to setup user session");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, history]);

  if (error) {
    return (
      <div style={{ padding: 20, textAlign: "center", color: "red" }}>
        <p>{error}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <p>Loading user details...</p>
      </div>
    );
  }

  return null;
};

export default Login;
