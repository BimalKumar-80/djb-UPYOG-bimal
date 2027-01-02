import React from "react";
import { useTranslation } from "react-i18next";
import {
  Loader,
  CitizenHomeCard,
  WSICon,
  BillsIcon,
  RupeeSymbol,
  DropIcon,
  DocumentIcon,
  PropertyHouse,
  EditIcon,
  Close,
} from "@djb25/digit-ui-react-components";
import CitizenApp from "./pages/citizen";
import EmployeeApp from "./pages/employee";

//Page Components
import WSWaterConnectionDetails from "./pageComponents/WSWaterConnectionDetails";
import WSDocsRequired from "./pageComponents/WSDocsRequired";
import WSSewerageConnectionDetails from "./pageComponents/WSSewerageConnectionDetails";
import WSPlumberPreference from "./pageComponents/WSPlumberPreference";
import WSInfoLabel from "./pageComponents/WSInfoLabel";
import WSActivationDetails from "./pageComponents/WSActivationDetails";
import WSConnectionDetails from "./pageComponents/WSConnectionDetails";
import WSDocumentsRequired from "./pageComponents/WSDocumentsRequired";
import WSPlumberDetails from "./pageComponents/WSPlumberDetails";
import WSRoadCuttingDetails from "./pageComponents/WSRoadCuttingDetails";
import WSPropertyDetails from "./pageComponents/WSPropertyDetails";
import WSConnectionHolderDetails from "./pageComponents/WSConnectionHolderDetails";
import WSActivationConnectionDetails from "./pageComponents/WSActivationConnectionDetails";
import WSActivationPlumberDetails from "./pageComponents/WSActivationPlumberDetails";
import WSActivationPageDetails from "./pageComponents/WSActivationPageDetails";
import WSActivationCommentsDetails from "./pageComponents/WSActivationCommentsDetails";
import WSActivationSupportingDocuments from "./pageComponents/WSActivationSupportingDocuments";
import WSDocumentsEmployee from "./pageComponents/WSDocumentsEmployee";
import WSEditConnectionDetails from "./pageComponents/WSEditConnectionDetails";
import WSDisconnectionDocsRequired from "./pageComponents/WSDisconnectionDocsRequired";
import WSDisconnectionKNumber from "./pageComponents/WSDisconnectionKNumber";
import WSDisconnectionConsumerDetails from "./pageComponents/WSDisconnectionConsumerDetails";
import WSDisconnectionForm from "./pageComponents/WSDisconnectionForm";
import WSRestorationForm from "./pageComponents/WSRestorationForm";
import WSDisconnectionDocumentsForm from "./pageComponents/WSDisconnectionDocumentsForm";
import WSDisconnectAcknowledgement from "./pageComponents/WSDisconnectAcknowledgement";
import WSRestorationAcknowledgement from "./pageComponents/WSRestorationAcknowledgement";
import WSDisconnectionAppDetails from "./pageComponents/WSDisconnectionAppDetails";
import WSBankDetails from "./pageComponents/WSBankDetails";
import WSDeclaration from "./pageComponents/WSDeclaration";
import WSDjbEmployee from "./pageComponents/WSDjbEmployee";
import WSDivyangjan from "./pageComponents/WSDivyangjan";
import WSRainWaterHarvesting from "./pageComponents/WSRainWaterHarvesting";
import WSSewerTreatmentPlant from "./pageComponents/WSSewerTreatmentPlant";
import WSPropertyWaterConnection from "./pageComponents/WSPropertyWaterConnection";

//Components
import WSInbox from "./components/WSInbox";
import BillAmendmentCard from "./components/BillAmendmentCard";
import SearchApplication from "./components/SearchApplication";
import SearchWaterConnection from "./components/SearchWaterConnection";
import BulkBillSearch from "./components/SearchWaterConnection/BulkBillSearch";
import WSCard from "./components/WSCard";
import SWCard from "./components/SWCard";
import BillIAmendMentInbox from "./components/BillIAmendMentInbox";
import SearchBillAmendment from "./components/SearchBillAmendment";

//Citizen Components
import WSCreate from "./pages/citizen/WSCreate";
import WSDisconnection from "./pages/citizen/WSDisconnection";
import WSRestoration from "./pages/citizen/WSRestoration";
import SearchConnectionComponent from "./pages/citizen/SearchConnection";
import SearchResultsComponent from "./pages/citizen/SearchResults";
import WSCitizenApplicationDetails from "./pages/citizen/WSApplicationDetails";
import WSAdditionalDetails from "./pages/citizen/WSMyApplications/additionalDetails";
import WSCitizenConnectionDetails from "./pages/citizen/MyConnection/ConnectionDetails";
import WSCitizenConsumptionDetails from "./pages/citizen/MyConnection/ConsumptionDetails";
import WSMyPayments from "./pages/citizen/MyPayment";
import WSCitizenEditApplication from "./pages/citizen/EditApplication";
import WSReSubmitDisconnectionApplication from "./pages/citizen/ReSubmitDisconnection";
import WSCheckPage from "./pages/citizen/WSCreate/CheckPage";
import WSMyConnections from "./pages/citizen/MyConnection";
import WSAcknowledgement from "./pages/citizen/WSCreate/WSAcknowledgement";
import WSDisconnectionCheckPage from "./pages/citizen/WSDisconnection/CheckPage";
import WSRestorationCheckPage from "./pages/citizen/WSRestoration/CheckPage";
import WSReSubmitDisconnectionCheckPage from "./pages/citizen/ReSubmitDisconnection/CheckPage";
import WNSMyBillsComponent from "./pages/citizen/WnSMyBills";
import WSInfoPage from "./pages/citizen/WSInfoPage";
import WSPropertyLocationDetails from "./pageComponents/WSPropertyLocationDetails";

//Employee Components
import ApplicationBillAmendment from "./pages/employee/ApplicationBillAmendment";
import RequiredDocuments from "./pages/employee/RequiredDocuments";
import NewApplication from "./pages/employee/NewApplication";
import ApplicationDetails from "./pages/employee/ApplicationDetails";
import GetConnectionDetails from "./pages/employee/connectionDetails/connectionDetails";
import ActivateConnection from "./pages/employee/ActivateConnection";
import ApplicationDetailsBillAmendment from "./pages/employee/ApplicationDetailsBillAmendment";
import Search from "./pages/employee/search";
import SearchWater from "./pages/employee/SearchWater";
import WSEditApplication from "./pages/employee/EditApplication";
import ConsumptionDetails from "./pages/employee/connectionDetails/ConsumptionDetails";
import ModifyApplication from "./pages/employee/ModifyApplication";
import EditModifyApplication from "./pages/employee/EditModifyApplication";
import MutationApplication from "./pages/employee/MutationApplication";
import DisconnectionApplication from "./pages/employee/DisconnectionApplication";
import RestorationApplication from "./pages/employee/RestorationApplication";
import WSEditApplicationByConfig from "./pages/employee/EditApplication/WSEditApplicationByConfig";
import GetDisconnectionDetails from "./pages/employee/DisconnectionDetails";
import ModifyApplicationDetails from "./pages/employee/ModifyApplicationDetails";
import EditDisconnectionApplication from "./pages/employee/EditDisconnectionApplication";
import EditDisconnectionByConfig from "./pages/employee/EditDisconnectionApplication/EditDisconnectionByConfig";
import ResubmitDisconnection from "./pages/employee/EditDisconnectionApplication/ResubmitDisconnection";
//import IntegratedBill from "./pages/employee/SearchWaterConnectionIntegrated";
import SearchWaterConnectionIntegrated from "./pages/employee/SearchWaterConnectionIntegrated";
import SearchIntegrated from "./pages/employee/SearchIntegrated";
import SearchWaterConnectionViewIntegrated from "./pages/employee/SearchWaterConnection/SearchWaterConnectionViewIntegrated";
import BulkBillGeneration from "./pages/employee/BulkBillGeneration";
import OLDApplication from "./pages/employee/OLD";
import WSExecuteDisconnection from "./pages/employee/ExecuteDisconnection/WSExecuteDisconnection";
import WSFieldInspection from "./pages/employee/WSFieldInspection";
import WSMutationPostVerification from "./pages/employee/WSMutationPostVerification";
import WSAddMeterReadingDeatils from "./pageComponents/WSAddMeterReadingDeatils";

export const WSModule = ({ stateCode, userType, tenants }) => {
  const tenantId = Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code || Digit.ULBService.getCurrentTenantId();
  const moduleCode = ["ws", "pt", "common", tenantId, "bill-amend", "abg"];
  const { path } = Digit.Hooks.useModuleBasePath();
  const language = Digit.StoreData.getCurrentLanguage();
  const { isLoading } = Digit.Services.useStore({
    stateCode,
    moduleCode,
    language,
  });

  Digit.SessionStorage.set("WS_TENANTS", tenants);
  Digit.SessionStorage.set("PT_TENANTS", tenants);

  initWSComponents();

  if (isLoading) {
    return <Loader type="page" />;
  }

  if (userType === "citizen") {
    return <CitizenApp path={path} stateCode={stateCode} />;
  }

  return <EmployeeApp path={path} stateCode={stateCode} />;
};

export const WSLinks = ({ matchPath, userType }) => {
  const { t } = useTranslation();

  const links = [
    {
      link: `${matchPath}/my-bills`,
      i18nKey: t("ACTION_TEST_WNS_MY_BILLS"),
      description: t("WS_HOME_MY_BILLS_DESC", "See and pay your water bills"),
      Icon: <BillsIcon />,
    },
    {
      link: `${matchPath}/my-payments`,
      i18nKey: t("ACTION_TEST_MY_PAYMENTS"),
      description: t("WS_HOME_MY_PAYMENTS_DESC", "See your payments and receipts"),
      Icon: <RupeeSymbol />,
    },
    {
      link: `${matchPath}/info`,
      i18nKey: t("ACTION_TEST_APPLY_NEW_CONNECTION"),
      description: t("WS_HOME_INFO_DESC", "Apply for water or sewer service"),
      Icon: <DropIcon />,
    },
    // {
    //   link: `${matchPath}/search`,
    //   i18nKey: t("ACTION_TEXT_WS_SEARCH_AND_PAY"),
    // },
    {
      link: `${matchPath}/my-applications`,
      i18nKey: t("ACTION_TEXT_WS_MY_APPLICATION"),
      description: t("WS_HOME_MY_APPLICATIONS_DESC", "Track the applications you made"),
      Icon: <DocumentIcon />,
    },
    {
      link: `${matchPath}/my-connections`,
      i18nKey: t("ACTION_TEXT_WS_MY_CONNECTION"),
      description: t("WS_HOME_MY_CONNECTIONS_DESC", "See your connections and their details"),
      Icon: <PropertyHouse />,
    },
    {
      link: `${matchPath}/mutation-application`,
      i18nKey: t("WS_APPLY_MUTATION"),
      description: t("WS_HOME_MUTATION_APPLICATION_DESC", "Change the name on a connection"),
      Icon: <EditIcon />,
    },
    {
      link: `${matchPath}/disconnect-application`,
      i18nKey: t("WS_DISCONNECTION", "Apply for Disconnection"),
      description: t("WS_HOME_DISCONNECT_APPLICATION_DESC", "Close a connection you no longer need"),
      Icon: <Close />,
    },
    // {
    //   link: `${matchPath}/restore-application/k-number`,
    //   i18nKey: t("WS_RECONNECTION") || "Apply Reconnection",
    // },
    // {
    //   link: `${matchPath}/bill-amendment`,
    //   i18nKey: t("WS_APPLY_BILL_AMENDMENT") || "Apply for Bill Amendment",
    // },
  ];

  return <CitizenHomeCard header={t("ACTION_TEST_WATER_AND_SEWERAGE")} links={links} Icon={() => <WSICon />} />;
};

// export the components outside of module to enable and access of module
export const WSComponents = {
  WSCard,
  WSModule,
  WSLinks,
};

const componentsToRegister = {
  WSModule,
  WSLinks,

  // PageComponents
  WSServiceName: WSConnectionDetails,
  WSWaterConnectionDetails,
  WSPropertyLocationDetails,
  WSPropertyWaterConnection,
  WSDocsRequired,
  WSDocumentDetails: WSDocumentsEmployee,
  WSSewerageConnectionDetails,
  WSPlumberPreference,
  WSConnectionHolder: WSConnectionHolderDetails,
  WSInfoLabel,
  WSActivationDetails,
  WSConnectionDetails,
  WSDocumentsRequired,
  WSPlumberDetails,
  WSRoadCuttingDetails,
  WSPropertyDetails,
  WSConnectionHolderDetails,
  WSActivationConnectionDetails,
  WSActivationPlumberDetails,
  WSActivationPageDetails,
  WSActivationCommentsDetails,
  WSActivationSupportingDocuments,
  WSDocumentsEmployee,
  WSEditConnectionDetails,
  WSDisconnectionDocsRequired,
  WSDisconnectionKNumber,
  WSDisconnectionConsumerDetails,
  WSDisconnectionForm,
  WSRestorationForm,
  WSDisconnectionDocumentsForm,
  WSDisconnectAcknowledgement,
  WSRestorationAcknowledgement,
  WSDisconnectionAppDetails,
  WSBankDetails,
  WSDeclaration,
  WSDjbEmployee,

  //Components
  WSInbox,
  BillAmendmentCard,
  WSSearchApplication: SearchApplication,
  WSSearchWaterConnection: SearchWaterConnection,
  WSBulkBillSearch: BulkBillSearch,
  WSCard,
  SWCard,
  WSBillIAmendMentInbox: BillIAmendMentInbox,
  WSSearchBillAmendment: SearchBillAmendment,

  //Citizen Components
  WSCreate: WSCreate,
  WSDisconnection: WSDisconnection,
  WSRestoration: WSRestoration,
  WSSearchConnectionComponent: SearchConnectionComponent,
  WSSearchResultsComponent: SearchResultsComponent,
  WSCitizenApplicationDetails: WSCitizenApplicationDetails,
  WSAdditionalDetails: WSAdditionalDetails,
  WSMyConnections: WSMyConnections,
  WSCitizenConnectionDetails: WSCitizenConnectionDetails,
  WSCitizenConsumptionDetails: WSCitizenConsumptionDetails,
  WSMyPayments: WSMyPayments,
  WSCitizenEditApplication: WSCitizenEditApplication,
  WSReSubmitDisconnectionApplication: WSReSubmitDisconnectionApplication,
  WNSMyBillsComponent: WNSMyBillsComponent,
  WSInfoPage: WSInfoPage,
  WSCheckPage,
  WSAcknowledgement,
  WSDisconnectionCheckPage,
  WSRestorationCheckPage,
  WSReSubmitDisconnectionCheckPage,

  //Employee Components
  WSApplicationBillAmendment: ApplicationBillAmendment,
  WSRequiredDocuments: RequiredDocuments,
  WSNewApplication: NewApplication,
  WSApplicationDetails: ApplicationDetails,
  WSGetConnectionDetails: GetConnectionDetails,
  WSActivateConnection: ActivateConnection,
  WSApplicationDetailsBillAmendment: ApplicationDetailsBillAmendment,
  WSSearch: Search,
  WSSearchWater: SearchWater,
  WSEditApplication: WSEditApplication,
  WSConsumptionDetails: ConsumptionDetails,
  WSModifyApplication: ModifyApplication,
  WSEditModifyApplication: EditModifyApplication,
  WSMutationApplication: MutationApplication,
  WSDisconnectionApplication: DisconnectionApplication,
  WSRestorationApplication: RestorationApplication,
  WSEditApplicationByConfig: WSEditApplicationByConfig,
  WSGetDisconnectionDetails: GetDisconnectionDetails,
  WSModifyApplicationDetails: ModifyApplicationDetails,
  WSEditDisconnectionApplication: EditDisconnectionApplication,
  WSEditDisconnectionByConfig: EditDisconnectionByConfig,
  WSResubmitDisconnection: ResubmitDisconnection,
  WSSearchWaterConnectionIntegrated: SearchWaterConnectionIntegrated,
  WSSearchIntegrated: SearchIntegrated,
  WSSearchWaterConnectionViewIntegrated: SearchWaterConnectionViewIntegrated,
  WSBulkBillGeneration: BulkBillGeneration,
  WSOLDApplication: OLDApplication,
  WSDivyangjan: WSDivyangjan,
  WSRainWaterHarvesting: WSRainWaterHarvesting,
  WSSewerTreatmentPlant: WSSewerTreatmentPlant,
  WSExecuteDisconnection: WSExecuteDisconnection,
  WSFieldInspection: WSFieldInspection,
  WSMutationPostVerification: WSMutationPostVerification,
  WSAddMeterReadingDeatils: WSAddMeterReadingDeatils,
  WSAddMeterReadingDetails: WSAddMeterReadingDeatils,
};

export const initWSComponents = () => {
  Object.entries(componentsToRegister).forEach(([key, value]) => {
    Digit.ComponentRegistryService.setComponent(key, value);
  });
};
