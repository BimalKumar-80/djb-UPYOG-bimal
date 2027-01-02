import React, { useEffect, useReducer, useRef, useState } from "react";
import { ArrowDown, CheckSvg } from "./svgindex";
import { useTranslation } from "react-i18next";

const MultiSelectDropdown = ({
  options,
  optionsKey,
  selected = [],
  onSelect,
  defaultLabel = "",
  defaultUnit = "",
  BlockNumber = 1,
  isOBPSMultiple = false,
  props = {},
  isPropsNeeded = false,
  ServerStyle = {},
  isSurvey = false,
  disable = false,
  isMultiSelect = true,
  placeHolder,
  showSelectedLabels = false,
}) => {
  const [active, setActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState();
  const [optionIndex, setOptionIndex] = useState(-1);
  const dropdownRef = useRef();
  const { t } = useTranslation();

  function reducer(state, action) {
    switch (action.type) {
      case "ADD_TO_SELECTED_EVENT_QUEUE":
        return [...state, { [optionsKey]: action.payload?.[1]?.[optionsKey], propsData: action.payload }];
      case "REMOVE_FROM_SELECTED_EVENT_QUEUE":
        return state.filter((e) => e?.[optionsKey] !== action.payload?.[1]?.[optionsKey]);
      case "REPLACE_COMPLETE_STATE":
        return action.payload;
      default:
        return state;
    }
  }

  useEffect(() => {
    dispatch({ type: "REPLACE_COMPLETE_STATE", payload: fnToSelectOptionThroughProvidedSelection(selected) });
  }, [selected?.length, selected?.[0]?.code]);

  function fnToSelectOptionThroughProvidedSelection(selected) {
    return selected?.map((e) => ({ [optionsKey]: e?.[optionsKey], propsData: [null, e] }));
  }

  const [alreadyQueuedSelectedState, dispatch] = useReducer(reducer, selected, fnToSelectOptionThroughProvidedSelection);

  function handleOutsideClickAndSubmitSimultaneously() {
    setActive(false);
  }

  Digit.Hooks.useClickOutside(dropdownRef, handleOutsideClickAndSubmitSimultaneously, active, { capture: true });

  const getOptionLabel = (opt) => {
    if (opt === null || opt === undefined) return "";
    if (typeof opt !== "object") {
      const trans = t(opt);
      return String(trans !== undefined && trans !== null ? trans : opt);
    }
    const key = optionsKey;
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
    if (!options || !Array.isArray(options)) return [];
    return [...options].sort((a, b) => {
      const labelA = getOptionLabel(a);
      const labelB = getOptionLabel(b);
      if (!labelA && labelB) return 1;
      if (labelA && !labelB) return -1;
      return labelA.localeCompare(labelB, undefined, { numeric: true, sensitivity: "base" });
    });
  }, [options, optionsKey, t]);

  const filtOptns =
    searchQuery?.length > 0
      ? sortedOptions.filter((option) =>
          getOptionLabel(option)
            .toLowerCase()
            .indexOf(searchQuery.toLowerCase()) >= 0
        )
      : sortedOptions;

  function onSearch(e) {
    setSearchQuery(e.target.value);
  }

  function onSelectToAddToQueue(...args) {
    const isChecked = args[0].target.checked;
    const option = args[1];

    if (!isMultiSelect) {
      const newState = isChecked
        ? [
            {
              [optionsKey]: option?.[optionsKey],
              propsData: args,
            },
          ]
        : [];

      dispatch({
        type: "REPLACE_COMPLETE_STATE",
        payload: newState,
      });

      // Immediately notify parent
      onSelect(
        newState.map((e) => e.propsData),
        props
      );

      return;
    }

    let newState;

    if (isChecked) {
      newState = [
        ...alreadyQueuedSelectedState,
        {
          [optionsKey]: option?.[optionsKey],
          propsData: args,
        },
      ];

      dispatch({
        type: "ADD_TO_SELECTED_EVENT_QUEUE",
        payload: args,
      });
    } else {
      newState = alreadyQueuedSelectedState.filter((e) => e?.[optionsKey] !== option?.[optionsKey]);

      dispatch({
        type: "REMOVE_FROM_SELECTED_EVENT_QUEUE",
        payload: args,
      });
    }

    // Immediately notify parent
    onSelect(
      newState.map((e) => e.propsData),
      props
    );
  }

  /* Custom function to scroll and select in the dropdowns while using key up and down */
  const keyChange = (e) => {
    if (e.key === "ArrowDown") {
      setOptionIndex((state) => (state + 1 === filtOptns.length ? 0 : state + 1));
      if (optionIndex + 1 === filtOptns.length) {
        e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollTo?.(0, 0);
      } else {
        optionIndex > 2 && e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollBy?.(0, 45);
      }
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      setOptionIndex((state) => (state !== 0 ? state - 1 : filtOptns.length - 1));
      if (optionIndex === 0) {
        e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollTo?.(100000, 100000);
      } else {
        optionIndex > 2 && e?.target?.parentElement?.parentElement?.children?.namedItem("jk-dropdown-unique")?.scrollBy?.(0, -45);
      }
      e.preventDefault();
    } else if (e.key === "Enter") {
      onSelectToAddToQueue(e, filtOptns[optionIndex]);
    }
  };

  const MenuItem = ({ option, index }) => (
    <div key={index} style={isOBPSMultiple ? (index % 2 !== 0 ? { background: "#EEEEEE" } : {}) : {}}>
      <input
        type="checkbox"
        value={option[optionsKey]}
        checked={alreadyQueuedSelectedState.find((selectedOption) => selectedOption[optionsKey] === option[optionsKey]) ? true : false}
        onChange={(e) =>
          isPropsNeeded
            ? onSelectToAddToQueue(e, option, props)
            : isOBPSMultiple
            ? onSelectToAddToQueue(e, option, BlockNumber)
            : onSelectToAddToQueue(e, option)
        }
        style={{ minWidth: "24px", width: "100%" }}
      />
      <div className="custom-checkbox">
        <CheckSvg style={{ innerWidth: "24px", width: "24px" }} />
      </div>
      <p
        className="label"
        style={
          index === optionIndex
            ? {
                opacity: 1,
                backgroundColor: "rgba(238, 238, 238, var(--bg-opacity))",
              }
            : {}
        }
      >
        {t(option[optionsKey] && typeof option[optionsKey] == "string" && option[optionsKey])}
      </p>
    </div>
  );

  const Menu = () => {
    const filteredOptions = filtOptns;

    const isAllSelected =
      filteredOptions?.length > 0 &&
      filteredOptions?.every((option) => alreadyQueuedSelectedState.find((selectedOption) => selectedOption[optionsKey] === option[optionsKey]));

    const onSelectAll = (e) => {
      const isChecked = e.target.checked;
      if (isChecked) {
        const allOptions = filteredOptions.map((option) => ({ [optionsKey]: option[optionsKey], propsData: [null, option] }));
        dispatch({ type: "REPLACE_COMPLETE_STATE", payload: allOptions });
        onSelect(
          allOptions.map((e) => e.propsData),
          props
        );
      } else {
        dispatch({ type: "REPLACE_COMPLETE_STATE", payload: [] });
        onSelect([], props);
      }
    };

    return (
      <React.Fragment>
        {isMultiSelect && filteredOptions?.length > 0 && (
          <div key="select-all" style={{ borderBottom: "1px solid #eee", display: "flex", alignItems: "center" }}>
            <input type="checkbox" checked={isAllSelected} onChange={onSelectAll} style={{ minWidth: "24px" }} />
            <div className="custom-checkbox">
              <CheckSvg style={{ innerWidth: "24px", width: "24px" }} />
            </div>
            <p className="label" style={{ fontWeight: "bold", marginLeft: "8px" }}>
              {t("WT_SELECT_ALL")}
            </p>
          </div>
        )}
        {filteredOptions?.map((option, index) => (
          <MenuItem option={option} key={index} index={index} />
        ))}
      </React.Fragment>
    );
  };

  const selectedLabel =
    alreadyQueuedSelectedState.length > 0
      ? isMultiSelect
        ? alreadyQueuedSelectedState.map((item) => item?.[optionsKey]).join(", ")
        : alreadyQueuedSelectedState?.[0]?.[optionsKey]
      : placeHolder || defaultLabel;

  return (
    <div
      className={`multi-select-dropdown-wrap ${disable ? "disabled" : ""}`}
      ref={dropdownRef}
      style={disable ? { pointerEvents: "none", opacity: 0.5 } : {}}
    >
      <div className={`master${active ? `-active` : ``}`}>
        <input
          disabled={disable}
          className="cursorPointer"
          type="text"
          onKeyDown={keyChange}
          onFocus={() => !disable && setActive(true)}
          value={searchQuery}
          onChange={onSearch}
          placeholder={placeHolder}
        />
        <div className="label">
          {showSelectedLabels ? (
            <p>{selectedLabel}</p>
          ) : alreadyQueuedSelectedState.length > 0 ? (
            `${alreadyQueuedSelectedState.length} ${defaultUnit} ${t("COMMON_SELECTED", "Selected")}`
          ) : (
            <p>{defaultLabel}</p>
          )}

          <ArrowDown />
        </div>
      </div>
      {active ? (
        <div className="server" id="jk-dropdown-unique" style={ServerStyle ? ServerStyle : {}}>
          <Menu />
        </div>
      ) : null}
    </div>
  );
};

export default MultiSelectDropdown;
