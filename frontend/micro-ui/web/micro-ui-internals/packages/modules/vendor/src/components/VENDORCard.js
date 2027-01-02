import React from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { EmployeeModuleCard, PropertyHouse } from "@djb25/digit-ui-react-components";

const VENDORCard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const isCitizen = window.location.pathname.toLowerCase().includes("citizen");
  const tenantId = Digit.ULBService.getStateId();

  // Vendor total count
  const { data: vendorCountData } = useQuery({
    queryKey: ["VENDOR_CARD_VENDOR_COUNT", tenantId],
    queryFn: () => Digit.FSMService.vendorSearch(tenantId, { status: "ACTIVE", limit: 1, offset: 0 }),
    enabled: true,
    staleTime: 30000,
  });

  // Driver total count
  const { data: driverCountData } = useQuery({
    queryKey: ["VENDOR_CARD_DRIVER_COUNT", tenantId],
    queryFn: () => Digit.FSMService.driverSearch(tenantId, { status: "ACTIVE", limit: 1, offset: 0 }),
    enabled: true,
    staleTime: 30000,
  });

  // Vehicle total count
  const { data: vehicleCountData } = useQuery({
    queryKey: ["VENDOR_CARD_VEHICLE_COUNT", tenantId],
    queryFn: () => Digit.FSMService.vehiclesSearch(tenantId, { status: "ACTIVE", limit: 1, offset: 0 }),
    enabled: true,
    staleTime: 30000,
  });

  // Supervisor total count
  const { data: supervisorCountData } = useQuery({
    queryKey: ["VENDOR_CARD_SUPERVISOR_COUNT", tenantId],
    queryFn: () => Digit.FSMService.supervisorSearch(tenantId, { status: "ACTIVE,DISABLED", limit: 1, offset: 0 }),
    enabled: true,
    staleTime: 30000,
  });

  // Surveyor total count
  const { data: surveyorCountData } = useQuery({
    queryKey: ["VENDOR_CARD_SURVEYOR_COUNT", tenantId],
    queryFn: () => Digit.FSMService.surveyorSearch(tenantId, { status: "ACTIVE,DISABLED", limit: 1, offset: 0 }),
    enabled: true,
    staleTime: 30000,
  });

  let hasAccess = Digit.Utils.vendorAccess() || Digit.UserService.hasAccess(["WT_VENDOR", "MT_VENDOR"]);

  if (isCitizen) {
    hasAccess = Digit.UserService.hasAccess(["WT_VENDOR", "EKYC_VENDOR", "EKYC_SUPERVISOR"]);
  }

  if (!hasAccess) return null;

  const links = [
    {
      label: t("VENDOR_NEW_REGISTERATION", "New Vendor Registration"),
      link: isCitizen ? `/digit-ui/citizen/vendor/registry/new-vendor` : `/digit-ui/employee/vendor/registry/new-vendor`,
      description: t("VENDOR_EMP_NEW_DESC", "Register a new vendor"),
    },
    {
      label: t("SEARCH_VENDOR", "Vendor Service Search"),
      link: isCitizen ? `/digit-ui/citizen/vendor/search-vendor` : `/digit-ui/employee/vendor/search-vendor`,
      description: t("VENDOR_HOME_SEARCH_DESC", "Search and manage vendors"),
    },
  ];

  const VENDORRole = Digit.UserService.hasAccess(["WT_VENDOR"]);

  const propsForModuleCard = {
    Icon: <PropertyHouse />,
    moduleName: t("TITLE_VENDOR_MANAGEMENT"),
    kpis: [
      {
        count: vendorCountData?.totalCount ?? 0,
        label: t("VENDOR_TOTAL_VENDORS", "Total Vendors"),
        link: isCitizen ? `/digit-ui/citizen/vendor/search-vendor` : `/digit-ui/employee/vendor/search-vendor`,
      },
    ],
    links: links.filter((link) => !link?.role || VENDORRole),
    ...(isCitizen
      ? {
          onDetailsClick: () => navigate("/digit-ui/citizen/vendor/search-vendor"),
        }
      : {}),
  };

  if (isCitizen) {
    return (
      <div className="wt-citizen-card-premium">
        <EmployeeModuleCard {...propsForModuleCard} />
      </div>
    );
  }

  return <EmployeeModuleCard {...propsForModuleCard} />;
};

export default VENDORCard;
