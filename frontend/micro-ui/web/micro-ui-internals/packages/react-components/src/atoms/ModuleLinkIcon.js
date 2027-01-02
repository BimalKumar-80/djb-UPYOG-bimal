import React from "react";

/*
 * Icon for a module menu link that has no icon of its own.
 * The link address decides the icon, not the label, so it is the same in every language.
 * The first match wins: the more specific actions come before the general ones.
 */
const LINK_ICONS = [
  { match: /live-tracking|track/, paths: ["M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21z", "M9.5 9.5l2 2 3.5-3.5"] },
  { match: /schedule|calendar|slot/, paths: ["M4 6h16v14H4z", "M4 10h16", "M8 3v4", "M16 3v4", "M12 13v3l2 1"] },
  { match: /filling|map|location|boundary/, paths: ["M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21z", "M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"] },
  { match: /fixed-point\/inbox|emergency/, paths: ["M12 3l9.5 17h-19z", "M12 10v4", "M12 17h.01"] },
  { match: /fixed-point/, paths: ["M12 3l9.5 17h-19z", "M12 10v6", "M9 13h6"] },
  { match: /vehicle|fstp-inbox/, paths: ["M2 6h12v10H2z", "M14 10h4l4 3v3h-8z", "M6.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", "M17.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"] },
  { match: /inbox/, paths: ["M3 13l3-8h12l3 8v6H3z", "M3 13h5l1.5 3h5L16 13h5"] },
  { match: /meter/, paths: ["M4 18a9 9 0 1 1 16 0", "M12 14l4-4", "M12 15h.01"] },
  { match: /calculation|calculator/, paths: ["M6 3h12v18H6z", "M9 7h6", "M9 12h.01", "M12 12h.01", "M15 12h.01", "M9 16h.01", "M12 16h.01", "M15 16h.01"] },
  { match: /inspection|verification|zro|approv/, paths: ["M6 5h12v16H6z", "M9 3h6v4H9z", "M9 14l2 2 4-4"] },
  { match: /disconnect/, paths: ["M9 15l-2 2a3.5 3.5 0 0 1-5-5l2-2", "M15 9l2-2a3.5 3.5 0 0 1 5 5l-2 2", "M4 4l16 16"] },
  { match: /restoration|reconnect|renew/, paths: ["M20 11a8 8 0 0 0-14.5-3.5L3 10", "M3 5v5h5", "M4 13a8 8 0 0 0 14.5 3.5L21 14", "M21 19v-5h-5"] },
  { match: /mutation|transfer/, paths: ["M4 8h15", "M15 4l4 4-4 4", "M20 16H5", "M9 12l-4 4 4 4"] },
  { match: /search|my-bookings|my-application/, paths: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "M21 21l-5-5"] },
  { match: /assign|user|employee-list|registry/, paths: ["M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1", "M17 8h5", "M19.5 5.5v5"] },
  { match: /bill|payment|receipt|challan|demand/, paths: ["M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z", "M9 8h6", "M9 12h6"] },
  { match: /report|dashboard|analytics|dss/, paths: ["M4 20h16", "M7 16v-5", "M12 16V6", "M17 16v-8"] },
  { match: /operations|setting|config/, paths: ["M4 7h10", "M18 7h2", "M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", "M4 17h2", "M10 17h10", "M8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"] },
  { match: /create|new|add|apply|request-service|form-fill|info/, paths: ["M6 3h8l5 5v13H6z", "M14 3v5h5", "M12 12v6", "M9 15h6"] },
];

/* The module name is part of every address, so only what follows it is used for the match */
const getActionPath = (link) => String(link || "").toLowerCase().replace(/^.*?\/(employee|citizen)\/[^/?]+/, "");

const ModuleLinkIcon = ({ link, fallback = null }) => {
  const actionPath = getActionPath(link);
  const icon = LINK_ICONS.find(({ match }) => match.test(actionPath));

  if (!icon) return fallback;

  return (
    <svg
      className="module-link-icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icon.paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
};

export default ModuleLinkIcon;
