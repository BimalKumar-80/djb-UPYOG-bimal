import React from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import KeyNote from "./KeyNote";
import { ArrowForward } from "./svgindex";

/* One record of a citizen: a connection, an application, a booking, a complaint, a bill or a payment.
   tone colours the status: positive, negative or pending */
const RecordCard = ({ Icon, accent, type, title, status, tone = "neutral", details = [], amountLabel, amount, link, linkState, linkLabel, children }) => (
  <article className="record-card">
    <div className="record-card__head">
      <span className={`record-card__icon ${accent ? `record-card__icon--${accent}` : ""}`} aria-hidden="true">
        {Icon}
      </span>
      <div className="record-card__name">
        {type && <p className="record-card__type">{type}</p>}
        <h2 className="record-card__title">{title}</h2>
      </div>
    </div>

    <div className="record-card__details">
      {status && <p className={`record-card__status record-card__status--${tone}`}>{status}</p>}
      {details.filter(Boolean).map(({ label, value, privacy }) => (
        <KeyNote key={label} keyValue={label} note={value} privacy={privacy} />
      ))}
    </div>

    {amount && (
      <p className="record-card__amount">
        {amountLabel}
        <strong>{amount}</strong>
      </p>
    )}

    <div className="record-card__foot">
      {link && (
        <Link className="record-card__link" to={link} state={linkState}>
          {linkLabel}
          <ArrowForward />
        </Link>
      )}
      {children}
    </div>
  </article>
);

RecordCard.propTypes = {
  Icon: PropTypes.node,
  accent: PropTypes.string,
  type: PropTypes.string,
  title: PropTypes.string,
  status: PropTypes.string,
  tone: PropTypes.oneOf(["neutral", "pending", "positive", "negative"]),
  details: PropTypes.array,
  amountLabel: PropTypes.string,
  amount: PropTypes.string,
  link: PropTypes.string,
  linkState: PropTypes.object,
  linkLabel: PropTypes.string,
  children: PropTypes.node,
};

export default RecordCard;
