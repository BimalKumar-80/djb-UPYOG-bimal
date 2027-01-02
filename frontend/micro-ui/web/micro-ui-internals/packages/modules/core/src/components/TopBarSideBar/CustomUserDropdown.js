import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, EditPencilIcon, LogoutIcon } from "@djb25/digit-ui-react-components";

const OPTION_ICONS = [EditPencilIcon, LogoutIcon];

const CustomUserDropdown = ({ userOptions = [], profilePic, userName, designation, userCode, t }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const handleOptionClick = (option) => {
    setIsOpen(false);
    option.func?.();
  };

  const avatar = profilePic ? (
    <img className="topbar-profile-img" src={profilePic} alt="" />
  ) : (
    <span className="topbar-profile-avatar">{userName?.[0]?.toUpperCase() || "E"}</span>
  );

  return (
    <div className="topbar-profile" ref={wrapperRef}>
      <button
        type="button"
        ref={triggerRef}
        className="topbar-profile-pill"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`${t("CS_COMMON_MY_ACCOUNT", "My account")}: ${userName}`}
      >
        {avatar}
        <span className="topbar-profile-info">
          <span className="topbar-profile-name">{userName}</span>
          <span className="topbar-profile-details">
            {designation ? `${designation} · ` : ""}
            {userCode}
          </span>
        </span>
        <ArrowDown className="chevron-icon" />
      </button>

      {isOpen && (
        <div className="topbar-profile-dropdown" role="menu">
          <div className="topbar-profile-dropdown__who">
            {avatar}
            <span className="topbar-profile-info">
              <span className="topbar-profile-name">{userName}</span>
              <span className="topbar-profile-details">{designation || userCode}</span>
            </span>
          </div>
          {userOptions.map((option, index) => {
            const Icon = OPTION_ICONS[index];
            return (
              <button type="button" role="menuitem" key={option.name} onClick={() => handleOptionClick(option)}>
                {Icon && <Icon className="icon" />}
                <span>{option.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CustomUserDropdown;
