import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRightInbox, ShippingTruck, EmployeeModuleCard, AddNewIcon, ViewReportIcon, InboxIcon } from "@djb25/digit-ui-react-components";
import { checkForEmployee, getFSMRolePermissions } from "../utils";
const ArrowRight = ({ to }) => (
  <Link to={to}>
    <ArrowRightInbox />
  </Link>
);

const FSMCard = () => {
  const { t } = useTranslation();
  const permissions = getFSMRolePermissions();
  const {
    isSuperUser,
    isFsmAdmin,
    isCreator,
    isEditor,
    isViewer,
    isCollector,
    isDso,
    isFstpOperator,
    isGenericEmployee,
    canViewInbox,
    canSearchApplications,
    canCreateApplication,
    canAccessRegistry,
    canAccessFstp,
    canViewReports,
    canViewFstpReports,
  } = permissions;

  const [total, setTotal] = useState("-");

  // Septage ready for Disposal ( 10 KL)
  // Septage disposed today ( 50 KL)
  const tenantId = Digit.ULBService.getCurrentTenantId();

  // TO DO get day time

  if (!Digit.Utils.fsmAccess()) {
    return null;
  }

  const config = {
    enabled: isFstpOperator ? true : false,
    select: (data) => {
      const info = data.vehicleTrip.reduce(
        (info, trip) => {
          const totalVol = trip.tripDetails.reduce((vol, details) => details.volume + vol, 0);
          info[t("ES_READY_FOR_DISPOSAL")] += totalVol / 1000;
          return info;
        },
        { [t("ES_READY_FOR_DISPOSAL")]: 0 },
      );
      info[t("ES_READY_FOR_DISPOSAL")] = `(${info[t("ES_READY_FOR_DISPOSAL")]} KL)`;
      return info;
    },
  };

  const {
    isLoading,
    data: info,
    isSuccess,
  } = Digit.Hooks.fsm.useVehicleSearch({
    tenantId,
    filters: { applicationStatus: "WAITING_FOR_DISPOSAL" },
    config,
  });

  const filters = {
    sortBy: "createdTime",
    sortOrder: "DESC",
    total: true,
  };

  const getUUIDFilter = () => {
    if (isEditor || isCreator || isViewer || isCollector || isFsmAdmin || isGenericEmployee) {
      return { uuid: { code: "ASSIGNED_TO_ALL", name: t("ES_INBOX_ASSIGNED_TO_ALL") } };
    }
    return { uuid: { code: "ASSIGNED_TO_ME", name: t("ES_INBOX_ASSIGNED_TO_ME") } };
  };

  const { data: inbox, isFetching: pendingApprovalRefetching } = Digit.Hooks.fsm.useInbox(
    tenantId,
    { ...filters, limit: 10, offset: 0, ...getUUIDFilter() },
    {
      enabled: canViewInbox,
    },
    isDso,
  );

  const inboxTotal = inbox?.totalCount || 0;

  useEffect(() => {
    setTotal((currentTotal) => (currentTotal === inboxTotal ? currentTotal : inboxTotal));
  }, [inboxTotal]);

  const allFSMLinks = [
    canViewInbox && {
      count: total,
      label: t("ES_COMMON_INBOX"),
      link: `/digit-ui/employee/fsm/inbox`,
      description: t("FSM_EMP_INBOX_DESC", "Check and act on applications"),
    },
    canCreateApplication && {
      label: t("ES_TITLE_NEW_DESULDGING_APPLICATION"),
      link: `/digit-ui/employee/fsm/new-application`,
      description: t("FSM_EMP_NEW_APPLICATION_DESC", "Apply for a citizen"),
    },
    canSearchApplications && {
      label: t("ES_TITILE_SEARCH_APPLICATION"),
      link: `/digit-ui/employee/fsm/search`,
      description: t("FSM_EMP_SEARCH_DESC", "Find an application and its status"),
    },
    canAccessRegistry && {
      label: t("ES_TITLE_FSM_REGISTRY"),
      link: `/digit-ui/employee/fsm/registry?selectedTabs=${isDso ? "VEHICLE" : "VENDOR"}`,
      description: t("FSM_EMP_REGISTRY_DESC", "Vendors, vehicles and drivers"),
    },
    canAccessFstp && {
      label: t("ES_TITLE_VEHICLE_LOG"),
      link: `/digit-ui/employee/fsm/fstp-inbox`,
      description: t("FSM_EMP_VEHICLE_LOG_DESC", "Trips that reached the treatment plant"),
    },
    canAccessFstp && {
      label: t("ES_COMMON_FSTP_OPERATION"),
      link: `/digit-ui/employee/fsm/fstp-operations`,
      description: t("FSM_EMP_OPERATIONS_DESC", "Record work at the treatment plant"),
    },
    canAccessFstp && {
      label: t("ES_FSM_ADD_NEW_BUTTON"),
      link: `/digit-ui/employee/fsm/fstp-add-vehicle`,
      description: t("FSM_EMP_ADD_VEHICLE_DESC", "Add a vehicle to the log"),
    },
    // canViewReports && {
    //   label: t("ES_TITLE_REPORTS"),
    //   link: `/${window?.contextPath || "digit-ui"}/employee/reports/search/fsm/FSMDailyDesludingReport`,
    // },
    // canViewFstpReports && {
    //   label: t("ES_FSM_VIEW_REPORTS_BUTTON"),
    //   link: `/${window?.contextPath || "digit-ui"}/employee/reports/search/fsm/FSMFSTPPlantWithVehicleLogReport`,
    // },
  ].filter(Boolean);

  if (allFSMLinks.length === 0) {
    return null;
  }

  const kpis = canViewInbox
    ? [
        {
          count: total,
          label: t("TOTAL_FSM"),
          link: `/digit-ui/employee/fsm/inbox`,
        },
        {
          label: t("TOTAL_NEARING_SLA"),
          link: `/digit-ui/employee/fsm/inbox`,
        },
      ]
    : isFstpOperator
      ? [
          {
            count: info?.[t("ES_READY_FOR_DISPOSAL")] || "-",
            label: t("ES_TITLE_VEHICLE_LOG"),
            link: `/digit-ui/employee/fsm/fstp-inbox`,
          },
        ]
      : [];

  const propsForModuleCard = {
    Icon: <ShippingTruck />,
    moduleName: isFstpOperator && !isFsmAdmin && !isCreator && !isEditor ? t("ES_TITLE_VEHICLE_LOG") : t("ES_TITLE_FAECAL_SLUDGE_MGMT"),
    kpis,
    links: allFSMLinks,
  };

  return <EmployeeModuleCard {...propsForModuleCard} FsmHideCount={true} />;
};
export default FSMCard;
