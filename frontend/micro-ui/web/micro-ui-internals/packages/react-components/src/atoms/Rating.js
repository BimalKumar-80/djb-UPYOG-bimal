import React, { useId } from "react";
import PropTypes from "prop-types";
import { StarEmpty, StarFilled } from "./svgindex";

/* Stars up to maxRating. A rating such as 3.5 fills its last star only in part */
const Rating = ({ currentRating = 0, maxRating = 5, onFeedback = () => {}, starStyles, styles, text, withText }) => {
  const id = useId().replace(/:/g, "");

  const stars = Array.from({ length: maxRating }, (_, index) => {
    const star = index + 1;
    const filled = Math.round(Math.min(Math.max(currentRating - index, 0), 1) * 100);
    const common = { className: "rating-star", styles: starStyles, onClick: (event) => onFeedback(event, null, star) };
    return filled > 0 ? <StarFilled key={star} id={`${id}gradient${star}`} percentage={filled} {...common} /> : <StarEmpty key={star} {...common} />;
  });

  return (
    <div className={withText ? "rating-with-text" : "rating-star-wrap"} style={styles}>
      {text} {stars}
    </div>
  );
};

Rating.propTypes = {
  maxRating: PropTypes.number,
  currentRating: PropTypes.number,
  onFeedback: PropTypes.func,
};

export default Rating;
