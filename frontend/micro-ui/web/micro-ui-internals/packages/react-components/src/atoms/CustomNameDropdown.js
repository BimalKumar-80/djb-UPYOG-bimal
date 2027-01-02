import PropTypes from "prop-types";
import React, { useEffect, useRef, useState } from "react";
import { ArrowDown } from "./svgindex";

const TextField = (props) => {
  const [value, setValue] = useState(props.selectedVal ? props.selectedVal : "");

  useEffect(() => {
    if (!props.keepNull)
      if (props.selectedVal) setValue(props.selectedVal);
      else {
        setValue("");
        props.setFilter("");
      }
    else setValue("");
  }, [props.selectedVal, props.forceSet]);

  function inputChange(e) {
    if (props.freeze) return;

    setValue(e.target.value);
    props.setFilter(e.target.value);
  }

  function broadcastToOpen() {
    if (!props.disable) {
      props.dropdownDisplay(true);
    }
  }

  function broadcastToClose() {
    props.dropdownDisplay(false);
  }

  const keyChange = (e) => {
    if (e.key == "ArrowDown") {
      props.setOptionIndex((state) => (state + 1 == props.addProps.length ? 0 : state + 1));
      if (props.addProps.currentIndex + 1 == props.addProps.length) {
        e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollTo?.(0, 0);
      } else {
        props?.addProps?.currentIndex > 2 && e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollBy?.(0, 45);
      }
      e.preventDefault();
    } else if (e.key == "ArrowUp") {
      props.setOptionIndex((state) => (state !== 0 ? state - 1 : props.addProps.length - 1));
      if (props.addProps.currentIndex == 0) {
        e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollTo?.(100000, 100000);
      } else {
        props?.addProps?.currentIndex > 2 && e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollBy?.(0, -45);
      }
      e.preventDefault();
    } else if (e.key == "Enter") {
      props.addProps.selectOption(props.addProps.currentIndex);
    }
  };

  return (
    <input
      ref={props.inputRef}
      className={`employee-select-wrap--elipses ${props.disable && "disabled"}`}
      type="text"
      value={value}
      onChange={inputChange}
      onClick={props.onClick}
      onFocus={broadcastToOpen}
      onBlur={(e) => {
        broadcastToClose();
        props?.onBlur?.(e);
        if (props.selectedVal !== props.filterVal) {
          setTimeout(() => {
            props.setforceSet((val) => val + 1);
          }, 1000);
        }
      }}
      onKeyDown={keyChange}
      readOnly={props.disable}
      autoFocus={props.autoFocus}
      placeholder={props.placeholder}
      autoComplete={"off"}
      style={{ ...props.style, zIndex: "auto" }}
    />
  );
};

const translateDummy = (text) => {
  return text;
};

const CustomNameDropdown = ({ showArrow = true, ...props }) => {
  const user_type = Digit.SessionStorage.get("userType");
  const [dropdownStatus, setDropdownStatus] = useState(false);
  const [selectedOption, setSelectedOption] = useState(props.selected ? props.selected : null);
  const [filterVal, setFilterVal] = useState("");
  const [forceSet, setforceSet] = useState(0);
  const [optionIndex, setOptionIndex] = useState(-1);
  const optionRef = useRef(null);
  const hasCustomSelector = props.customSelector ? true : false;
  const t = props.t || translateDummy;

  useEffect(() => {
    setSelectedOption(props.selected);
  }, [props.selected]);

  function dropdownSwitch() {
    if (!props.disable) {
      var current = dropdownStatus;
      if (!current) {
        document.addEventListener("mousedown", handleClick, false);
      }
      setDropdownStatus(!current);
      props?.onBlur?.();
    }
  }

  function handleClick(e) {
    if (!optionRef.current || !optionRef.current.contains(e.target)) {
      document.removeEventListener("mousedown", handleClick, false);
      setDropdownStatus(false);
    }
  }

  function dropdownOn(val) {
    const waitForOptions = () => setTimeout(() => setDropdownStatus(val), 500);
    const timerId = waitForOptions();
    return () => {
      clearTimeout(timerId);
    };
  }

  function onSelect(val) {
    if (val !== selectedOption || props.allowMultiselect) {
      props.select(val);
      setSelectedOption(val);
      setDropdownStatus(false);
    } else {
      setSelectedOption(val);
      setforceSet(forceSet + 1);
    }
  }

  function setFilter(val) {
    setFilterVal(val);
    if (props.onSearch) {
      props.onSearch(val);
    }
  }

  const getOptionLabel = (opt) => {
    if (opt === null || opt === undefined) return "";
    if (typeof opt !== "object") {
      const trans = t(opt);
      return String(trans !== undefined && trans !== null ? trans : opt);
    }
    const key = props.optionKey;
    let rawVal;
    if (key && opt[key] !== undefined && opt[key] !== null) {
      rawVal = opt[key];
    } else if (opt.name !== undefined && opt.name !== null) {
      rawVal = opt.name;
    } else if (opt.i18nKey !== undefined && opt.i18nKey !== null) {
      rawVal = opt.i18nKey;
    } else if (opt.code !== undefined && opt.code !== null) {
      rawVal = opt.code;
    } else if (opt.value !== undefined && opt.value !== null) {
      rawVal = opt.value;
    } else {
      rawVal = "";
    }
    const trans = t(rawVal);
    return String(trans !== undefined && trans !== null ? trans : rawVal);
  };

  const sortedOptions = React.useMemo(() => {
    if (!props.option || !Array.isArray(props.option)) return [];
    if (props.disableSort) return props.option;
    return [...props.option].sort((a, b) => {
      const labelA = getOptionLabel(a);
      const labelB = getOptionLabel(b);
      if (!labelA && labelB) return 1;
      if (labelA && !labelB) return -1;
      return labelA.localeCompare(labelB, undefined, { numeric: true, sensitivity: "base" });
    });
  }, [props.option, props.disableSort, props.optionKey, t]);

  let filteredOption =
    (sortedOptions && sortedOptions.filter((option) => getOptionLabel(option)?.toUpperCase()?.indexOf(filterVal?.toUpperCase()) > -1)) || [];
  function selectOption(ind) {
    onSelect(filteredOption[ind]);
  }

  if (props.isBPAREG && selectedOption) {
    let isSelectedSameAsOptions = props.option?.filter((ob) => ob?.code === selectedOption?.code)?.length > 0;
    if (!isSelectedSameAsOptions) setSelectedOption(null);
  }

  return (
    <div
      className={`${user_type === "employee" ? "employee-select-wrap" : "select-wrap"} ${props?.className ? props?.className : ""}`}
      style={{ ...props.style }}
    >
      {hasCustomSelector && (
        <div className={showArrow ? "cp flex-right column-gap-5" : "cp"} onClick={dropdownSwitch}>
          {props.customSelector}
          {showArrow && <ArrowDown onClick={dropdownSwitch} className={props.disable && "disabled"} />}
        </div>
      )}
      {!hasCustomSelector && (
        <div
          className={`${dropdownStatus ? "select-active" : "select"} ${props.disable && "disabled"}`}
          style={props.errorStyle ? { border: "1px solid red" } : {}}
        >
          <TextField
            autoComplete={props.autoComplete}
            setFilter={setFilter}
            forceSet={forceSet}
            setforceSet={setforceSet}
            setOptionIndex={setOptionIndex}
            keepNull={props.keepNull}
            selectedVal={
              selectedOption
                ? props.t
                  ? props.isMultiSelectEmp
                    ? `${selectedOption} ${t("BPA_SELECTED_TEXT")}`
                    : props.t(props.optionKey ? selectedOption[props.optionKey] : selectedOption)
                  : props.optionKey
                  ? selectedOption[props.optionKey]
                  : selectedOption
                : null
            }
            filterVal={filterVal}
            addProps={{ length: filteredOption.length, currentIndex: optionIndex, selectOption: selectOption }}
            dropdownDisplay={dropdownOn}
            handleClick={handleClick}
            disable={props.disable}
            freeze={props.freeze ? true : false}
            autoFocus={props.autoFocus}
            placeholder={props.placeholder}
            onBlur={props?.onBlur}
            inputRef={props.ref}
          />
          <ArrowDown onClick={dropdownSwitch} className="cp" disable={props.disable} />
        </div>
      )}
      {dropdownStatus ? (
        props.optionKey ? (
          <div
            id="jk-dropdown-unique"
            className={`${hasCustomSelector ? "margin-top-10 display: table" : ""} options-card`}
            style={{ ...props.optionCardStyles }}
            ref={optionRef}
          >
            {props.optionsHeader && (
              <div
                className="profile-dropdown--item display: flex"
                style={{
                  backgroundColor: "#f4f4f4",
                  fontWeight: "bold",
                  cursor: "default",
                  borderBottom: "1px solid #ddd",
                  position: "sticky",
                  top: 0,
                  zIndex: 1,
                }}
              >
                {Object.keys(props.optionsHeader).map((key, i) => (
                  <span key={i} style={{ flex: 1, padding: "8px" }}>
                    {props.t ? props.t(props.optionsHeader[key]) : props.optionsHeader[key]}
                  </span>
                ))}
              </div>
            )}
            {filteredOption &&
              filteredOption.map((option, index) => {
                return (
                  <div
                    className={`cp profile-dropdown--item`}
                    style={
                      index === optionIndex
                        ? {
                            opacity: 1,
                            backgroundColor: "rgba(238, 238, 238, var(--bg-opacity))",
                          }
                        : {}
                    }
                    key={index}
                    onClick={() => onSelect(option)}
                  >
                    {option.icon && <span className="icon"> {option.icon} </span>}
                    {props.optionsHeader ? (
                      Object.keys(props.optionsHeader).map((key, i) => (
                        <span key={i} style={{ flex: 1, padding: "8px" }}>
                          {props.t ? props.t(option[key]) : option[key]}
                        </span>
                      ))
                    ) : props.isPropertyAssess ? (
                      <div>{props.t ? props.t(option[props.optionKey]) : option[props.optionKey]}</div>
                    ) : (
                      <span> {props.t ? props.t(option[props.optionKey]) : option[props.optionKey]}</span>
                    )}
                  </div>
                );
              })}
            {filteredOption && filteredOption.length === 0 && (
              <div className={`cp profile-dropdown--item`} key={"-1"} onClick={() => {}}>
                {<span> {props.t ? props.t("CMN_NOOPTION") : "CMN_NOOPTION"}</span>}
              </div>
            )}
          </div>
        ) : (
          <div
            className="options-card"
            style={{ ...props.optionCardStyles, overflow: "scroll", maxHeight: "350px" }}
            id="jk-dropdown-unique"
            ref={optionRef}
          >
            {props.option
              .filter((option) => option?.toUpperCase().indexOf(filterVal?.toUpperCase()) > -1)
              .map((option, index) => {
                return (
                  <p
                    key={index}
                    style={
                      index === optionIndex
                        ? {
                            opacity: 1,
                            backgroundColor: "rgba(238, 238, 238, var(--bg-opacity))",
                          }
                        : {}
                    }
                    onClick={() => onSelect(option)}
                  >
                    {option}
                  </p>
                );
              })}
          </div>
        )
      ) : null}
    </div>
  );
};

CustomNameDropdown.propTypes = {
  customSelector: PropTypes.any,
  showArrow: PropTypes.bool,
  selected: PropTypes.any,
  style: PropTypes.object,
  option: PropTypes.array,
  optionKey: PropTypes.any,
  select: PropTypes.any,
  t: PropTypes.func,
};

export default CustomNameDropdown;
