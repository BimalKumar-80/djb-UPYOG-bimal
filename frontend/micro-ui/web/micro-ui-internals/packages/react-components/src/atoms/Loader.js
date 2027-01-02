import React from "react";
import PropTypes from "prop-types";
import Skeleton from "./Skeleton";
import { DJB_LOGO } from "./brandLogo";

export const Loader = ({ page = false, type, rows }) => {
  if (type) return <Skeleton type={type} rows={rows} />;

  return (
    <div className={`${page ? "page" : "module"}-loader`} role="status" aria-label="Loading">
      <span className="loader-mark">
        <span className="loader-coin">
          <span className="loader-edge" />
          <img className="loader-face" src={DJB_LOGO} alt="" />
          <img className="loader-face loader-face--back" src={DJB_LOGO} alt="" />
        </span>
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
