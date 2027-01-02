import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import Skeleton from "./Skeleton";
import { DJB_LOGO } from "./brandLogo";

/* The logo is a lens, domed on both sides. Each dome is cut into thin slices, every one smaller and further out */
const SLICE_COUNT = 12;
const DOME_HEIGHT = 0.16;
const getDome = (turn) =>
  Array.from({ length: SLICE_COUNT }, (_, index) => {
    const radius = 1 - index / SLICE_COUNT;
    return {
      clipPath: `circle(${(50 * radius).toFixed(1)}%)`,
      transform: `${turn} translateZ(${(0.005 + DOME_HEIGHT * (1 - radius * radius)).toFixed(3)}em)`,
    };
  });
const SLICES = [...getDome("rotateY(0deg)"), ...getDome("rotateY(180deg)")];

export const Loader = ({ page = false, type, rows }) => {
  const { t } = useTranslation();
  if (type) return <Skeleton type={type} rows={rows} />;

  return (
    <div className={`${page ? "page" : "module"}-loader`} role="status" aria-label={t("CS_COMMON_LOADING", "Loading")}>
      <span className="loader-mark" style={{ "--loader-logo": `url("${DJB_LOGO}")` }}>
        <span className="loader-lens">
          {SLICES.map((slice) => (
            <span key={slice.transform} className="loader-face" style={slice} />
          ))}
        </span>
        <span className="loader-light" />
      </span>
      {page && <span className="loader-name">{document.title.split("|")[0].trim()}</span>}
    </div>
  );
};

Loader.propTypes = {
  /**
   * Is this a page or a module?
   */
  page: PropTypes.bool,
  /**
   * Shape of the content to come. Without it a spinner is shown.
   */
  type: PropTypes.oneOf(["table", "list", "cards", "details", "page"]),
  rows: PropTypes.number,
};
