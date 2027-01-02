import { Dropdown, ArrowDown, LanguageIcon } from "@djb25/digit-ui-react-components";
import React, { useState } from "react";
import { CustomButton } from "@djb25/digit-ui-react-components";

const ChangeLanguage = (prop) => {
  const isDropdown = prop.dropdown || false;
  const { data: storeData, isLoading } = Digit.Hooks.useStore.getInitData();
  const { languages, stateInfo } = storeData || {};
  const selectedLanguage = Digit.StoreData.getCurrentLanguage();
  const [selected, setselected] = useState(selectedLanguage);
  const handleChangeLanguage = (language) => {
    setselected(language.value);
    Digit.LocalizationService.changeLanguage(language.value, stateInfo.code);
  };

  if (isLoading || !languages) return null;

  if (isDropdown) {
    const languageCode = selected.toUpperCase().split("_")[0];

    return (
      <div className="language-selector-container">
        <Dropdown
          option={languages}
          selected={languages?.find((language) => language.value === selectedLanguage)}
          optionKey={"label"}
          select={handleChangeLanguage}
          freeze={true}
          showArrow={false}
          ariaLabel={`Language: ${languageCode}`}
          customSelector={
            <div className="topbar-control">
              <LanguageIcon />
              <span className="language-code">{languageCode}</span>
              <ArrowDown className="chevron-icon" />
            </div>
          }
        />
      </div>
    );
  } else {
    return (
      <React.Fragment>
        <div style={{ marginBottom: "5px" }}>Language</div>
        <div className="language-selector">
          {languages.map((language, index) => (
            <div className="language-button-container" key={index}>
              <CustomButton
                selected={language.value === selected}
                text={language.label}
                onClick={() => handleChangeLanguage(language)}
              ></CustomButton>
            </div>
          ))}
        </div>
      </React.Fragment>
    );
  }
};

export default ChangeLanguage;
