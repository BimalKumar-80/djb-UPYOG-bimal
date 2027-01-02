import React, { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import SubMenu from "./SubMenu";
import {
  HomeIcon,
  BPAHomeIcon,
  PersonIcon,
  DocumentIconSolid,
  DropIcon,
  CollectionsBookmarIcons,
  FinanceChartIcon,
  ComplaintIcon,
  SearchIcon,
  CollectionIcon,
  PropertyHouse,
  CaseIcon,
  PTIcon,
  PGRIcon,
  MCollectIcon,
  OBPSIcon,
  WSICon,
  FSMIcon,
  Phone,
  LogoutIcon,
  EditPencilIcon,
  LanguageIcon,
  LoginIcon,
  PTRIcon,
} from "./svgindex";
import { BirthIcon, DeathIcon, FirenocIcon } from "./svgindex";

const IconsObject = {
  CommonPTIcon: <PTIcon className="icon" />,
  OBPSIcon: <OBPSIcon className="icon" />,
  propertyIcon: <PropertyHouse className="icon" />,
  TLIcon: <CaseIcon className="icon" />,
  PGRIcon: <PGRIcon className="icon" />,
  FSMIcon: <FSMIcon className="icon" />,
  WSIcon: <WSICon className="icon" />,
  BirthIcon: <BirthIcon className="icon" />,
  DeathIcon: <DeathIcon className="icon" />,
  FirenocIcon: <FirenocIcon className="icon" />,
  MCollectIcon: <MCollectIcon className="icon" />,
  BillsIcon: <CollectionIcon className="icon" />,
  home: <HomeIcon className="icon" />,
  announcement: <ComplaintIcon className="icon" />,
  business: <BPAHomeIcon className="icon" />,
  store: <PropertyHouse className="icon" />,
  assignment: <CaseIcon className="icon" />,
  receipt: <CollectionIcon className="icon" />,
  "business-center": <PersonIcon className="icon" />,
  description: <CollectionIcon className="icon" />,
  "water-tap": <DropIcon className="icon" />,
  "collections-bookmark": <CollectionsBookmarIcons className="icon" />,
  "insert-chart": <FinanceChartIcon className="icon" />,
  edcr: <CollectionIcon className="icon" />,
  collections: <CollectionIcon className="icon" />,
  "open-complaints": <ComplaintIcon className="icon" />,
  HomeIcon: <HomeIcon className="icon" />,
  EditPencilIcon: <EditPencilIcon className="icon" />,
  LogoutIcon: <LogoutIcon className="icon" />,
  Phone: <Phone className="icon" />,
  LanguageIcon: <LanguageIcon className="icon" />,
  LoginIcon: <LoginIcon className="icon" />,
  PTRIcon: <PTRIcon />,
};
const NavBar = ({ open, toggleSidebar, profileItem, menuItems, onClose, Footer, isEmployee, search, setSearch, isSideBarScroll }) => {
  const node = useRef();
  const location = useLocation();
  const { pathname } = location;
  const { t } = useTranslation();
  Digit.Hooks.useClickOutside(node, open ? onClose : null, open);

  if (isSideBarScroll && !Digit.clikOusideFired) {
    document.getElementById("sideBarMenu").scrollTo(0, 0);
  }

  const isCurrent = (item) => (item.isActive === undefined ? pathname === item.link : item.isActive);

  const MenuItem = ({ item }) => {
    let itemComponent;
    if (item.type === "component") {
      itemComponent = item.action;
    } else {
      itemComponent = item.text;
    }
    const leftIconArray = item.icon || item.icon?.type?.name;
    const namedIcon = leftIconArray ? IconsObject[leftIconArray] : IconsObject.BillsIcon;
    const leftIcon = React.isValidElement(item.icon) ? item.icon : namedIcon;
    const onClick = item.populators?.onClick;
    /* Items that run an action instead of opening a link must work from the keyboard too */
    const actionProps =
      onClick && !item.link ? { role: "button", tabIndex: 0, onKeyDown: (e) => e.key === "Enter" && onClick(e) } : {};
    const Item = () => (
      <span className="menu-item" {...item.populators} {...actionProps}>
        {leftIcon}
        <div className="menu-label">{itemComponent}</div>
      </span>
    );

    if (item.type === "external-link") {
      return (
        <a href={item.link}>
          <Item />
        </a>
      );
    }
    if (item.type === "link") {
      if (item.link.indexOf("/digit-ui") === -1 && isEmployee) {
        const getOrigin = window.location.origin;
        return (
          <a href={getOrigin + "/employee/" + item.link}>
            <Item />
          </a>
        );
      }
      return (
        <Link to={item.link} onClick={onClose} aria-current={isCurrent(item) ? "page" : undefined}>
          <Item />
        </Link>
      );
    }

    if (item.type === "dynamic") {
      if (isEmployee) {
        return <SubMenu item={item} t={t} toggleSidebar={toggleSidebar} isEmployee={isEmployee} />;
      }
    }
    return <Item />;
  };

  const renderSearch = () => {
    return (
      <div className="sidebar-list">
        <div className="submenu-container">
          <div className="sidebar-link">
            <div className="actions">
              <SearchIcon className="icon" />
              <input
                className="employee-search-input"
                type="text"
                placeholder={t(`ACTION_TEST_SEARCH`)}
                name="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };
  return (
    <React.Fragment>
      <div>
        <div className={`menu-drawer-backdrop ${open ? "menu-drawer-backdrop--open" : ""}`}></div>
        <div ref={node} className={`menu-drawer ${open ? "menu-drawer--open" : ""}`} aria-hidden={!open}>
          {profileItem}
          <div className="drawer-list" id="sideBarMenu">
            {isEmployee ? renderSearch() : null}
            {menuItems?.map((item, index) => (
              <div className={`sidebar-list ${isCurrent(item) ? "active" : ""}`} key={index}>
                <MenuItem item={item} />
              </div>
            ))}
            <div className={`sidebar-list`}>
              <div className="side-bar-footer">{Footer}</div>
            </div>
          </div>
        </div>
      </div>
    </React.Fragment>
  );
};

export default NavBar;
