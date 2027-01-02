import React from "react";
import PropTypes from "prop-types";
import { BillsIcon } from "./svgindex";

/* Shown in place of a list that has nothing in it */
const EmptyState = ({ title, text, children }) => (
  <div className="empty-state" role="status">
    <span className="empty-state__icon" aria-hidden="true">
      <BillsIcon />
    </span>
    <p className="empty-state__title">{title}</p>
    {text && <p className="empty-state__text">{text}</p>}
    {children && <div className="empty-state__action">{children}</div>}
  </div>
);

EmptyState.propTypes = {
  title: PropTypes.node.isRequired,
  text: PropTypes.node,
  children: PropTypes.node,
};

export default EmptyState;
