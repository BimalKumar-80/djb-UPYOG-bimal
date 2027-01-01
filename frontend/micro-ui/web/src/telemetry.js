/**
 * Loads the usage statistics tool named in globalConfigs. Nothing is loaded when TELEMETRY_PROVIDER is not set.
 *
 *   TELEMETRY_PROVIDER  "egov"    script of core-services/egov-telemetry/telemetry-client
 *                       "matomo"  needs MATOMO_URL (for example "/matomo/") and MATOMO_SITE_ID as well
 */
const SECRET_PARAMETERS =
  /([?&#;](?:code|session_state|id_token|access_token|refresh_token|token|authToken|auth-token|password|otp|client_secret)=)[^&#;]*/gi;

const getConfig = (key) => window.globalConfigs?.getConfig?.(key);

const loadScript = (src) => {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  document.head.appendChild(script);
};

const withoutSecrets = (url) => url.replace(SECRET_PARAMETERS, "$1removed");

const getUserId = () => {
  try {
    return JSON.parse(window.localStorage.getItem("user-info"))?.uuid;
  } catch (e) {
    return undefined;
  }
};

// The pages change without loading again, so Matomo is told about each new address
const onPageChange = (callback) => {
  ["pushState", "replaceState"].forEach((name) => {
    const original = window.history[name];
    window.history[name] = function () {
      const result = original.apply(this, arguments);
      setTimeout(callback);
      return result;
    };
  });
  window.addEventListener("popstate", () => setTimeout(callback));
};

const startEgov = () => loadScript(`${import.meta.env.BASE_URL}telemetry/egov-telemetry.js`);

const startMatomo = () => {
  const url = getConfig("MATOMO_URL");
  const siteId = getConfig("MATOMO_SITE_ID");
  if (!url || !siteId) {
    console.warn("MATOMO_URL or MATOMO_SITE_ID is missing in globalConfigs");
    return;
  }
  const server = url.replace(/\/*$/, "/");
  const queue = (window._paq = window._paq || []);
  let referrer = withoutSecrets(document.referrer);
  let lastPage;

  const trackPage = () => {
    const page = withoutSecrets(window.location.href);
    if (page === lastPage) return;
    const userId = getUserId();
    window._paq.push(userId ? ["setUserId", userId] : ["resetUserId"]);
    window._paq.push(["setReferrerUrl", referrer]);
    window._paq.push(["setCustomUrl", page]);
    window._paq.push(["setDocumentTitle", document.title]);
    window._paq.push(["trackPageView"]);
    referrer = lastPage = page;
  };

  queue.push(["disableCookies"]);
  queue.push(["setTrackerUrl", `${server}matomo.php`]);
  queue.push(["setSiteId", String(siteId)]);
  queue.push(["enableHeartBeatTimer"]);
  trackPage();
  onPageChange(trackPage);
  loadScript(`${server}matomo.js`);
};

const providers = { egov: startEgov, matomo: startMatomo };

export const startTelemetry = () => {
  try {
    providers[getConfig("TELEMETRY_PROVIDER")]?.();
  } catch (e) {
    console.warn("Usage statistics could not be started", e);
  }
};
