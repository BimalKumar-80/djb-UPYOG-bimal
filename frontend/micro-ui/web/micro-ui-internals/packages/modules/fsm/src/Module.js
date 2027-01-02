import {
  CitizenHomeCard,
  CitizenTruck,
  Loader,
  SepticTankIcon,
  DocumentIcon,
  VendorManagementIcon,
} from "@djb25/digit-ui-react-components";
import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useResolvedPath } from "react-router-dom";
import FSMCard from "./components/FsmCard";
import CheckSlum from "./pageComponents/CheckSlum";
import SelectAddress from "./pageComponents/SelectAddress";
import FSMSelectAddress from "./pageComponents/FSMSelectAddress";
import SelectChannel from "./pageComponents/SelectChannel";
import SelectGender from "./pageComponents/SelectGender";
import SelectPaymentType from "./pageComponents/SelectPaymentType";
import SelectGeolocation from "./pageComponents/SelectGeolocation";
import FSMSelectGeolocation from "./pageComponents/FSMSelectGeolocation";
import SelectLandmark from "./pageComponents/SelectLandmark";
import FSMSelectLandmark from "./pageComponents/FSMSelectLandmark";
import SelectName from "./pageComponents/SelectName";
import SelectPincode from "./pageComponents/SelectPincode";
import FSMSelectPincode from "./pageComponents/FSMSelectPincode";
import SelectPitType from "./pageComponents/SelectPitType";
import SelectRoadDetails from "./pageComponents/SelectRoadDetails";
import SelectPropertySubtype from "./pageComponents/SelectPropertySubtype";
import SelectPropertyType from "./pageComponents/SelectPropertyType";
import SelectPropertyID from "./pageComponents/SelectPropertyID";
import SelectTripNo from "./pageComponents/SelectTripNo";
import SelectSlumName from "./pageComponents/SelectSlumName";
import SelectStreet from "./pageComponents/SelectStreet";
import FSMSelectStreet from "./pageComponents/FSMSelectStreet";
import SelectTankSize from "./pageComponents/SelectTankSize";
import SelectTripData from "./pageComponents/SelectTripData";
// import SelectTripNo from "./pageComponents/SelectTripNo";
import SelectPaymentPreference from "./pageComponents/SelectPaymentPreference";
import SelectVehicle from "./pageComponents/SelectVehicleType";
import CitizenApp from "./pages/citizen";
import ApplicationDetails from "./pages/citizen/ApplicationDetails";
import { MyApplications } from "./pages/citizen/MyApplications";
import NewApplicationCitizen from "./pages/citizen/NewApplication/index";
import RateView from "./pages/citizen/Rating/RateView";
import SelectRating from "./pages/citizen/Rating/SelectRating";
import EmployeeApp from "./pages/employee";
import ApplicationAudit from "./pages/employee/ApplicationAudit";
import EmployeeApplicationDetails from "./pages/employee/ApplicationDetails";
import DsoDashboard from "./pages/employee/DsoDashboard";
import EditApplication from "./pages/employee/EditApplication";
import FstpInbox from "./pages/employee/FstpInbox";
import FstpOperatorDetails from "./pages/employee/FstpOperatorDetails";
import Inbox from "./pages/employee/Inbox";
import { NewApplication } from "./pages/employee/NewApplication";
import Response from "./pages/Response";
import FSMRegistry from "./pages/employee/FSMRegistry";
import VehicleDetails from "./pages/employee/FSMRegistry/Vehicle/VehicleDetails";
import AddVehicle from "./pages/employee/FSMRegistry/Vehicle/AddVehicle";
import EditVehicle from "./pages/employee/FSMRegistry/Vehicle/EditVehicle";
import DriverDetails from "./pages/employee/FSMRegistry/Driver/DriverDetails";
import AddDriver from "./pages/employee/FSMRegistry/Driver/AddDriver";
import EditDriver from "./pages/employee/FSMRegistry/Driver/EditDriver";
import { FsmBreadCrumb } from "./pages/employee";
import AdvanceCollection from "./pageComponents/AdvanceCollection";
import SelectTrips from "./pageComponents/SelectTrips";
import PlusMinusInput from "./pageComponents/PlusMinusInput";
import ConfirmationBox from "./components/Confirmation";
import SelectLocalityOrGramPanchayat from "./pageComponents/SelectLocalityOrGramPanchayat";
import AddVendor from "../../vendor/src/components/RegisterVendor/AddVendor";
import VendorDetails from "../../vendor/src/components/RegisterVendor/VendorDetails";
import EditVendor from "../../vendor/src/components/RegisterVendor/EditVendor";
import SelectServiceType from "../../vendor/src/pageComponents/SelectServiceType";
import SelectEkycDropdown from "../../vendor/src/pageComponents/SelectEkycDropdown";
import { getFSMRolePermissions } from "./utils";

const FSMModule = ({ stateCode, userType, tenants }) => {
  const moduleCode = "FSM";
  const { pathname, search } = useResolvedPath(".");
  const baseMatch = pathname.match(/^(\/digit-ui\/(citizen|employee)\/fsm)/);
  const path = baseMatch ? baseMatch[1] : pathname;
  const url = `${path}${search}`;

  const language = Digit.StoreData.getCurrentLanguage();
  const { isLoading } = Digit.Services.useStore({
    stateCode,
    moduleCode,
    language,
  });

  if (isLoading) {
    return <Loader type="page" />;
  }

  Digit.SessionStorage.set("FSM_TENANTS", tenants);

  if (userType === "citizen") {
    return <CitizenApp path={path} />;
  } else {
    return <EmployeeApp path={path} url={url} userType={userType} />;
  }
};

const FSMLinks = ({ matchPath, userType }) => {
  const { t } = useTranslation();
  const [clearParams] = Digit.Hooks.useSessionStorage("FSM_CITIZEN_FILE_PROPERTY", {});

  useEffect(() => {
    // userType === "employee" &&
    Digit.LocalizationService.getLocale({
      modules: [`rainmaker-${Digit.ULBService.getCurrentTenantId()}`],
      locale: Digit.StoreData.getCurrentLanguage(),
      tenantId: Digit.ULBService.getCurrentTenantId(),
    });
  }, []);
  const roleBasedLoginRoutes = [
    {
      role: "FSM_DSO",
      from: "/digit-ui/citizen/fsm/dso-dashboard",
      dashoardLink: "CS_LINK_DSO_DASHBOARD",
      loginLink: "CS_LINK_LOGIN_DSO",
    },
  ];

  if (userType === "citizen") {
    const links = [
      {
        link: `${matchPath}/new-application`,
        i18nKey: t("CS_HOME_APPLY_FOR_DESLUDGING"),
        description: t("FSM_HOME_NEW_APPLICATION_DESC", "Ask for a septic tank or pit to be emptied"),
        Icon: <SepticTankIcon />,
      },
      {
        link: `${matchPath}/my-applications`,
        i18nKey: t("CS_HOME_MY_APPLICATIONS"),
        description: t("FSM_HOME_MY_APPLICATIONS_DESC", "Track the requests you made"),
        Icon: <DocumentIcon />,
      },
    ];

    roleBasedLoginRoutes.forEach(({ role, from, loginLink, dashoardLink }) => {
      if (Digit.UserService.hasAccess(role))
        links.push({
          link: from,
          i18nKey: t(dashoardLink),
          description: t("FSM_HOME_DSO_DASHBOARD_DESC", "See the work given to you"),
          Icon: <VendorManagementIcon />,
        });
      else
        links.push({
          link: `/digit-ui/user/login`,
          state: { role: "FSM_DSO", from },
          i18nKey: t(loginLink),
          description: t("FSM_HOME_DSO_LOGIN_DESC", "For desludging service operators"),
          Icon: <VendorManagementIcon />,
        });
    });

    return <CitizenHomeCard header={t("CS_HOME_FSM_SERVICES")} links={links} Icon={CitizenTruck} />;
  } else {
    const { isDso, canViewInbox, canCreateApplication, canSearchApplications, canAccessRegistry, canAccessFstp, canViewReports, canViewFstpReports } =
      getFSMRolePermissions();

    return (
      <div className="employee-app-container">
        <div className="ground-container">
          <div className="employeeCard">
            <div className="complaint-links-container">
              <div className="header">
                <span className="logo">
                  <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24">
                    <path d="M0 0h24v24H0z" fill="none"></path>
                    <path
                      d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 9h-2V5h2v6zm0 4h-2v-2h2v2z"
                      fill="white"
                    ></path>
                  </svg>
                </span>
                <span className="text">{t("ES_TITLE_FSM")}</span>
              </div>
              <div className="body">
                {canViewInbox && (
                  <span className="link">
                    <Link to={`${matchPath}/inbox`}>{t("ES_TITLE_INBOX")}</Link>
                  </span>
                )}
                {canCreateApplication && (
                  <span className="link">
                    <Link to={`${matchPath}/new-application/`}>{t("ES_TITLE_NEW_DESULDGING_APPLICATION")}</Link>
                  </span>
                )}
                {canSearchApplications && (
                  <span className="link">
                    <Link to={`${matchPath}/search`}>{t("ES_TITILE_SEARCH_APPLICATION")}</Link>
                  </span>
                )}
                {canAccessRegistry && (
                  <span className="link">
                    <Link to={`${matchPath}/registry?selectedTabs=${isDso ? "VEHICLE" : "VENDOR"}`}>{t("ES_TITLE_FSM_REGISTRY")}</Link>
                  </span>
                )}
                {canAccessFstp && (
                  <span className="link">
                    <Link to={`${matchPath}/fstp-inbox`}>{t("ES_TITLE_VEHICLE_LOG")}</Link>
                  </span>
                )}
                {canAccessFstp && (
                  <span className="link">
                    <Link to={`${matchPath}/fstp-operations`}>{t("ES_COMMON_FSTP_OPERATION")}</Link>
                  </span>
                )}
                {canAccessFstp && (
                  <span className="link">
                    <Link to={`${matchPath}/fstp-add-vehicle`}>{t("ES_FSM_ADD_NEW_BUTTON")}</Link>
                  </span>
                )}
                {canViewReports && (
                  <span className="link">
                    <a href={`/${window?.contextPath || "digit-ui"}/employee/reports/search/fsm/FSMDailyDesludingReport`}>{t("ES_TITLE_REPORTS")}</a>
                  </span>
                )}
                {canViewFstpReports && (
                  <span className="link">
                    <a href={`/${window?.contextPath || "digit-ui"}/employee/reports/search/fsm/FSMFSTPPlantWithVehicleLogReport`}>
                      {t("ES_FSM_VIEW_REPORTS_BUTTON")}
                    </a>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
};

const componentsToRegister = {
  SelectPropertySubtype,
  SelectPropertyType,
  SelectPropertyID,
  SelectAddress,
  FSMSelectAddress,
  SelectStreet,
  FSMSelectStreet,
  SelectLandmark,
  FSMSelectLandmark,
  SelectPincode,
  FSMSelectPincode,
  SelectTankSize,
  SelectPitType,
  SelectRoadDetails,
  SelectTripNo,
  SelectGeolocation,
  FSMSelectGeolocation,
  SelectSlumName,
  CheckSlum,
  FSMCard,
  FSMModule,
  FSMLinks,
  SelectChannel,
  SelectName,
  SelectTripData,
  SelectGender,
  SelectPaymentType,
  SelectPaymentPreference,
  FSMEmpInbox: Inbox,
  FSMFstpInbox: FstpInbox,
  FSMNewApplicationEmp: NewApplication,
  FSMEditApplication: EditApplication,
  FSMEmployeeApplicationDetails: EmployeeApplicationDetails,
  FSMFstpOperatorDetails: FstpOperatorDetails,
  FSMResponse: Response,
  FSMApplicationAudit: ApplicationAudit,
  FSMRateView: RateView,
  FSMNewApplicationCitizen: NewApplicationCitizen,
  FSMMyApplications: MyApplications,
  FSMCitizenApplicationDetails: ApplicationDetails,
  FSMSelectRating: SelectRating,
  FSMDsoDashboard: DsoDashboard,
  FSMRegistry,
  AddVendor,
  VendorDetails,
  EditVendor,
  SelectServiceType,
  SelectEkycDropdown,
  VehicleDetails,
  AddVehicle,
  EditVehicle,
  SelectVehicle,
  AddDriver,
  DriverDetails,
  EditDriver,
  FsmBreadCrumb,
  AdvanceCollection,
  SelectTrips,
  PlusMinusInput,
  ConfirmationBox,
  SelectLocalityOrGramPanchayat,
};

export const FSMComponents = {
  ...componentsToRegister,
  FSMCard,
  FSMModule,
  FSMLinks,
};

export { FSMModule, FSMLinks, FSMCard };

export const initFSMComponents = () => {
  Object.entries(componentsToRegister).forEach(([key, value]) => {
    Digit.ComponentRegistryService.setComponent(key, value);
  });
};
