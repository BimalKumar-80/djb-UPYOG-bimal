import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ModuleLinkIcon from "./ModuleLinkIcon";
import { CollapseIcon } from "./svgindex";

const MENU_OPEN_KEY = "EMPLOYEE.SIDE_MENU_OPEN";

/* Open on a wide screen, where the tables still have room; after that the user's own choice is kept */
const WIDE_SCREEN = "(min-width: 1600px)";
const isOpenAtStart = () => Digit.SessionStorage.get(MENU_OPEN_KEY) ?? window.matchMedia(WIDE_SCREEN).matches;

const hasCount = (count) => count !== undefined && count !== null && count !== "";

/* A form opened from a link has an address below it, such as …/request-service/info */
const isCurrentLink = (link, { pathname, search }) =>
  String(link).includes("?") ? link === pathname + search : pathname === link || pathname.startsWith(`${link}/`);

const MenuLink = ({ item, isOpen }) => {
  const location = useLocation();
  const { link, icon, count, subLabel } = item;
  const label = String(item.label || "");
  const isActive = isCurrentLink(link, location);

  const content = (
    <React.Fragment>
      <span className="menu-icon">{icon || <ModuleLinkIcon link={link} fallback={label.substring(0, 2).toUpperCase()} />}</span>
      <span className="menu-label">
        {label}
        {subLabel && <span className="menu-sublabel">{subLabel}</span>}
      </span>
      {hasCount(count) && <span className="menu-count">{count}</span>}
    </React.Fragment>
  );

  const itemProps = {
    className: `menu-item ${isActive ? "menu-item--active" : ""}`,
    title: isOpen ? undefined : label,
    "aria-label": label,
    "aria-current": isActive ? "page" : undefined,
  };

  if (!link) return <span {...itemProps}>{content}</span>;

  return link.includes("digit-ui") ? (
    <Link to={link} {...itemProps}>
      {content}
    </Link>
  ) : (
    <a href={link} {...itemProps}>
      {content}
    </a>
  );
};

/* Side menu of a service for employees; on phones the same links are the tabs under the header */
const CollapsibleModuleSidebar = ({ links = [], moduleName = "", Icon }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(isOpenAtStart);

  const toggleMenu = () => {
    Digit.SessionStorage.set(MENU_OPEN_KEY, !isOpen);
    setIsOpen(!isOpen);
  };
  const toggleLabel = isOpen ? t("CS_COMMON_CLOSE_MENU", "Close menu") : t("CS_COMMON_OPEN_MENU", "Open menu");

  return (
    <nav className={`side-menu side-menu--module ${isOpen ? "expanded" : "collapsed"}`} aria-label={moduleName}>
      <div className="side-menu__head">
        <span className="side-menu__mark">{Icon}</span>
        <span className="side-menu__title">{moduleName}</span>
        <button type="button" className="side-menu__toggle" onClick={toggleMenu} aria-label={toggleLabel} aria-expanded={isOpen} title={toggleLabel}>
          <CollapseIcon isCollapsed={!isOpen} />
        </button>
      </div>
      <div className="side-menu__items no-scrollbar">
        {links.map((item, index) => (
          <MenuLink key={item.link || index} item={item} isOpen={isOpen} />
        ))}
      </div>
    </nav>
  );
};

export default CollapsibleModuleSidebar;
