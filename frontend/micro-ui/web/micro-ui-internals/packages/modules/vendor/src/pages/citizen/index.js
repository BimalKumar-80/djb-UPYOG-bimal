import {
  AppContainer,
  ModuleHeader,
  ArrowLeft,
  HomeIcon,
  CitizenHomeCard,
  VendorManagementIcon,
  PropertyHouse,
  LayoutWrapper,
  NotFound,
} from "@djb25/digit-ui-react-components";
import React from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Routes, useMatch, useLocation, Route } from "react-router-dom";

import AddSurveyor from "../../components/RegisterSurveyor/AddSurveyor";
import EditSurveyor from "../../components/RegisterSurveyor/EditSurveyor";
import SurveyorDetails from "../../components/RegisterSurveyor/SurveyorDetails";
import EditSupervisor from "../../components/RegisterSupervisor/EditSupervisor";
import AddSupervisor from "../../components/RegisterSupervisor/AddSupervisor";
import SupervisorDetails from "../../components/RegisterSupervisor/SupervisorDetails";
import SearchVendor from "../../components/SearchVendor/Index";
import VENDORCreate from "../../components/Create";
import VendorDetails from "../../components/RegisterVendor/VendorDetails";
import PermissionGuard from "../../config/PermissionGuard";
import { VENDOR_PERMISSIONS } from "../../config/accessControl";

const CitizenVendorApp = () => {
  const { t } = useTranslation();
  const location = useLocation();

  const match = useMatch("/digit-ui/citizen/vendor/*");
  const path = match?.pathnameBase || "/digit-ui/citizen/vendor";

  const getDynamicBreadcrumbs = () => {
    const pathname = location.pathname;

    let crumbs = [
      {
        icon: HomeIcon,
        path: "/digit-ui/citizen",
      },
      {
        label: t("CITIZEN_VENDOR"),
        path: "/digit-ui/citizen/vendor",
      },
    ];

    // Inbox / Booking Section
    if (pathname.includes("/inbox")) {
      let label = "ES_COMMON_INBOX";

      if (pathname.includes("/mt/inbox")) {
        crumbs = [
          {
            icon: HomeIcon,
            path: "/digit-ui/citizen",
          },
          {
            label: t("ACTION_TEST_MT"),
            path: `${path}/mt-Vendor`,
          },
        ];
      }

      crumbs.push({
        label: t(label),
      });
    } else if (pathname.includes("/my-bookings")) {
      let label = "WT_SEARCH_BOOKINGS";

      if (pathname.includes("/mt/my-bookings")) {
        label = "MT_SEARCH_BOOKINGS";
      }

      crumbs.push({
        label: t(label),
      });
    } else if (pathname.includes("/status")) {
      crumbs.push({
        label: t("WT_MY_APPLICATIONS"),
      });
    } else if (pathname.includes("/booking/") || pathname.includes("/booking-details") || pathname.includes("/bookingsearch/booking-details")) {
      crumbs.push({
        label: t("ES_COMMON_INBOX"),
        path: pathname.includes("/mt/") ? `${path}/mt/inbox` : `${path}/inbox`,
      });

      crumbs.push({
        label: t("WT_BOOKING_DETAILS"),
      });
    }

    // Registry Section
    const registryBreadcrumbs = [
      {
        match: "/registry/new-vendor",
        label: "ES_FSM_REGISTRY_TITLE_NEW_VENDOR",
      },
      {
        match: "/search-vendor",
        label: "SEARCH_VENDOR",
      },
      {
        match: "/registry/new-driver",
        label: "ES_FSM_REGISTRY_TITLE_NEW_DRIVER",
      },
      {
        match: ["/registry/vehicle-details", "/registry/modify-vehicle/"],
        label: "VENDOR_VEHICLE_DETAILS",
      },
      {
        match: "/registry/new-vehicle",
        label: "ES_FSM_REGISTRY_TITLE_NEW_VEHICLE",
      },
      {
        match: ["/registry/driver-details", "/registry/modify-driver/"],
        label: "VENDOR_DRIVER_DETAILS",
      },
      {
        match: "/registry/additionaldetails",
        label: "VENDOR_ADDITIONAL_DETAILS",
      },
      {
        match: "/registry/new-supervisor",
        label: "ES_FSM_REGISTRY_TITLE_NEW_SUPERVISOR",
      },
      {
        match: ["/registry/supervisor-details", "/registry/modify-supervisor/"],
        label: "VENDOR_SUPERVISOR_DETAILS",
      },
      {
        match: "/registry/new-surveyor",
        label: "ES_FSM_REGISTRY_TITLE_NEW_SURVEYOR",
      },
      {
        match: ["/registry/surveyor-details", "/registry/modify-surveyor/"],
        label: "VENDOR_SURVEYOR_DETAILS",
      },
    ];

    const matchedRegistryBreadcrumb = registryBreadcrumbs.find(({ match }) => {
      if (Array.isArray(match)) {
        return match.some((item) => pathname.includes(item));
      }

      return pathname.includes(match);
    });

    if (matchedRegistryBreadcrumb) {
      crumbs.push({
        label: t(matchedRegistryBreadcrumb.label),
      });
    }

    return crumbs;
  };

  const AddDriver = Digit.ComponentRegistryService.getComponent("AddDriver");
  const DriverDetails = Digit.ComponentRegistryService.getComponent("DriverDetails");
  const AddVehicle = Digit.ComponentRegistryService.getComponent("AddVehicle");
  const VehicleDetails = Digit.ComponentRegistryService.getComponent("VehicleDetails");
  const EditDriver = Digit.ComponentRegistryService.getComponent("EditDriver");
  const EditVehicle = Digit.ComponentRegistryService.getComponent("EditVehicle");

  const hasVendorAccess = Digit.UserService.hasAccess(["WT_VENDOR", "EKYC_VENDOR", "EKYC_SUPERVISOR"]);

  return (
    <AppContainer>
      <div className="ground-container employee-app-container form-container">
        <ModuleHeader
          leftContent={
            <React.Fragment>
              <ArrowLeft className="icon" />
              {t("CS_COMMON_BACK")}
            </React.Fragment>
          }
          onLeftClick={() => window.history.back()}
          breadcrumbs={getDynamicBreadcrumbs()}
        />

        <Routes>
          <Route
            path="search-vendor"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.SEARCH_VENDOR]}>
                <LayoutWrapper layoutClass="normal">
                  <SearchVendor parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/vendor-details/:id"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.VENDOR_DETAILS_VIEW]}>
                <LayoutWrapper layoutClass="normal">
                  <VendorDetails parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/driver-details/:id"
            element={
              <LayoutWrapper layoutClass="action">
                <DriverDetails parentRoute={path} />
              </LayoutWrapper>
            }
          />

          <Route
            path="registry/modify-driver/:id"
            element={
              <LayoutWrapper layoutClass="action">
                <EditDriver parentRoute={path} />
              </LayoutWrapper>
            }
          />

          <Route
            path="registry/vehicle-details/:id"
            element={
              <LayoutWrapper layoutClass="action">
                <VehicleDetails parentRoute={path} />
              </LayoutWrapper>
            }
          />

          <Route
            path="registry/modify-vehicle/:id"
            element={
              <LayoutWrapper layoutClass="action">
                <EditVehicle parentRoute={path} />
              </LayoutWrapper>
            }
          />

          <Route
            path="registry/new-driver"
            element={
              <LayoutWrapper layoutClass="action">
                <AddDriver parentRoute={path} />
              </LayoutWrapper>
            }
          />

          <Route
            path="registry/new-vehicle"
            element={
              <LayoutWrapper layoutClass="action">
                <AddVehicle parentRoute={path} />
              </LayoutWrapper>
            }
          />

          <Route
            path="registry/new-supervisor"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.ADD_SUPERVISOR]}>
                <LayoutWrapper layoutClass="action">
                  <AddSupervisor parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/additionaldetails/*"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.ADDITIONAL_DETAILS]}>
                <LayoutWrapper layoutClass={location.pathname.includes("/info") ? "action" : "normal"}>
                  <VENDORCreate parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/supervisor-details/:id"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.SUPERVISOR_DETAILS_VIEW]}>
                <LayoutWrapper layoutClass="action">
                  <SupervisorDetails parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/modify-supervisor/:id"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.ADD_SUPERVISOR]}>
                <LayoutWrapper layoutClass="action">
                  <EditSupervisor parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/new-surveyor"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.ADD_SURVEYOR]}>
                <LayoutWrapper layoutClass="action">
                  <AddSurveyor parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/modify-surveyor/:id"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.ADD_SURVEYOR]}>
                <LayoutWrapper layoutClass="action">
                  <EditSurveyor parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            path="registry/surveyor-details/:id"
            element={
              <PermissionGuard permissions={[VENDOR_PERMISSIONS.SURVEYOR_DETAILS_VIEW]}>
                <LayoutWrapper layoutClass="action">
                  <SurveyorDetails parentRoute={path} />
                </LayoutWrapper>
              </PermissionGuard>
            }
          />

          <Route
            index
            element={
              hasVendorAccess ? (
                <div
                  style={{
                    display: "flex",
                    gap: "24px",
                    flexWrap: "wrap",
                    width: "100%",
                    padding: "8px 0",
                  }}
                >
                  <CitizenHomeCard
                    header={t("TITLE_VENDOR_MANAGEMENT")}
                    links={[
                      {
                        i18nKey: t("SEARCH_VENDOR", "Vendor Service Search"),
                        description: t("VENDOR_HOME_SEARCH_DESC", "Search and manage vendors"),
                        Icon: <VendorManagementIcon />,
                        link: `${path}/search-vendor`,
                      },
                    ]}
                    Icon={() => <PropertyHouse className="fill-path-primary-main" />}
                  />
                </div>
              ) : (
                <Navigate to="/digit-ui/user/login" state={{ from: path, role: "CITIZEN_VENDOR" }} replace />
              )
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </AppContainer>
  );
};

export default CitizenVendorApp;
