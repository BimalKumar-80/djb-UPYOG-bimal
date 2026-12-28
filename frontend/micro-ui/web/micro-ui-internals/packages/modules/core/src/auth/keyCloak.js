import Keycloak from "keycloak-js";

let _kc;
let _kcInitPromise;

const NO_KEYCLOAK_EXACT_PATHS = ["/", "/digit-ui/"];
const NO_KEYCLOAK_PREFIX_PATHS = ["/digit-ui/home", "/digit-ui/citizen/register"];

const requiresNoKeycloak = (path) => {
  return (
    NO_KEYCLOAK_EXACT_PATHS.includes(path) ||
    NO_KEYCLOAK_PREFIX_PATHS.some((p) => {
      return path === p || path.startsWith(p + "/");
    })
  );
};

export const initKeycloak = async () => {
  if (_kcInitPromise) return _kcInitPromise;

  const path = window.location.pathname;
  const hasLoginRequiredError = window.location.hash.includes("error=login_required");

  // Skip Keycloak entirely ONLY for landing pages (/digit-ui/home/*)
  if (requiresNoKeycloak(path)) {
    return null;
  }
  
  if (!hasLoginRequiredError && path === "/digit-ui/user/login") {
    // Preserve the original destination on the Keycloak callback route.
    if (!sessionStorage.getItem("post_keycloak_redirect")) {
      sessionStorage.setItem("post_keycloak_redirect", "/digit-ui/employee");
    }
  } else if (
    !hasLoginRequiredError &&
    !path.includes("/digit-ui/citizen/home") &&
    !path.includes("/digit-ui/user/login") &&
    (path.includes("/digit-ui/employee") || path.includes("/digit-ui/citizen"))
  ) {
    sessionStorage.setItem("post_keycloak_redirect", window.location.pathname + window.location.search);
  }

  // Get Portal URL dynamically from global config
  const portalUrl = globalConfigs.getConfig("PORTAL_URL");

  _kcInitPromise = (async () => {
    const keycloak = new Keycloak({
      url: `${portalUrl}/keycloak`,
      realm: "DL",
      clientId: "upyog",
    });

    try {
      await keycloak.init({
        // The login route must start an interactive flow. `check-sso` uses
        // prompt=none and can bounce back to this route repeatedly when the
        // browser or Keycloak cannot complete the silent check.
        onLoad: path === "/digit-ui/user/login" ? "login-required" : "check-sso",
        pkceMethod: "S256",
        checkLoginIframe: false,
        redirectUri: `${window.location.origin}/digit-ui/user/login`,
      });
      _kc = keycloak;
      window.keycloak = keycloak;
      return keycloak;
    } catch (err) {
      _kcInitPromise = null;
      console.error("Keycloak init failed", err);
      throw err;
    } finally {
      if (window.location.hash.includes("error=login_required")) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    }
  })();

  return _kcInitPromise;
};

export const getKeycloak = () => _kc;
