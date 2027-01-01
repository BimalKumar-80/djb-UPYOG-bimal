/**
 * Loads the telemetry script only when TELEMETRY_ENABLED is true in globalConfigs.
 * The script is built in core-services/egov-telemetry/telemetry-client.
 */
export const startTelemetry = () => {
  if (window.globalConfigs?.getConfig?.("TELEMETRY_ENABLED") !== true) return;

  const script = document.createElement("script");
  script.src = `${import.meta.env.BASE_URL}telemetry/egov-telemetry.js`;
  script.async = true;
  document.head.appendChild(script);
};
