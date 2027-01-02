import React, { useEffect } from "react";
import {
  BackButton,
  CitizenHomeCard,
  CitizenInfoLabel,
  PrivateRoute,
  AdvertisementModuleCard,
  CollectionIcon,
  AppContainer,
} from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { Route, Routes, useNavigate } from "react-router-dom";
import ErrorBoundary from "../../components/ErrorBoundaries";
import { AppHome, processLinkData } from "../../components/Home";
import TopBarSideBar from "../../components/TopBarSideBar";
import StaticCitizenSideBar from "../../components/TopBarSideBar/SideBar/StaticCitizenSideBar";
import CitizenHome from "./Home";
import LanguageSelection from "./Home/LanguageSelection";
import LocationSelection from "./Home/LocationSelection";
import Login from "./Login";
import Register from "./Login/Register";
import UserProfile from "./Home/UserProfile";
import ErrorComponent from "../../components/ErrorComponent";
import FAQsSection from "./FAQs/FAQs";
import HowItWorks from "./HowItWorks/howItWorks";
import StaticDynamicCard from "./StaticDynamicComponent/StaticDynamicCard";
import AcknowledgementCF from "../../components/AcknowledgementCF";
import CitizenFeedback from "../../components/CitizenFeedback";
import Search from "./SearchApp";
import QRCode from "./QRCode";
import VSearchCertificate from "./CMSearchCertificate";
import AssetsQRCode from "./AssetsQRCode";
import ChallanQRCode from "./ChallanQRCode";
// import EDCRScrutiny from "./Home/EdcrScrutiny";
// import { newConfig as newConfigEDCR } from "../../config/edcrConfig";
import CreateAnonymousEDCR from "./Home/EDCR";
import EDCRAcknowledgement from "./Home/EDCR/EDCRAcknowledgement";
import { APPLICATION_PATH } from "./Home/EDCR/utils";
import LogoutDialog from "../../components/Dialog/LogoutDialog";
const sidebarHiddenFor = [
  "digit-ui/citizen/register",
  "digit-ui/citizen/register/name",
  "/digit-ui/citizen/select-language",
  "/digit-ui/citizen/select-location",
  "/digit-ui/user/login",
  "/digit-ui/citizen/register/otp",
  "/digit-ui/citizen/verificationsearch-home", // route for verificationsearch component
];
// Used when a module has no MODULE_<code> text
const MODULE_TITLE_KEYS = {
  WT: "WT_MODULE_NAME",
  FSM: "ES_TITLE_FAECAL_SLUDGE_MGMT",
};

const getTenants = (codes, tenants) => {
  return tenants.filter((tenant) => codes.map((item) => item.code).includes(tenant.code));
};

const Home = ({
  stateInfo,
  userDetails,
  CITIZEN,
  cityDetails,
  mobileView,
  handleUserDropdownSelection,
  logoUrl,
  DSO,
  stateCode,
  modules,
  appTenants,
  sourceUrl,
  pathname,
  initData,
}) => {
  const [showDialog, setShowDialog] = React.useState(false);

  const handleLogout = () => {
    setShowDialog(true);
  };

  const handleOnSubmit = async () => {
    try {
      const kc = window.keycloak;
      sessionStorage.clear();
      localStorage.clear();
      if (kc) {
        await kc.logout({
          redirectUri: window.location.origin + "/digit-ui/home",
          idTokenHint: kc.idToken,
        });
      }
    } catch (e) {
      console.error("Logout failed", e);
      window.location.replace("/digit-ui/user/login");
    }
    setShowDialog(false);
  };

  const handleOnCancel = () => {
    setShowDialog(false);
  };

  const {
    isLoading: islinkDataLoading,
    data: linkData,
    isFetched: isLinkDataFetched,
  } = Digit.Hooks.useCustomMDMS(
    Digit.ULBService.getStateId(),
    "ACCESSCONTROL-ACTIONS-TEST",
    [
      {
        name: "actions-test",
        filter: "[?(@.url == 'digit-ui-card')]",
      },
    ],
    {
      select: (data) => {
        const formattedData = data?.["ACCESSCONTROL-ACTIONS-TEST"]?.["actions-test"]
          ?.filter((el) => el.enabled === true)
          .reduce((a, b) => {
            a[b.parentModule] = a[b.parentModule]?.length > 0 ? [b, ...a[b.parentModule]] : [b];
            return a;
          }, {});
        return formattedData;
      },
    },
  );

  const isMobile = window.Digit.Utils.browser.isMobile();
  const classname = Digit.Hooks.useRouteSubscription(pathname);
  const { t } = useTranslation();
  const { path } = Digit.Hooks.useModuleBasePath();
  sourceUrl = "https://s3.ap-south-1.amazonaws.com/egov-qa-assets";
  const navigate = useNavigate();
  useEffect(() => {
    const userType = userDetails?.info?.type?.toUpperCase();
    if (userType === "EMPLOYEE") {
      navigate("/digit-ui/employee");
    }
  }, [userDetails, history]);

  // Fetches the state ID using the ULBService and retrieves the form configuration for EDCR from MDMS.
  // If EdcrConfig is available in the fetched data, it is used; otherwise, it falls back to newConfigEDCR.
  // const stateId = Digit.ULBService.getStateId();
  // let { data: newConfig } = Digit.Hooks.obps.SearchMdmsTypes.getFormConfig(stateId, []);
  // newConfig = newConfig?.EdcrConfig ? newConfig?.EdcrConfig : newConfigEDCR;

  const hideSidebar = sidebarHiddenFor.some((e) => window.location.href.includes(e));

  // Patch modules to include modules from linkData that might be missing from initData.modules
  const allModules = [...modules];
  if (linkData) {
    Object.keys(linkData).forEach((key) => {
      if (!allModules.find((m) => m.code.toUpperCase() === key.toUpperCase())) {
        allModules.push({ code: key.toUpperCase(), tenants: [] });
      }
    });
  }

  const appRoutes = allModules.map(({ code, tenants }, index) => {
    const Module = Digit.ComponentRegistryService.getComponent(`${code}Module`);
    return Module ? (
      <Route
        key={index}
        path={`${code.toLowerCase()}/*`}
        element={
          <div className="app-wrapper emtb-page-push">
            <AppContainer>
              <Module stateCode={stateCode} moduleCode={code} userType="citizen" tenants={getTenants(tenants, appTenants)} />
            </AppContainer>
          </div>
        }
      />
    ) : null;
  });
  // Fetches advertisement details (e.g., image, title, location, pole number, price)
  // from the MDMS and formats them for display on the homepage.
  const { data: advertisement } = Digit.Hooks.useCustomMDMS(Digit.ULBService.getStateId(), "Advertisement", [{ name: "Unipole_12_8" }], {
    select: (data) => {
      const formattedData = data?.["Advertisement"]?.["Unipole_12_8"].map((details) => {
        return {
          imageSrc: `${details.imageSrc}`,
          light: `${details.light}`,
          title: `${details.title}`,
          location: `${details.location}`,
          poleNo: `${details.poleNo}`,
          price: `${details.price}`,
          adtype: `${details.adtype}`,
          faceArea: `${details.faceArea}`,
        };
      });
      return formattedData;
    },
  });
  const Advertisement = advertisement || [];

  const BillsLinks = ({ matchPath }) => {
    const links = [
      {
        link: `${matchPath}/billSearch`,
        i18nKey: t("ABG_SEARCH_BILL_COMMON_HEADER") || "Search Bill",
      },
      {
        link: `${matchPath}/group-bill`,
        i18nKey: t("ACTION_TEST_GROUP_BILLS") || "Group Bills",
      },
      {
        link: `${matchPath}/cancel-bill`,
        i18nKey: t("ACTION_TEST_CANCEL_BILL") || "Cancel Bill",
      },
      {
        link: `${matchPath}/download-bill-pdf`,
        i18nKey: t("ACTION_TEST_DOWNLOAD_BILL_PDF") || "Download Bill PDF",
      },
    ];
    return (
      <CitizenHomeCard
        header={t("ACTION_TEST_BILLGENIE") || "Bills Accounting"}
        links={links}
        Icon={() => <CollectionIcon className="fill-path-primary-main" />}
      />
    );
  };

  const ModuleLevelLinkHomePages = allModules.map(({ code, bannerImage }, index) => {
    let Links =
      Digit.ComponentRegistryService.getComponent(`${code}Links`) ||
      Digit.ComponentRegistryService.getComponent(`${code.charAt(0).toUpperCase() + code.slice(1).toLowerCase()}Links`) ||
      (code.toUpperCase() === "BILLS" ? BillsLinks : () => <React.Fragment />);
    let mdmsDataObj = isLinkDataFetched ? processLinkData(linkData, code, t) : undefined;
    const moduleTitle = t([`MODULE_${code.toUpperCase()}`, MODULE_TITLE_KEYS[code.toUpperCase()]].filter(Boolean));

    //if (mdmsDataObj?.header === "ACTION_TEST_WS") {
    mdmsDataObj?.links &&
      mdmsDataObj?.links.sort((a, b) => {
        return a.orderNumber - b.orderNumber;
      });
    // }

    return (
      <React.Fragment key={index}>
        <Route
          key={index}
          path={`${code.toLowerCase()}-home`}
          element={
            <div className="app-wrapper emtb-page-push">
              <AppContainer>
                <div className="moduleLinkHomePage">
                  <div className="moduleBanner">
                    <img src={stateInfo?.bannerUrl} alt="" />
                    <BackButton className="moduleLinkHomePageBackButton" />
                    <div className="moduleTitle">
                      {isMobile ? <h4>{moduleTitle}</h4> : <h1>{moduleTitle}</h1>}
                    </div>
                  </div>
                  <div className="moduleLinkHomePageModuleLinks">
                    {mdmsDataObj?.links?.filter((ele) => ele?.link)?.length > 0 ? (
                      <CitizenHomeCard
                        header={t(mdmsDataObj?.header)}
                        links={mdmsDataObj?.links?.filter((ele) => ele?.link)?.sort((x, y) => x?.orderNumber - y?.orderNumber)}
                        Icon={() => <span />}
                        Info={
                          code === "OBPS"
                            ? () => (
                                <CitizenInfoLabel
                                  style={{ margin: "0px", padding: "10px" }}
                                  info={t("CS_FILE_APPLICATION_INFO_LABEL")}
                                  text={t(`BPA_CITIZEN_HOME_STAKEHOLDER_INCLUDES_INFO_LABEL`)}
                                />
                              )
                            : null
                        }
                        isInfo={code === "OBPS" ? true : false}
                      />
                    ) : (
                      <Links key={index} matchPath={`/digit-ui/citizen/${code.toLowerCase()}`} userType={"citizen"} />
                    )}
                  </div>
                  {code?.toUpperCase() === "ADS" && (
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between" }}>
                      {Advertisement.map((ad, index) => (
                        <AdvertisementModuleCard
                          key={index}
                          imageSrc={ad.imageSrc}
                          poleNo={ad.poleNo}
                          light={ad.light}
                          title={ad.title}
                          location={ad.location}
                          price={ad.price}
                          path={`${code.toLowerCase()}/`}
                          adType={ad.adtype}
                          faceArea={ad.faceArea}
                        />
                      ))}
                    </div>
                  )}
                  <StaticDynamicCard moduleCode={code?.toUpperCase()} />
                </div>
              </AppContainer>
            </div>
          }
        />
        <Route
          key={"faq" + index}
          path={`${code.toLowerCase()}-faq`}
          element={
            <AppContainer>
              <FAQsSection module={code?.toUpperCase()} />
            </AppContainer>
          }
        />
        <Route
          key={"hiw" + index}
          path={`${code.toLowerCase()}-how-it-works`}
          element={
            <AppContainer>
              <HowItWorks module={code?.toUpperCase()} />
            </AppContainer>
          }
        />
      </React.Fragment>
    );
  });

  return (
    <div className={classname}>
      <TopBarSideBar
        t={t}
        stateInfo={stateInfo}
        userDetails={userDetails}
        CITIZEN={CITIZEN}
        cityDetails={cityDetails}
        mobileView={mobileView}
        handleUserDropdownSelection={handleUserDropdownSelection}
        logoUrl={logoUrl}
        showSidebar={mobileView}
        linkData={linkData}
        islinkDataLoading={islinkDataLoading}
      />

      <div className={`main ${hideSidebar ? "fullWidth" : "center-container"} citizen-home-container`}>
        <div className="employee-app-wrapper">
          <div style={{ display: "flex", width: "100vw", height: "100%" }}>
            {hideSidebar ? null : (
              <div className="collapsible-sidebar-container">
                <StaticCitizenSideBar linkData={linkData} islinkDataLoading={islinkDataLoading} logout={handleLogout} />
              </div>
            )}
            <ErrorBoundary
              initData={initData}
              goToHome={() => {
                if (window.history.length > 1) window.history.back();
                else window.location.href = "/digit-ui/citizen";
              }}
            >
              <Routes>
                <Route index element={<CitizenHome />} />

                <Route
                  path="feedback"
                  element={
                    <PrivateRoute>
                      <CitizenFeedback />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="feedback-acknowledgement"
                  element={
                    <PrivateRoute>
                      <AcknowledgementCF />
                    </PrivateRoute>
                  }
                />

                <Route path="select-language" element={<LanguageSelection />} />

                <Route path="select-location" element={<LocationSelection />} />
                <Route
                  path="error"
                  element={
                    <ErrorComponent
                      initData={initData}
                      goToHome={() => {
                        navigate("/digit-ui/citizen");
                      }}
                    />
                  }
                />
                <Route
                  path="all-services"
                  element={
                    <AppHome
                      userType="citizen"
                      modules={modules}
                      getCitizenMenu={linkData}
                      fetchedCitizen={isLinkDataFetched}
                      isLoading={islinkDataLoading}
                    />
                  }
                />

                <Route path="login" element={<Login stateCode={stateCode} />} />

                <Route path="register/*" element={<Register stateCode={stateCode} />} />

                <Route
                  path="user/profile"
                  element={
                    <PrivateRoute>
                      <UserProfile stateCode={stateCode} userType={"citizen"} cityDetails={cityDetails} />
                    </PrivateRoute>
                  }
                />

                <Route path="Audit" element={<Search />} />
                <Route path="payment/verification" element={<QRCode />} />
                <Route path="assets/services" element={<AssetsQRCode />} />
                <Route path="verificationsearch-home" element={<VSearchCertificate />} />
                <Route path="challan/details" element={<ChallanQRCode />} />
                <Route path="core/edcr/scrutiny" element={<CreateAnonymousEDCR />} />
                <Route path="core/edcr/scrutiny/acknowledgement" element={<EDCRAcknowledgement />} />

                {ModuleLevelLinkHomePages}
                {appRoutes}
              </Routes>
            </ErrorBoundary>
          </div>
        </div>
        <div
          style={{
            width: "100%",
            height: "30px",
            position: "fixed",
            bottom: 0,
            backgroundColor: "#FFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: "100000",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", color: "black", opacity: "0.5" }}>
            <span
              className="upyog-copyright-footer"
              style={{ cursor: "pointer", fontSize: window.Digit.Utils.browser.isMobile() ? "12px" : "14px", fontWeight: "600" }}
              onClick={() => {
                window.open("https://delhijalboard.delhi.gov.in/", "_blank").focus();
              }}
            >
              Copyright © 2026 Delhi Jal Board
            </span>
            <span className="upyog-copyright-footer" style={{ margin: "0 10px", fontSize: window.Digit.Utils.browser.isMobile() ? "12px" : "14px" }}>
              |
            </span>
            <span
              className="upyog-copyright-footer"
              style={{ cursor: "pointer", fontSize: window.Digit.Utils.browser.isMobile() ? "12px" : "14px", fontWeight: "600" }}
              onClick={() => {
                window.open("https://nitcon.org/", "_blank").focus();
              }}
            >
              Designed & Developed By NITCON Ltd
            </span>
          </div>
        </div>
      </div>

      {showDialog && <LogoutDialog onSelect={handleOnSubmit} onCancel={handleOnCancel} onDismiss={handleOnCancel} />}
    </div>
  );
};

export default Home;
