import React from "react";
import { Link } from "react-router-dom";
import { ArrowForward } from "./svgindex";

// These modules are served outside this application, so they need a full page load
const EXTERNAL_MODULES = ["BIRTH", "DEATH", "FIRENOC"];

const CitizenHomeCard = ({ header, links = [], Info, isInfo = false, styles }) => (
  <div className="CitizenHomeCard" style={styles || {}}>
    <h2 className="CitizenHomeCard__title">{header}</h2>

    <div className="links">
      {links.map(({ link, state, i18nKey, description, Icon, parentModule }, i) => {
        const content = (
          <React.Fragment>
            {Icon && <span className="citizen-service-card__icon">{Icon}</span>}
            <span className="citizen-service-card__content">
              <span className="citizen-service-card__label">{i18nKey}</span>
              {description && <span className="citizen-service-card__description">{description}</span>}
            </span>
            <ArrowForward className="citizen-service-card__arrow" />
          </React.Fragment>
        );

        return EXTERNAL_MODULES.includes(parentModule?.toUpperCase()) ? (
          <a key={i} className="citizen-service-card" href={link}>
            {content}
          </a>
        ) : (
          <Link key={i} className="citizen-service-card" to={link} state={state}>
            {content}
          </Link>
        );
      })}
    </div>

    {isInfo && Info ? (
      <div className="bottomInfo">
        <Info />
      </div>
    ) : null}
  </div>
);

export default CitizenHomeCard;
