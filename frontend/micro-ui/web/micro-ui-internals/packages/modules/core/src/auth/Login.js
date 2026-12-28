import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { initKeycloak } from "./keyCloak";

const Login = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const loginStarted = useRef(false);

  useEffect(() => {
    if (loginStarted.current) return;
    loginStarted.current = true;

    const initiateLogin = async () => {
      try {
        const keycloak = await initKeycloak();

        if (!keycloak) {
          throw new Error("Keycloak is not initialized.");
        }

        if (keycloak.authenticated) {
          const savedRedirect = sessionStorage.getItem("post_keycloak_redirect");
          const isAppRoute = /^\/digit-ui\/(citizen|employee)(\/|\?|$)/.test(savedRedirect || "");
          const userType = (keycloak.tokenParsed?.type || keycloak.idTokenParsed?.type || "").toUpperCase();
          const redirectPath = isAppRoute
            ? savedRedirect
            : userType === "CITIZEN"
              ? "/digit-ui/citizen"
              : "/digit-ui/employee";

          sessionStorage.removeItem("post_keycloak_redirect");
          navigate(redirectPath, { replace: true });
          return;
        }

        // Use the URI registered in Keycloak; this route handles the callback.
        await keycloak.login({
          redirectUri: `${window.location.origin}/digit-ui/user/login`,
        });
      } catch (err) {
        loginStarted.current = false;
        console.error("Keycloak login failed:", err);
        setError(err.message || "Unable to initiate login.");
      }
    };

    initiateLogin();
  }, [navigate]);

  if (error) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <p>{t(error)}</p>
        <button onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20, textAlign: "center" }}>
      <p>{t("Redirecting to login...")}</p>
    </div>
  );
};

export default Login;
