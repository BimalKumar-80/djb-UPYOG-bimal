import React, { useEffect, useState, Fragment } from "react";
import {
  Loader,
  ComplaintIcon,
  DropIcon,
  VendorManagementIcon,
  HomeIcon,
  Calender,
  DocumentIcon,
  HelpIcon,
  WhatsNewCard,
  PTIcon,
  CollectionIcon,
  CitizenTruck,
  TankerIcon,
  ArrowForward,
} from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router-dom";
import ChatBot from "./ChatBot";

const Home = () => {
  const navigate = useNavigate();
  const location = useLocation();

  if (!Digit.SessionStorage.get("locale")) {
    Digit.SessionStorage.set("locale", "en_IN");
  }
  if (!Digit.ULBService.getCitizenCurrentTenant(true)) {
    Digit.SessionStorage.set("CITIZEN.COMMON.HOME.CITY", { code: "dl.djb" });
  }

  const { t } = useTranslation();
  const tenantId = Digit.ULBService.getCitizenCurrentTenant(true);
  const [user, setUser] = useState(null);
  const DEFAULT_REDIRECT_URL = "/digit-ui/citizen";
  const { data: { uiHomePage } = {}, isLoading } = Digit.Hooks.useStore.getInitData();
  const sessionUser = Digit.SessionStorage.get("User");
  const userInfo = Digit.UserService.getUser() || sessionUser;
  const name = userInfo?.info?.name;
  const rawRoles = userInfo?.info?.roles || sessionUser?.info?.roles || [];
  const userRoles = Array.isArray(rawRoles) ? rawRoles.map((r) => (typeof r === "string" ? r : r?.code || "")) : [];
  const isEkycRoleUser =
    Digit.UserService.hasAccess(["EKYC_VENDOR", "EKYC_SUPERVISOR", "EKYC_SURVEYOR"]) ||
    userRoles.some((role) => ["EKYC_VENDOR", "EKYC_SUPERVISOR", "EKYC_SURVEYOR", "SURVEYOR", "SUPERVISOR"].includes(String(role).toUpperCase()));
  if (window.Digit.SessionStorage.get("TL_CREATE_TRADE")) window.Digit.SessionStorage.set("TL_CREATE_TRADE", {});

  const conditionsToDisableNotificationCountTrigger = () => {
    const kc = window.keycloak;
    if (Digit.UserService?.getUser()?.info?.type === "EMPLOYEE") return false;
    if (!kc.authenticated) return false;
    return true;
  };

  const { data: EventsData, isLoading: EventsDataLoading } = Digit.Hooks.useEvents({
    tenantId,
    variant: "whats-new",
    config: {
      enabled: conditionsToDisableNotificationCountTrigger(),
    },
  });

  if (!tenantId) {
    Digit.SessionStorage.get("locale") === null ? navigate(`/digit-ui/citizen/select-language`) : navigate(`/digit-ui/citizen/select-location`);
  }

  // const appBannerWebObj = uiHomePage?.appBannerDesktop;
  // const appBannerMobObj = uiHomePage?.appBannerMobile;
  const citizenServicesObj = uiHomePage?.citizenServicesCard;
  const infoAndUpdatesObj = uiHomePage?.informationAndUpdatesCard;
  // const whatsAppBannerWebObj = uiHomePage?.whatsAppBannerDesktop;
  // const whatsAppBannerMobObj = uiHomePage?.whatsAppBannerMobile;
  const whatsNewSectionObj = uiHomePage?.whatsNewSection;

  // const handleClickOnWhatsAppBanner = (obj) => {
  //   window.open(obj?.navigationUrl);
  // };
  /* set citizen details to enable backward compatiable */
  const setCitizenDetail = (userObject, tenantId) => {
    let locale = JSON.parse(sessionStorage.getItem("Digit.initData"))?.value?.selectedLanguage;
    localStorage.setItem("Citizen.tenant-id", tenantId);
    localStorage.setItem("tenant-id", tenantId);
    localStorage.setItem("citizen.userRequestObject", JSON.stringify(userObject));
    localStorage.setItem("locale", locale);
    localStorage.setItem("Citizen.locale", locale);
    localStorage.setItem("user-info", JSON.stringify(userObject));
    localStorage.setItem("Citizen.user-info", JSON.stringify(userObject));
  };

  useEffect(() => {
    (async () => {
      //sessionStorage.setItem("DigiLocker.token1","cf87055822e4aa49b0ba74778518dc400a0277e5")
      if (window.location.href.includes("code")) {
        let code = window.location.href.split("=")[1].split("&")[0];
        let TokenReq = {
          dlReqRef: localStorage.getItem("code_verfier_register"),
          code: code,
          module: "SSO",
        };
        const { ResponseInfo, UserRequest: info, ...tokens } = await Digit.DigiLockerService.token({ TokenReq });
        setUser({ info, ...tokens });
        setCitizenDetail(info, info?.tenantId);
      }
    })();
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    Digit.SessionStorage.set("citizen.userRequestObject", user);
    Digit.UserService.setUser(user);
    setCitizenDetail(user?.info, "pg");
    const redirectPath = location.state?.from || DEFAULT_REDIRECT_URL;
    if (!Digit.ULBService.getCitizenCurrentTenant(true)) {
      navigate("/digit-ui/citizen/select-location", {
        redirectBackTo: redirectPath,
      });
    } else {
      navigate(redirectPath);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleCardClick = (navigationUrl) => {
    const kc = window.keycloak;
    if (!kc?.authenticated) {
      navigate({
        pathname: "/digit-ui/user/login",
        state: { from: navigationUrl },
      });
    } else {
      navigate(navigationUrl);
    }
  };

  const citizenServiceOptions = [
    {
      name: t(infoAndUpdatesObj?.props?.[0]?.label),
      description: t("Return to the main dashboard"),
      Icon: <HomeIcon className="fill-path-primary-main" width="40" height="40" />,
      onClick: () => handleCardClick(infoAndUpdatesObj?.props?.[0]?.navigationUrl),
    },
    {
      name: t("WT_MODULE_NAME"),
      description: t("Request a water tanker"),
      Icon: <TankerIcon />,
      onClick: () => handleCardClick("/digit-ui/citizen/wt-home"),
    },
    {
      name: t("EKYC_MODULE_NAME"),
      description: t("Verify your identity and connection details"),
      Icon: <DocumentIcon className="fill-path-primary-main" />,
      onClick: () => handleCardClick("/digit-ui/citizen/ekyc"),
      // isHighlighted: isEkycRoleUser,
      isRoleCard: true,
    },
    {
      name: t("ACTION_TEST_WATER_AND_SEWERAGE"),
      description: t("Apply for a new water connection"),
      Icon: <DropIcon className="fill-path-primary-main" />,
      onClick: () => handleCardClick("/digit-ui/citizen/ws-home"),
    },
    {
      name:
        t("CS_HOME_FSM_SERVICES") !== "CS_HOME_FSM_SERVICES"
          ? t("CS_HOME_FSM_SERVICES")
          : t("ES_TITLE_FAECAL_SLUDGE_MGMT") !== "ES_TITLE_FAECAL_SLUDGE_MGMT"
            ? t("ES_TITLE_FAECAL_SLUDGE_MGMT")
            : "Septic Tank Cleaning (FSM)",
      description: t("CS_HOME_FSM_DESC") !== "CS_HOME_FSM_DESC" ? t("CS_HOME_FSM_DESC") : "Request septic tank cleaning",
      Icon: <CitizenTruck className="fill-path-primary-main" />,
      onClick: () => handleCardClick("/digit-ui/citizen/fsm-home"),
    },
    ...(Digit.UserService.hasAccess(["WT_VENDOR", "EKYC_VENDOR", "EKYC_SUPERVISOR"])
      ? [
          {
            name: t("ACTION_VENDOR_MANAGEMENT"),
            description: t("Manage vendor services"),
            Icon: <VendorManagementIcon className="fill-path-primary-main" />,
            onClick: () => handleCardClick("/digit-ui/citizen/vendor"),
            isRoleCard: true,
          },
        ]
      : []),
    {
      name: t("ACTION_TEST_COMMON_PROPERTY_TAX"),
      description: t("Search and pay property tax"),
      Icon: <PTIcon className="fill-path-primary-main" />,
      onClick: () => handleCardClick("/digit-ui/citizen/commonpt-home"),
    },
    {
      name: t("ACTION_TEST_BILLGENIE"),
      description: t("Search and pay your bills"),
      Icon: <CollectionIcon className="fill-path-primary-main" />,
      onClick: () => handleCardClick("/digit-ui/citizen/bills-home"),
    },
  ];

  const allCitizenServicesProps = {
    header: t(citizenServicesObj?.headerLabel),
    sideOption: {
      name: t(citizenServicesObj?.sideOption?.name),
      onClick: () => handleCardClick(citizenServicesObj?.sideOption?.navigationUrl),
    },
    options: citizenServiceOptions,
    styles: { display: "flex", flexWrap: "wrap", justifyContent: "flex-start", width: "100%" },
  };

  const allInfoAndUpdatesProps = {
    header: t(infoAndUpdatesObj?.headerLabel),
    sideOption: {
      name: t(infoAndUpdatesObj?.sideOption?.name),
      onClick: () => handleCardClick(infoAndUpdatesObj?.sideOption?.navigationUrl),
    },
    options: [
      {
        name: t(citizenServicesObj?.props?.[0]?.label),
        description: t("File and track your grievances and complaints"),
        Icon: <ComplaintIcon className="fill-path-primary-main" width="40" height="40" />,
        onClick: () => handleCardClick(citizenServicesObj?.props?.[0]?.navigationUrl),
      },
      {
        name: t(infoAndUpdatesObj?.props?.[1]?.label),
        description: t("View events, holidays, and important dates"),
        Icon: <Calender className="fill-path-primary-main" width="40" height="40" />,
        onClick: () => handleCardClick(infoAndUpdatesObj?.props?.[1]?.navigationUrl),
      },
      {
        name: t(infoAndUpdatesObj?.props?.[2]?.label),
        description: t("Access your uploaded documents and certificates"),
        Icon: <DocumentIcon className="fill-path-primary-main" />,
        onClick: () => handleCardClick(infoAndUpdatesObj?.props?.[2]?.navigationUrl),
      },
      {
        name: t(infoAndUpdatesObj?.props?.[3]?.label),
        description: t("Take part in surveys and share your opinion"),
        Icon: <HelpIcon className="fill-path-primary-main" />,
        onClick: () => handleCardClick(infoAndUpdatesObj?.props?.[3]?.navigationUrl),
      },
    ],
    styles: { display: "flex", flexWrap: "wrap", justifyContent: "flex-start", width: "100%" },
  };
  sessionStorage.removeItem("type");
  sessionStorage.removeItem("pincode");
  sessionStorage.removeItem("tenantId");
  sessionStorage.removeItem("localityCode");
  sessionStorage.removeItem("landmark");
  sessionStorage.removeItem("propertyid");

  // Add these helpers at the top of your Home component (same pattern as EmployeeHome)
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return { text: "Good Morning", emoji: "☀️", icon: "sun" };
    if (hour < 17) return { text: "Good Afternoon", emoji: "🌤️", icon: "cloud-sun" };
    return { text: "Good Evening", emoji: "🌙", icon: "moon" };
  };

  const getFormattedDate = () => {
    return new Date().toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  };

  // Add this component inside Home.jsx, above the return
  const AnalogClock = () => {
    const [time, setTime] = React.useState(new Date());

    React.useEffect(() => {
      const timer = setInterval(() => setTime(new Date()), 1000);
      return () => clearInterval(timer);
    }, []);

    const s = time.getSeconds();
    const m = time.getMinutes();
    const h = time.getHours() % 12;

    const sDeg = s * 6;
    const mDeg = m * 6 + s * 0.1;
    const hDeg = h * 30 + m * 0.5;

    const hh = time.getHours();
    const mm = String(time.getMinutes()).padStart(2, "0");
    const ss = String(time.getSeconds()).padStart(2, "0");
    const ampm = hh >= 12 ? "PM" : "AM";
    const h12 = hh % 12 || 12;

    const ticks = Array.from({ length: 60 }, (_, i) => i);

    return (
      <div className="citizen-header-clock">
        <div
          className="citizen-header-clock__dial"
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            border: "2px solid rgba(255,255,255,0.3)",
            background: "rgba(255,255,255,0.1)",
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {ticks.map((i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                width: i % 5 === 0 ? "2px" : "1px",
                height: i % 5 === 0 ? "6px" : "4px",
                background: i % 5 === 0 ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.3)",
                top: i % 5 === 0 ? "2px" : "3px",
                left: "50%",
                transformOrigin: "bottom center",
                transform: `translateX(-50%) rotate(${i * 6}deg)`,
              }}
            />
          ))}
          <div
            style={{
              position: "absolute",
              bottom: "50%",
              left: "50%",
              width: "2.5px",
              height: "18px",
              background: "rgba(255,255,255,0.95)",
              borderRadius: "4px",
              marginLeft: "-1.25px",
              transformOrigin: "bottom center",
              transform: `translateX(-50%) rotate(${hDeg}deg)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: "50%",
              left: "50%",
              width: "2px",
              height: "23px",
              background: "rgba(255,255,255,0.85)",
              borderRadius: "4px",
              marginLeft: "-1px",
              transformOrigin: "bottom center",
              transform: `translateX(-50%) rotate(${mDeg}deg)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: "50%",
              left: "50%",
              width: "1.5px",
              height: "25px",
              background: "#93c5fd",
              borderRadius: "4px",
              marginLeft: "-0.75px",
              transformOrigin: "bottom center",
              transform: `translateX(-50%) rotate(${sDeg}deg)`,
            }}
          />
          <div
            style={{
              width: "5px",
              height: "5px",
              background: "#fff",
              borderRadius: "50%",
              position: "absolute",
              zIndex: 4,
            }}
          />
        </div>
        <span
          style={{
            fontSize: "13px",
            fontWeight: 600,
            color: "rgba(255,255,255,0.9)",
            letterSpacing: "1px",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {h12}:{mm}:{ss} {ampm}
        </span>
      </div>
    );
  };
  const greeting = getGreeting();
  return isLoading ? (
    <Loader />
  ) : (
    <div className="HomePageContainer">
      {/* <div className="SideBarStatic">
        <StaticCitizenSideBar />
      </div> */}
      <div className="HomePageWrapper">
        <div className="citizen-app-container">
          <style>
            {`
              .module-carousel-header h3::before,
              .module-carousel-header::before {
                display: none !important;
              }
            `}
          </style>
          {/* Blue Header Bar */}
          <div className="citizen-module-header">
            <div className="citizen-header-top-section">
              <div className="citizen-header-text">
                <p className="citizen-header-date">{getFormattedDate()}</p>
                <p className="citizen-header-title">
                  {t(greeting.text)}, {name} <span aria-hidden="true">{greeting.emoji}</span>
                </p>
                <p className="citizen-header-subtitle">{t("CS_HOME_GREETING_SUBTITLE", "How can we help you today?")}</p>
              </div>
              <AnalogClock />
            </div>
          </div>

          {/* Helper to render card grids */}
          {(() => {
            const renderCardList = (optionsList, prefix = "svc") => (
              <div className="citizen-module-grid">
                {optionsList.map((opt, idx) => (
                  <div
                    className={`citizen-service-card ${opt.isHighlighted ? "citizen-service-card--highlighted" : ""}`}
                    key={`${prefix}-${idx}`}
                    onClick={opt.onClick}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        opt.onClick();
                      }
                    }}
                  >
                    <div className="citizen-service-card__icon">{opt.Icon}</div>
                    <div className="citizen-service-card__content">
                      <p className="citizen-service-card__label">{opt.name}</p>
                      <p className="citizen-service-card__description">{opt.description}</p>
                    </div>
                    <ArrowForward className="citizen-service-card__arrow" />
                  </div>
                ))}
              </div>
            );

            return isEkycRoleUser ? (
              <>
                {/* Section 1: Role Services */}
                <h3 className="citizen-section-header">{t("MY_ROLE_SERVICES") || "My Role Services"}</h3>
                {renderCardList(
                  allCitizenServicesProps.options.filter((opt) => opt.isRoleCard),
                  "role-svc",
                )}

                {/* Section 2: Other Services */}
                <h3 className="citizen-section-header citizen-section-header--secondary">{t("OTHER_CITIZEN_SERVICES") || "Other Services"}</h3>
                {renderCardList(
                  [...allCitizenServicesProps.options.filter((opt) => !opt.isRoleCard), ...allInfoAndUpdatesProps.options],
                  "other-svc",
                )}
              </>
            ) : (
              renderCardList([...allCitizenServicesProps.options, ...allInfoAndUpdatesProps.options], "svc")
            );
          })()}
        </div>

        {conditionsToDisableNotificationCountTrigger() ? (
          EventsDataLoading ? (
            <Loader />
          ) : (
            <div className="WhatsNewSection">
              <div className="headSection">
                <h2>{t(whatsNewSectionObj?.headerLabel)}</h2>
                <p onClick={() => navigate(whatsNewSectionObj?.sideOption?.navigationUrl)}>{t(whatsNewSectionObj?.sideOption?.name)}</p>
              </div>
              {EventsData?.length ? <WhatsNewCard {...EventsData[0]} /> : <p className="whats-new-empty">{t("ES_COMMON_NO_DATA")}</p>}
            </div>
          )
        ) : null}
        <ChatBot />
      </div>
    </div>
  );
};

export default Home;
