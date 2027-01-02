import React, { useId } from "react";
import PropTypes from "prop-types";
import isEqual from "lodash/isEqual";
import { useTranslation } from "react-i18next";

const RadioButtons = (props) => {
  const { t } = useTranslation();
  const id = useId();
  const { selectedOption: selected, options, optionsKey, isDependent, labelKey } = props;

  const isSelected = (option) => {
    if (!optionsKey) return selected === option;
    if (isDependent) return selected?.code === option.code || Boolean(props.isTLFlow && selected?.i18nKey === option.i18nKey);
    return Boolean(props.isPTFlow && selected?.code === option.code) || isEqual(selected, option);
  };

  const getLabel = (option) => {
    if (!optionsKey) return option;
    if (isDependent) return labelKey ? `${labelKey}_${option.code}` : option.code;
    return option[optionsKey];
  };

  return (
    <div style={props.style} className={`radio-wrap ${props.additionalWrapperClass || ""}`}>
      {options?.map((option, index) => (
        <div className="radio-btn-outer-wrap" style={props.innerStyles} key={index}>
          <span className="radio-btn-wrap">
            <input
              className="radio-btn"
              type="radio"
              id={`${id}-${index}`}
              value={option}
              checked={isSelected(option)}
              onChange={() => props.onSelect(option)}
              disabled={props.disabled}
              name={props.name}
              ref={props.inputRef}
            />
            <span className="radio-btn-checkmark"></span>
          </span>
          <label htmlFor={`${id}-${index}`} style={props.inputStyle}>
            {t(getLabel(option))}
          </label>
        </div>
      ))}
    </div>
  );
};

RadioButtons.propTypes = {
  selectedOption: PropTypes.any,
  onSelect: PropTypes.func,
  options: PropTypes.any,
  optionsKey: PropTypes.string,
  innerStyles: PropTypes.any,
  style: PropTypes.any,
};

RadioButtons.defaultProps = {};

export default RadioButtons;
