import { Loader, NavBar } from "@djb25/digit-ui-react-components";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import SideBarMenu from "../../../config/sidebar-menu";
import ChangeCity from "../../ChangeCity";
import StaticCitizenSideBar from "./StaticCitizenSideBar";
import { APPLICATION_PATH } from "../../../pages/citizen/Home/EDCR/utils";
import ChangeRole from "../../ChangeRole";
import { isCurrentItem, withCitizenServices } from "../../../config/citizenMenu";


const Profile = ({ info, stateName, t }) => {
  const [profilePic, setProfilePic] = React.useState(null);
  React.useEffect(() => {
    if (info?.photo) {
      Digit.UploadServices.Filefetch([info.photo], Digit.ULBService.getStateId())
        .then((res) => {
          if (res?.data?.fileStoreIds && res.data.fileStoreIds.length > 0) {
            const url = res.data.fileStoreIds[0].url;
            setProfilePic(url.split(",")[3] || Digit.Utils.getFileUrl(url));
          }
        })
        .catch(() => {
          setProfilePic(info?.photo?.split(",")?.at(0));
        });
    } else {
      setProfilePic(null);
    }
  }, [info?.photo]);
  return (
    <div className="profile-section">
      <div className="imageloader imageloader-loaded">
        {profilePic ? (
          <img className="profile-photo" src={profilePic} alt="" />
        ) : (
          <div className="profile-photo profile-photo--initial">{info?.name?.[0]?.toUpperCase()}</div>
        )}
      </div>
      <div className="label-container name-Profile">
        <div className="label-text">{info?.name}</div>
      </div>
      <div id="profile-location" className="label-container loc-Profile">
        <div className="label-text"> {info?.mobileNumber} </div>
      </div>
      {info?.emailId && (
        <div id="profile-emailid" className="label-container loc-Profile">
          <div className="label-text"> {info.emailId} </div>
        </div>
      )}
      <div className="profile-divider"></div>
      {window.location.href.includes("/employee") &&
        !window.location.href.includes("/user/login") &&
        !window.location.href.includes("employee/user/language-selection") && <ChangeCity t={t} mobileView={true} />}
      {window.location.href.includes("/employee") && (
        <div id="profile-location" className="label-container loc-Profile">
          <div className="label-text">
            <ChangeRole t={t} mobileView={true} />
          </div>
        </div>
      )}
    </div>
  );
};
const PoweredBy = () => <div className="digit-footer" style={{ marginBottom: 0 }}></div>;

/* 
Feature :: Citizen Webview sidebar
*/
export const CitizenSideBar = ({
  isOpen,
  isMobile = false,
  toggleSidebar,
  onLogout,
  isEmployee = false,
  linkData,
  islinkDataLoading,
  isSideBarScroll,
}) => {
  const { data: storeData, isFetched } = Digit.Hooks.useStore.getInitData();
  const { stateInfo } = storeData || {};
  const user = Digit.UserService.getUser();
  const [search, setSearch] = useState("");

  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const closeSidebar = () => {
    Digit.clikOusideFired = true;
    toggleSidebar(false);
  };

  const { isLoading, data } = Digit.Hooks.useAccessControl();
  const tenantId = Digit.ULBService.getCitizenCurrentTenant();
  const showProfilePage = () => {
    const redirectUrl = isEmployee ? `${APPLICATION_PATH}/employee/user/profile` : `${APPLICATION_PATH}/citizen/user/profile`;
    navigate(redirectUrl);
    closeSidebar();
  };
  const redirectToLoginPage = () => {
    // localStorage.clear();
    // sessionStorage.clear();
    navigate(`${APPLICATION_PATH}/citizen/login`);
    closeSidebar();
  };
  const redirectToRegisterPage = () => {
    navigate(`${APPLICATION_PATH}/citizen/register/mobile-number`);
    closeSidebar();
  };
  // Function to redirect the user to the EDCR scrutiny page
  const redirectToScrutinyPage = () => {
    // localStorage.clear();
    // sessionStorage.clear();
    navigate(`${APPLICATION_PATH}/citizen/core/edcr/scrutiny`);
  };
  if (islinkDataLoading || isLoading || !isFetched) {
    return <Loader />;
  }
  const filteredTenantContact = storeData?.tenants?.filter((e) => e.code === tenantId)[0]?.contactNumber || storeData?.tenants?.[0]?.contactNumber;

  let menuItems = [
    ...SideBarMenu(t, closeSidebar, redirectToLoginPage, redirectToRegisterPage, redirectToScrutinyPage, isEmployee, storeData, tenantId),
  ];
  let profileItem;
  const kc = window.keycloak;
  if (isFetched && user && kc.authenticated) {
    profileItem = <Profile info={user?.info} stateName={stateInfo?.name} t={t} />;
    menuItems = menuItems.filter((item) => item?.id !== "login-btn" && item?.id !== "register-btn" && item?.id !== "help-line");
    menuItems = [
      ...menuItems,
      {
        text: t("EDIT_PROFILE"),
        element: "PROFILE",
        icon: "EditPencilIcon",
        populators: {
          onClick: showProfilePage,
        },
      },
      {
        text: t("CORE_COMMON_LOGOUT"),
        element: "LOGOUT",
        icon: "LogoutIcon",
        populators: {
          onClick: onLogout,
        },
      },
      {
        text: (
          <React.Fragment>
            {t("CS_COMMON_HELPLINE")}
            <div className="telephone">
              <div className="link">
                <a href={`tel:${filteredTenantContact}`}>{filteredTenantContact}</a>
              </div>
            </div>
          </React.Fragment>
        ),
        element: "Helpline",
        icon: "Phone",
      },
    ];
  }

  let configEmployeeSideBar = {};

  if (!isEmployee) {
    if (linkData?.FSM) {
      linkData.FSM = linkData.FSM.filter((ele) => ele.id && ele.link);
    }
    menuItems = withCitizenServices({ t, menuItems, linkData, uiHomePage: storeData?.uiHomePage }).map((item) => ({
      ...item,
      isActive: isCurrentItem(location.pathname, item.link),
    }));
  } else {
    data?.actions
      .filter((e) => e.url === "url" && e.displayName !== "Home")
      .forEach((item) => {
        if (search === "" && item.path !== "") {
          let index = item.path.split(".")[0];
          if (index === "TradeLicense") index = "Trade License";
          if (!configEmployeeSideBar[index]) {
            configEmployeeSideBar[index] = [item];
          } else {
            configEmployeeSideBar[index].push(item);
          }
        } else if (item.path !== "" && item?.displayName?.toLowerCase().includes(search.toLowerCase())) {
          let index = item.path.split(".")[0];
          if (index === "TradeLicense") index = "Trade License";
          if (!configEmployeeSideBar[index]) {
            configEmployeeSideBar[index] = [item];
          } else {
            configEmployeeSideBar[index].push(item);
          }
        }
      });
    const keys = Object.keys(configEmployeeSideBar);
    for (let i = 0; i < keys.length; i++) {
      const getSingleDisplayName = configEmployeeSideBar[keys[i]][0]?.displayName?.toUpperCase()?.replace(/[ -]/g, "_");
      const getParentDisplayName = keys[i]?.toUpperCase()?.replace(/[ -]/g, "_");

      if (configEmployeeSideBar[keys[i]][0].path.indexOf(".") === -1) {
        menuItems.splice(1, 0, {
          type: "link",
          text: t(`ACTION_TEST_${getSingleDisplayName}`),
          link: configEmployeeSideBar[keys[i]][0]?.navigationURL,
          icon: configEmployeeSideBar[keys[i]][0]?.leftIcon?.split?.(":")[1],
          populators: {
            onClick: () => {
              navigate(configEmployeeSideBar[keys[i]][0]?.navigationURL);
              closeSidebar();
            },
          },
        });
      } else {
        menuItems.splice(1, 0, {
          type: "dynamic",
          moduleName: t(`ACTION_TEST_${getParentDisplayName}`),
          links: configEmployeeSideBar[keys[i]]?.map((ob) => {
            return { ...ob, displayName: t(`ACTION_TEST_${ob?.displayName?.toUpperCase()?.replace(/[ -]/g, "_")}`) };
          }),
          icon: configEmployeeSideBar[keys[i]][1]?.leftIcon,
        });
      }
    }
    const indx = menuItems.findIndex((a) => a.element === "HOME");
    const home = menuItems.splice(indx, 1);
    const comp = menuItems.findIndex((a) => a.element === "LANGUAGE");
    const part = menuItems.splice(comp, menuItems?.length - comp);
    menuItems.sort((a, b) => {
      let c1 = a?.type === "dynamic" ? a?.moduleName : a?.text;
      let c2 = b?.type === "dynamic" ? b?.moduleName : b?.text;
      return c1.localeCompare(c2);
    });
    home?.[0] && menuItems.splice(0, 0, home[0]);
    menuItems = part?.length > 0 ? menuItems.concat(part) : menuItems;
  }

  /*  URL with openlink wont have sidebar and actions    */
  if (location.pathname.includes("/openlink")) {
    profileItem = <span></span>;
    menuItems = menuItems.filter((ele) => ele.element === "LANGUAGE");
  } else {
    /* The header already has the language choice */
    menuItems = menuItems.filter((ele) => ele.element !== "LANGUAGE");
  }
  return isMobile ? (
    <NavBar
      open={isOpen}
      toggleSidebar={toggleSidebar}
      profileItem={profileItem}
      onClose={closeSidebar}
      isSideBarScroll={isSideBarScroll}
      menuItems={menuItems}
      Footer={<PoweredBy />}
      isEmployee={isEmployee}
      search={search}
      setSearch={setSearch}
    />
  ) : (
    <StaticCitizenSideBar logout={onLogout} />
  );
};
