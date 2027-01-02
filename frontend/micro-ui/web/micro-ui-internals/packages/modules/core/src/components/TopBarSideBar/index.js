import React, { useState } from "react";
import { EditPencilIcon, LogoutIcon } from "@djb25/digit-ui-react-components";
import TopBar from "./TopBar";
import { useNavigate } from "react-router-dom";
import SideBar from "./SideBar";
import LogoutDialog from "../Dialog/LogoutDialog";
import useCompactView from "../../hooks/useCompactView";

const TopBarSideBar = ({
  t,
  stateInfo,
  userDetails,
  CITIZEN,
  cityDetails,
  mobileView,
  handleUserDropdownSelection,
  logoUrl,
  showSidebar = true,
  showLanguageChange,
  linkData,
  islinkDataLoading,
}) => {
  const [isSidebarOpen, toggleSidebar] = useState(false);
  const [isSideBarScroll, setSideBarScrollTop] = useState(false);
  const navigate = useNavigate();
  const isCompact = useCompactView(mobileView);
  const [showDialog, setShowDialog] = useState(false);
  const handleLogout = () => {
    toggleSidebar(false);
    setShowDialog(true);
  };
  const handleOnSubmit = async () => {
    try {
      await Digit.UserService.logout();
      // const kc = window.keycloak;

      // // 🔥 Important: clear FIRST
      // sessionStorage.clear();
      // localStorage.clear();

      // if (kc) {
      //   await kc.logout({
      //     redirectUri: window.location.origin + "/digit-ui/home",
      //     idTokenHint: kc.idToken,
      //   });
      // }
    } catch (e) {
      console.error("Logout failed", e);
      window.location.replace("/digit-ui/user/login");
    }

    setShowDialog(false);
  };
  const handleOnCancel = () => {
    setShowDialog(false);
  };
  const userProfile = () => {
    if (CITIZEN) {
      navigate("/digit-ui/citizen/user/profile");
    } else {
      navigate("/digit-ui/employee/user/profile");
    }
  };
  const userOptions = [
    { name: t("EDIT_PROFILE"), icon: <EditPencilIcon className="icon" />, func: userProfile },
    { name: t("CORE_COMMON_LOGOUT"), icon: <LogoutIcon className="icon" />, func: handleLogout },
  ];
  return (
    <React.Fragment>
      <TopBar
        t={t}
        stateInfo={stateInfo}
        toggleSidebar={toggleSidebar}
        setSideBarScrollTop={setSideBarScrollTop}
        isSidebarOpen={isSidebarOpen}
        isSideBarScroll={isSideBarScroll}
        handleLogout={handleLogout}
        userDetails={userDetails}
        CITIZEN={CITIZEN}
        cityDetails={cityDetails}
        mobileView={isCompact}
        userOptions={userOptions}
        handleUserDropdownSelection={handleUserDropdownSelection}
        logoUrl={logoUrl}
        showLanguageChange={showLanguageChange}
      />
      {showDialog && <LogoutDialog onSelect={handleOnSubmit} onCancel={handleOnCancel} onDismiss={handleOnCancel} />}
      {showSidebar && (!CITIZEN || isCompact) && (
        <SideBar
          t={t}
          CITIZEN={CITIZEN}
          isSidebarOpen={isSidebarOpen}
          toggleSidebar={toggleSidebar}
          isSideBarScroll={isSideBarScroll}
          setSideBarScrollTop={setSideBarScrollTop}
          handleLogout={handleLogout}
          mobileView={isCompact}
          userDetails={userDetails}
          linkData={linkData}
          islinkDataLoading={islinkDataLoading}
        />
      )}
    </React.Fragment>
  );
};
export default TopBarSideBar;
