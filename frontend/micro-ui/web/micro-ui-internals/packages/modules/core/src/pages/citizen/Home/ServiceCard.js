import React from "react";
import { ArrowForward } from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { favouriteButtonId } from "./useFavourites";

/* One service on the home page. Without onToggleFavourite the card has no star */
const ServiceCard = ({ id, name, description, Icon, onClick, isHighlighted, isFavourite, onToggleFavourite }) => {
  const { t } = useTranslation();
  const favouriteLabel = isFavourite
    ? t("CS_HOME_REMOVE_FAVOURITE", "Remove from favourites")
    : t("CS_HOME_ADD_FAVOURITE", "Add to favourites");

  return (
    <div className="citizen-service-item">
      <div
        className={`citizen-service-card ${isHighlighted ? "citizen-service-card--highlighted" : ""}`}
        onClick={onClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
      >
        <div className="citizen-service-card__icon">{Icon}</div>
        <div className="citizen-service-card__content">
          <p className="citizen-service-card__label">{name}</p>
          <p className="citizen-service-card__description">{description}</p>
        </div>
        <ArrowForward className="citizen-service-card__arrow" />
      </div>
      {onToggleFavourite && (
        <button
          type="button"
          id={favouriteButtonId(id)}
          className={`favourite-button ${isFavourite ? "favourite-button--on" : ""}`}
          aria-pressed={isFavourite}
          aria-label={`${favouriteLabel}: ${name}`}
          title={favouriteLabel}
          onClick={() => onToggleFavourite(id)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.5l-5.8 3.1 1.1-6.4L2.6 9.6l6.5-.9z" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default ServiceCard;
