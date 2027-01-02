import React from "react";
import { AppContainer, PrivateRoute, ModuleHeader, ArrowLeft, HomeIcon, LayoutWrapper, ModuleNav } from "@djb25/digit-ui-react-components";

import { useTranslation } from "react-i18next";
import { useLocation, Navigate, Routes, Route } from "react-router-dom";

import Review from "../../components/Review";
import AssignEkyc from "../../components/AssignEkyc";
import SurveyorDetailsCard from "../../components/SurveyorDetailsCard";
import SupervisorDetailsCard from "../../components/SupervisorDetailsCard";
import VendorDetailsCard from "../../components/VendorDetailsCard";
import EkycStatus from "./EkycStatus";
import Inbox from "../../components/Inbox";
import PermissionGuard from "../../components/PermissionGuard";
import { EKYC_PERMISSIONS } from "../../config/accessControl";
import DataReport from "../../components/DataReport";
import { getCitizenLinks } from "../../config/citizenLinks";

const CitizenApp = () => {
  const { t } = useTranslation();
  const location = useLocation();

  const roles =
    Digit.SessionStorage.get("User")?.info?.roles?.map((ele) => ele.code) || [];

  sessionStorage.removeItem("revalidateddone");

  // --------------------------------------------------
  // BREADCRUMBS
  // --------------------------------------------------

  const getDynamicBreadcrumbs = () => {
    const pathname = location.pathname;

    const crumbs = [
      { icon: HomeIcon, path: "/digit-ui/citizen" },
      {
        label: t("EKYC_MODULE_NAME"),
        path: "/digit-ui/citizen/ekyc",
      },
    ];

    if (pathname.includes("/create-kyc")) {
      crumbs.push({ label: t("EKYC_CREATE_KYC") });
    } else if (pathname.includes("/aadhaar-verification")) {
      crumbs.push({ label: t("EKYC_AADHAAR_VERIFICATION") });
    } else if (pathname.includes("/review")) {
      crumbs.push({
        label: t("EKYC_INBOX"),
        path: "/digit-ui/citizen/ekyc/inbox",
      });
      crumbs.push({ label: t("EKYC_REVIEW") });
    } else if (pathname.includes("/inbox")) {
      crumbs.push({ label: t("EKYC_INBOX") });
    } else if (pathname.includes("/supervisor-dashboard")) {
      crumbs.push({ label: t("EKYC_SUPERVISOR_DASHBOARD") });
    } else if (pathname.includes("/surveyor-dashboard")) {
      crumbs.push({ label: t("EKYC_SURVEYOR_DASHBOARD") });
    } else if (pathname.includes("/vendor-dashboard")) {
      crumbs.push({
        label: t("EKYC_VENDOR_DASHBOARD") || "Vendor Dashboard",
      });
    } else if (pathname.includes("/assign")) {
      crumbs.push({ label: t("EKYC_ASSIGN") });
    } else if (
      pathname.includes("/status/") ||
      /^\/digit-ui\/citizen\/ekyc\/[^/]+$/.test(pathname)
    ) {
      const statusLabel = t("EKYC_STATUS");

      crumbs.push({
        label:
          statusLabel === "EKYC_STATUS" || statusLabel === "STATUS"
            ? "eKYC Status"
            : statusLabel,
      });
    }

    return crumbs;
  };

  // --------------------------------------------------
  // ROUTES
  // --------------------------------------------------

  return (
    <AppContainer>
      <div className="ground-container form-container" style={{ flex: 1 }}>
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
        <ModuleNav label={t("EKYC_MODULE_NAME")} links={getCitizenLinks(t)} />

        <Routes>
          {/* eKYC Home */}
          <Route
            index
            element={
              <Navigate
                to="/digit-ui/citizen/ekyc-home"
                replace
              />
            }
          />

          {/* Inbox */}
          <Route
            path="inbox"
            element={
              <PrivateRoute>
                <PermissionGuard permissions={[EKYC_PERMISSIONS.INBOX_VIEW]}>
                  <LayoutWrapper layoutClass="normal">
                    <Inbox />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Review */}
          <Route
            path="review/:kno"
            element={
              <PrivateRoute>
                <PermissionGuard permissions={[EKYC_PERMISSIONS.REVIEW_VIEW]}>
                  <LayoutWrapper
                    layoutClass={
                      roles.includes("EKYC_SUPERVISOR") ? "action" : "normal"
                    }
                  >
                    <Review />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Assign Surveyor Details */}
          <Route
            path="assign/surveyor-details/:id"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[EKYC_PERMISSIONS.SURVEYOR_DETAILS_VIEW]}
                >
                  <LayoutWrapper
                    layoutClass={
                      roles.includes("EKYC_SUPERVISOR") ? "action" : "normal"
                    }
                  >
                    <SurveyorDetailsCard />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Assign eKYC */}
          <Route
            path="assign"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[EKYC_PERMISSIONS.ASSIGN_SURVEYOR]}
                >
                  <LayoutWrapper layoutClass="normal">
                    <AssignEkyc />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Status */}
          <Route
            path="status"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[EKYC_PERMISSIONS.APPLICATION_STATUS_VIEW]}
                >
                  <LayoutWrapper layoutClass="action">
                    <EkycStatus />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Vendor Dashboard */}
          <Route
            path="vendor-dashboard"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[EKYC_PERMISSIONS.VENDOR_DASHBOARD_VIEW]}
                >
                  <LayoutWrapper layoutClass="normal">
                    <VendorDetailsCard />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Data Report */}
          <Route
            path="data-report"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[EKYC_PERMISSIONS.VENDOR_MANAGEMENT_VIEW]}
                >
                  <LayoutWrapper layoutClass="normal">
                    <DataReport />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Supervisor Dashboard Details */}
          <Route
            path="supervisor-dashboard/:id"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[
                    EKYC_PERMISSIONS.SUPERVISOR_DASHBOARD_DETAILS_VIEW,
                  ]}
                >
                  <LayoutWrapper layoutClass="normal">
                    <SupervisorDetailsCard />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Supervisor Dashboard */}
          <Route
            path="supervisor-dashboard"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[EKYC_PERMISSIONS.SUPERVISOR_DASHBOARD_VIEW]}
                >
                  <LayoutWrapper layoutClass="normal">
                    <SupervisorDetailsCard />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Surveyor Dashboard Details */}
          <Route
            path="surveyor-dashboard/:id"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[
                    EKYC_PERMISSIONS.SURVEYOR_DASHBOARD_DETAILS_VIEW,
                  ]}
                >
                  <LayoutWrapper
                    layoutClass={
                      roles.includes("EKYC_SUPERVISOR") ? "action" : "normal"
                    }
                  >
                    <SurveyorDetailsCard />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />

          {/* Surveyor Dashboard */}
          <Route
            path="surveyor-dashboard"
            element={
              <PrivateRoute>
                <PermissionGuard
                  permissions={[EKYC_PERMISSIONS.SURVEYOR_DASHBOARD_VIEW]}
                >
                  <LayoutWrapper layoutClass="normal">
                    <SurveyorDetailsCard />
                  </LayoutWrapper>
                </PermissionGuard>
              </PrivateRoute>
            }
          />
        </Routes>
      </div>
    </AppContainer>
  );
};

export default CitizenApp;