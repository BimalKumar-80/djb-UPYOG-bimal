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

const isQuotaExceededError = (err) =>
  err?.name === "QuotaExceededError" ||
  err?.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
  err?.code === 22 ||
  err?.code === 1014;

const freeLocalStorageSpace = () => {
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("Digit.locale") || k.startsWith("kc-callback-") || k.startsWith("Digit.MDMS"))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    // If no known cache keys were found, clear everything except core auth/locale state.
    if (keysToRemove.length === 0) {
      const preserve = new Set(["Digit.User", "Digit.userType", "user-info", "Citizen.user-info", "Employee.user-info", "tenant-id", "locale"]);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && !preserve.has(k)) {
          localStorage.removeItem(k);
        }
      }
    }
  } catch (e) {
    console.warn("Failed to free localStorage space:", e);
  }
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
    const createKeycloak = () =>
      new Keycloak({
        url: `${portalUrl}/keycloak`,
        realm: "DL",
        clientId: "local-upyog",
      });

    let keycloak = createKeycloak();

    const initOptions = {
      // The login route must start an interactive flow. `check-sso` uses
      // prompt=none and can bounce back to this route repeatedly when the
      // browser or Keycloak cannot complete the silent check.
      onLoad: path === "/digit-ui/user/login" ? "login-required" : "check-sso",
      pkceMethod: "S256",
      checkLoginIframe: false,
      redirectUri: `${window.location.origin}/digit-ui/user/login`,
    };

    try {
      try {
        await keycloak.init(initOptions);
      } catch (initErr) {
        if (!isQuotaExceededError(initErr)) throw initErr;
        console.warn("localStorage quota exceeded during Keycloak init; clearing cached entries and retrying");
        freeLocalStorageSpace();
        keycloak = createKeycloak();
        await keycloak.init(initOptions);
      }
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
