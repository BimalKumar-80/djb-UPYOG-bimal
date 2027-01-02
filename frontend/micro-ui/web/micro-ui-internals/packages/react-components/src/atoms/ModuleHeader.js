import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, Link } from "react-router-dom";
import { ChevronForwardOutline, HomeIcon } from "./svgindex";

const ModuleHeader = ({ leftContent, breadcrumbs = [], rightContent, onLeftClick, wrapperClass = "", containerClass = "" }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const openModuleDetails = (moduleCode) => {
    const moduleName = moduleCode ? moduleCode.toUpperCase() : "";
    Digit.SessionStorage.set("MODULE_DETAILS", { moduleName });
    navigate("/digit-ui/employee/module/details", { state: { moduleName } });
  };

  const handleBackClick = () => {
    if (onLeftClick) {
      onLeftClick();
    } else {
      navigate(-1);
    }

    setMenuOpen(false); // optional: close menu after click
  };

  return (
    <div className={`module-header ${wrapperClass}`}>
      <div className={`header-bottom-section ${containerClass}`}>
        <button className="hamburger-btn" onClick={() => navigate("/digit-ui/employee")}>
          <HomeIcon />
        </button>
        {/* Hamburger */}
        <button className="hamburger-btn" onClick={() => setMenuOpen(!menuOpen)}>
          ☰
        </button>

        {/* Desktop Back Button */}
        {leftContent && (
          <div className="left-section desktop-back" onClick={onLeftClick} style={{ cursor: onLeftClick ? "pointer" : "default" }}>
            {leftContent}
          </div>
        )}

        {/* Right Section */}
        <div className="right-section">
          {/* Breadcrumbs */}
          <div className="breadcrumbs">
            {breadcrumbs.map((item, index) => {
              const Icon = item.icon;

              const handleClick = () => {
                if (item.path) {
                  navigate(item.path);
                } else if (index === 1) {
                  const moduleCode = window.location.pathname.split("/")[3];
                  openModuleDetails(moduleCode);
                } else if (item.onClick) {
                  item.onClick();
                }
              };

              return (
                <React.Fragment key={index}>
                  {Icon && item.path ? (
                    <Link to={item.path}>
                      <Icon className="icon home-icon" />
                    </Link>
                  ) : Icon ? (
                    <Icon className="icon home-icon" />
                  ) : null}

                  {item.label && (
                    <span onClick={handleClick} style={{ cursor: "pointer", marginLeft: "4px" }}>
                      {item.label}
                    </span>
                  )}

                  {index !== breadcrumbs.length - 1 && (
                    <span className="iconn">
                      <ChevronForwardOutline />
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {rightContent && <div className="extra-right-content">{rightContent}</div>}
        </div>

        {/* Mobile Menu */}
        <div className={`mobile-menu ${menuOpen ? "open" : ""}`}>
          {/* Back Button ONLY here for mobile */}

          <div className="mobile-back" onClick={handleBackClick}>
            {t("CS_COMMON_BACK")}
          </div>

          <div className="mobile-breadcrumbs">
            {breadcrumbs.map((item, index) => {
              const Icon = item.icon;

              const handleClick = () => {
                if (item.path) {
                  navigate(item.path);
                } else if (index === 1) {
                  const moduleCode = window.location.pathname.split("/")[3];
                  openModuleDetails(moduleCode);
                } else if (item.onClick) {
                  item.onClick();
                }
              };

              return (
                <div className="crumbs" key={index} onClick={handleClick}>
                  {item.label}
                </div>
              );
            })}
          </div>

          {rightContent && <div className="mobile-actions">{rightContent}</div>}
        </div>
      </div>
    </div>
  );
};

export default ModuleHeader;
