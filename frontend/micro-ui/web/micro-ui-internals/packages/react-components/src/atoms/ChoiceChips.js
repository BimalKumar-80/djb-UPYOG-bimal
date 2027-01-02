import React from "react";
import PropTypes from "prop-types";

/* A short row of choices with one of them on. Used to narrow a list */
const ChoiceChips = ({ label, options, value, onChange }) => (
  <div className="choice-chips" role="group" aria-label={label}>
    {options.map(({ code, name, count }) => (
      <button key={code} type="button" className="choice-chips__item" aria-pressed={code === value} onClick={() => onChange(code)}>
        {name}
        {count !== undefined && <span className="choice-chips__count">{count}</span>}
      </button>
    ))}
  </div>
);

ChoiceChips.propTypes = {
  label: PropTypes.string,
  options: PropTypes.arrayOf(PropTypes.shape({ code: PropTypes.string.isRequired, name: PropTypes.string.isRequired, count: PropTypes.number })).isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};

export default ChoiceChips;
