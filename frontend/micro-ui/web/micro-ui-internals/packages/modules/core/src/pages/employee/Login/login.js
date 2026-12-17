import React, { useEffect, useState } from "react";

const Login = () => {
  const [error, setError] = useState(null);

  useEffect(() => {
    const initiateLogin = async () => {
      try {
        const keycloak = window.keycloak;

        if (!keycloak) {
          throw new Error("Keycloak is not initialized.");
        }

        // Already authenticated: let App.js initialize the user.
        if (keycloak.authenticated) {
          return;
        }

        // Open Keycloak login page.
        await keycloak.login({
          redirectUri:
            window.location.origin + "/digit-ui/citizen/home",
        });

      } catch (err) {
        console.error("Keycloak login failed:", err);
        setError(err.message || "Unable to initiate login.");
      }
    };

    initiateLogin();
  }, []);

  if (error) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20, textAlign: "center" }}>
      <p>Redirecting to login...</p>
    </div>
  );
};

export default Login;