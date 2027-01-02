import React, { useState } from "react";
import {
  HomeIcon,
  EditPencilIcon,
  LogoutIcon,
  AddressBookIcon,
  PropertyHouse,
  CaseIcon,
  CollectionIcon,
  PTIcon,
  OBPSIcon,
  PGRIcon,
  FSMIcon,
  WSICon,
  MCollectIcon,
  Phone,
  BirthIcon,
  DeathIcon,
  FirenocIcon,
  LoginIcon,
  CHBIcon,
  LocationIcon,
  CollapseIcon,
} from "@djb25/digit-ui-react-components";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import SideBarMenu from "../../../config/sidebar-menu";
import { isCurrentItem, withCitizenServices } from "../../../config/citizenMenu";
import { APPLICATION_PATH } from "../../../pages/citizen/Home/EDCR/utils";

const MENU_OPEN_KEY = "CITIZEN.SIDE_MENU_OPEN";
const WIDE_SCREEN = "(min-width: 1440px)";

const IconsObject = {
  CommonPTIcon: <PTIcon className="icon" />,
  OBPSIcon: <OBPSIcon className="icon" />,
  propertyIcon: <PropertyHouse className="icon" />,
  TLIcon: <CaseIcon className="icon" />,
  PGRIcon: <PGRIcon className="icon" />,
  FSMIcon: <FSMIcon className="icon" />,
  WSIcon: <WSICon className="icon" />,
  MCollectIcon: <MCollectIcon className="icon" />,
  CHBIcon: <CHBIcon className="icon" />,
  BillsIcon: <CollectionIcon className="icon" />,
  BirthIcon: <BirthIcon className="icon" />,
  DeathIcon: <DeathIcon className="icon" />,
  FirenocIcon: <FirenocIcon className="icon" />,
  HomeIcon: <HomeIcon className="icon" />,
  EditPencilIcon: <EditPencilIcon className="icon" />,
  LogoutIcon: <LogoutIcon className="icon" />,
  Phone: <Phone className="icon" />,
  LoginIcon: <LoginIcon className="icon" />,
  AddressBookIcon: <AddressBookIcon className="icon" />,
  LocationIcon: <LocationIcon className="icon" />,
};

const getIcon = (icon) => (React.isValidElement(icon) ? icon : IconsObject[icon] || IconsObject.BillsIcon);

const MenuItem = ({ item, isActive, isCollapsed }) => {
  const label = typeof item.text === "string" ? item.text : item.label;
  const itemProps = {
    className: `menu-item ${isActive ? "menu-item--active" : ""}`,
    title: isCollapsed ? label : undefined,
    "aria-label": label,
    "aria-current": isActive ? "page" : undefined,
  };
  const content = (
    <React.Fragment>
      <span className="menu-icon">{getIcon(item.icon)}</span>
      <span className="menu-label">{item.text}</span>
    </React.Fragment>
  );

  if (item.type === "link") {
    return (
      <Link to={item.link} {...itemProps}>
        {content}
      </Link>
    );
  }
  if (item.link) {
    return (
      <a href={item.link} {...itemProps}>
        {content}
      </a>
    );
  }
  return (
    <button type="button" onClick={item.populators?.onClick} {...itemProps}>
      {content}
    </button>
  );
};

/* Citizen side menu on tablets and desktops; phones use the drawer opened from the header */
const StaticCitizenSideBar = ({ linkData, islinkDataLoading, logout }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data: storeData, isFetched } = Digit.Hooks.useStore.getInitData();
  const user = Digit.UserService.getUser();
  const [isCollapsed, setIsCollapsed] = useState(() => !(Digit.SessionStorage.get(MENU_OPEN_KEY) ?? window.matchMedia(WIDE_SCREEN).matches));

  if (islinkDataLoading || !isFetched) {
    return null;
  }

  const goTo = (path) => () => navigate(`${APPLICATION_PATH}/citizen/${path}`);
  const toggleMenu = () => {
    Digit.SessionStorage.set(MENU_OPEN_KEY, isCollapsed);
    setIsCollapsed(!isCollapsed);
  };

  const tenantId = Digit.ULBService.getCitizenCurrentTenant();
  const helpline = (storeData?.tenants?.find((tenant) => tenant.code === tenantId) || storeData?.tenants?.[0])?.contactNumber;

  const isLoggedIn = user && window.keycloak?.authenticated;
  const hiddenItems = ["LANGUAGE", "Helpline", ...(isLoggedIn ? ["LOGIN", "REGISTER"] : [])];
  const baseItems = SideBarMenu(t, undefined, goTo("login"), goTo("register/mobile-number")).filter((item) => !hiddenItems.includes(item.element));

  const menuItems = withCitizenServices({ t, menuItems: baseItems, linkData, uiHomePage: storeData?.uiHomePage });
  const accountItems = isLoggedIn
    ? [
        { type: "link", text: t("EDIT_PROFILE"), icon: "EditPencilIcon", link: `${APPLICATION_PATH}/citizen/user/profile` },
        { text: t("CORE_COMMON_LOGOUT"), icon: "LogoutIcon", populators: { onClick: logout } },
      ]
    : [];
  const helplineItem = {
    type: "external-link",
    link: `tel:${helpline}`,
    label: `${t("CS_COMMON_HELPLINE")} ${helpline}`,
    icon: "Phone",
    text: (
      <React.Fragment>
        <span className="menu-helpline__title">{t("CS_COMMON_HELPLINE")}</span>
        <span className="menu-helpline__number">{helpline}</span>
      </React.Fragment>
    ),
  };

  /* An open menu has Home in its first line, beside the button that closes it */
  const homeItem = isCollapsed ? undefined : menuItems.find((item) => item.element === "HOME");

  const toggleLabel = isCollapsed ? t("CS_COMMON_OPEN_MENU", "Open menu") : t("CS_COMMON_CLOSE_MENU", "Close menu");
  const renderItems = (items) =>
    items.map((item) => (
      <MenuItem key={item.link || item.text} item={item} isActive={isCurrentItem(pathname, item.link)} isCollapsed={isCollapsed} />
    ));

  return (
    <nav className={`side-menu ${isCollapsed ? "collapsed" : "expanded"}`} aria-label={t("CS_COMMON_MENU", "Menu")}>
      <div className="side-menu__head">
        {homeItem && renderItems([homeItem])}
        <button
          type="button"
          className="side-menu__toggle"
          onClick={toggleMenu}
          aria-label={toggleLabel}
          aria-expanded={!isCollapsed}
          title={toggleLabel}
        >
          <CollapseIcon isCollapsed={isCollapsed} />
        </button>
      </div>
      <div className="side-menu__items no-scrollbar">{renderItems(menuItems.filter((item) => item !== homeItem))}</div>
      <div className="side-menu__items side-menu__items--account">{renderItems([...accountItems, ...(helpline ? [helplineItem] : [])])}</div>
    </nav>
  );
};

export default StaticCitizenSideBar;
