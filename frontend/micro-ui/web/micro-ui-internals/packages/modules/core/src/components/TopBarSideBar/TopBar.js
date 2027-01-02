import React from "react";
import { HamburgerIcon, Calender, DJB_LOGO } from "@djb25/digit-ui-react-components";
import { Link } from "react-router-dom";
import { useIsFetching } from "@tanstack/react-query";
import ChangeCity from "../ChangeCity";
import ChangeLanguage from "../ChangeLanguage";
import CustomUserDropdown from "./CustomUserDropdown";
import AccessibilityWidget from "./AccessibilityWidget";
import { SWACHH_BHARAT_LOGO } from "../../config/brandImages";
import useLineRatio from "../../hooks/useLineRatio";

/* The organisation name is 80% as wide as the line below it */
const NAME_WIDTH = 0.8;

const Brand = ({ t, homeLink, isCitizen }) => {
  const { firstRef, secondRef } = useLineRatio(NAME_WIDTH);

  return (
    <Link className="topbar-brand" to={homeLink}>
      <span className="topbar-brand__mark">
        <img className="topbar-brand__logo" src={DJB_LOGO} alt="" width="43" height="60" />
        <span className="topbar-brand__shine" style={{ "--brand-logo": `url("${DJB_LOGO}")` }} aria-hidden="true" />
      </span>
      <span className="topbar-brand__text">
        <span className="topbar-brand__title" ref={firstRef}>{t("CS_HEADER_ORGANISATION_NAME", "Delhi Jal Board")}</span>
        <span className="topbar-brand__tagline" ref={secondRef}>
          {isCitizen
            ? t("CS_HEADER_TAGLINE_CITIZEN", "Government of NCT of Delhi")
            : t("CS_HEADER_TAGLINE", "Integrated Enterprise Management System")}
        </span>
      </span>
    </Link>
  );
};

/* Only what the page is still waiting for: a silent refresh of data already shown does not count */
const isFirstLoad = (query) => query.state.status === "pending";

const LoadingLine = () => (useIsFetching({ predicate: isFirstLoad }) > 0 ? <div className="topbar-progress" aria-hidden="true" /> : null);

const skipToContent = (event) => {
  event.preventDefault();
  const content = document.querySelector(".main");
  content?.setAttribute("tabindex", "-1");
  content?.focus();
};

const TopBar = ({
  t,
  stateInfo,
  toggleSidebar,
  isSidebarOpen,
  handleLogout,
  userDetails,
  CITIZEN,
  cityDetails,
  mobileView,
  userOptions,
  handleUserDropdownSelection,
  logoUrl,
  showLanguageChange = true,
  setSideBarScrollTop,
}) => {
  const getFinancialYear = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth() + 1;
    return month >= 4 ? `FY ${year}-${(year + 1).toString().slice(-2)}` : `FY ${year - 1}-${year.toString().slice(-2)}`;
  };

  const [profilePic, setProfilePic] = React.useState(null);

  React.useEffect(() => {
    let isMounted = true;

    const fetchUser = async () => {
      try {
        const tenant = Digit.ULBService.getCurrentTenantId();
        const uuid = userDetails?.info?.uuid;

        if (uuid) {
          const usersResponse = await Digit.UserService.userSearch(tenant, { uuid: [uuid] }, {});

          if (isMounted && usersResponse?.user?.length) {
            const user = usersResponse.user[0];
            if (user?.photo) {
              try {
                const res = await Digit.UploadServices.Filefetch([user.photo], Digit.ULBService.getStateId());
                if (isMounted && res?.data?.fileStoreIds && res.data.fileStoreIds.length > 0) {
                  const url = res.data.fileStoreIds[0].url;
                  setProfilePic(url.split(",")[3] || Digit.Utils.getFileUrl(url));
                } else if (isMounted) {
                  setProfilePic(user?.photo?.split(",")?.at(0));
                }
              } catch (e) {
                if (isMounted) setProfilePic(user?.photo?.split(",")?.at(0));
              }
            } else if (isMounted) {
              setProfilePic(null);
            }
          }
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchUser();

    return () => {
      isMounted = false; // 🚀 prevents state update after unmount
    };
  }, [userDetails?.info?.uuid]);

  // const CitizenHomePageTenantId = Digit.ULBService.getCitizenCurrentTenant(true);

  // let history = useNavigate();
  // const { pathname } = useLocation();

  // const conditionsToDisableNotificationCountTrigger = () => {
  //   if (Digit.UserService?.getUser()?.info?.type === "EMPLOYEE") return false;
  //   if (Digit.UserService?.getUser()?.info?.type === "CITIZEN") {
  //     if (!CitizenHomePageTenantId) return false;
  //     else return true;
  //   }
  //   return false;
  // };

  // const { data: { unreadCount: unreadNotificationCount } = {}, isSuccess: notificationCountLoaded } = Digit.Hooks.useNotificationCount({
  //   tenantId: CitizenHomePageTenantId,
  //   config: {
  //     enabled: conditionsToDisableNotificationCountTrigger(),
  //   },
  // });

  const toggleMenu = (event) => {
    /* Otherwise the same tap also counts as a tap outside the menu and closes it again */
    event.stopPropagation();
    Digit.clikOusideFired = false;
    toggleSidebar(!isSidebarOpen);
    setSideBarScrollTop?.(!isSidebarOpen);
  };

  // function onNotificationIconClick() {
  //   navigate("/digit-ui/citizen/engagement/notifications");
  // }

  // const urlsToDisableNotificationIcon = (pathname) =>
  //   !!window.keycloak?.token ? false : ["/digit-ui/citizen/select-language", "/digit-ui/citizen/select-location"].includes(pathname);

  const kc = window.keycloak;
  const loggedIn = kc?.authenticated || false;
  const isLoginPage = window.location.href.includes("user/login") || window.location.href.includes("employee/user/language-selection");

  return (
    <header className="topbar">
      <a className="topbar-skip" href="#content" onClick={skipToContent}>
        {t("CS_COMMON_SKIP_TO_CONTENT", "Skip to main content")}
      </a>
      {mobileView && (
        <button
          type="button"
          className="topbar-menu-button hamburger-span"
          onClick={toggleMenu}
          aria-label={t("CS_COMMON_OPEN_MENU", "Open menu")}
          aria-expanded={!!isSidebarOpen}
        >
          <HamburgerIcon color="currentColor" />
        </button>
      )}
      <Brand t={t} homeLink={CITIZEN ? "/digit-ui/citizen" : "/digit-ui/employee"} isCitizen={CITIZEN} />

      {!CITIZEN && !loggedIn && (
        <p className="ulb">
          {t(`MYCITY_${stateInfo?.code?.toUpperCase()}_LABEL`)} {t(`MYCITY_STATECODE_LABEL`)}
        </p>
      )}

      <div className="topbar-right-section">
        <div className="topbar-tools">
          {!mobileView && (
            <div className="topbar-control topbar-control--text topbar-year">
              <Calender width="18" height="18" />
              <span>{getFinancialYear()}</span>
            </div>
          )}
          {!mobileView && !CITIZEN && !isLoginPage && <ChangeCity dropdown={true} t={t} />}
          {showLanguageChange && <ChangeLanguage dropdown={true} />}
          {!mobileView && <AccessibilityWidget />}
        </div>
        {loggedIn &&
          (CITIZEN ? (
            <CustomUserDropdown
              userOptions={userOptions}
              profilePic={profilePic}
              userName={userDetails?.info?.name || userDetails?.info?.userInfo?.name || t("CS_HEADER_CITIZEN", "Citizen")}
              userCode={userDetails?.info?.userName}
              t={t}
            />
          ) : (
            <EmployeeDesignationWrapper userDetails={userDetails} userOptions={userOptions} profilePic={profilePic} t={t} />
          ))}
        <img className="topbar-emblem" src={SWACHH_BHARAT_LOGO} alt={t("CS_HEADER_SWACHH_BHARAT", "Swachh Bharat")} width="96" height="42" />
      </div>
      <LoadingLine />
    </header>
  );
};

const EmployeeDesignationWrapper = ({ userDetails, ...props }) => {
  const { t } = props;
  const { data } = Digit.Hooks.hrms.useHRMSSearch({ codes: userDetails?.info?.userName }, Digit.ULBService.getCurrentTenantId(), null, null, {
    enabled: !!userDetails?.info?.userName && userDetails?.info?.type === "EMPLOYEE",
  });

  const designation = data?.Employees?.[0]?.assignments?.find((a) => a.isCurrentAssignment)?.designation;
  const designationName = designation ? t("COMMON_MASTERS_DESIGNATION_" + designation) : "";

  return (
    <CustomUserDropdown
      {...props}
      userName={userDetails?.info?.name || userDetails?.info?.userInfo?.name || t("CS_HEADER_EMPLOYEE", "Employee")}
      designation={designationName}
      userCode={userDetails?.info?.userName}
    />
  );
};

export default TopBar;
