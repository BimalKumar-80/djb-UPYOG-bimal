import React, { Suspense, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Switch, Route, useLocation, matchPath } from "react-router-dom";

import {
  AppContainer,
  PrivateRoute,
  ModuleHeader,
  ArrowLeft,
  HomeIcon,
  LayoutWrapper,
  Loader,
  NotFound
} from "@djb25/digit-ui-react-components";

import Inbox from "../../components/Inbox";
import Review from "../../components/Review";
import AdminDashboard from "../../components/AdminDashboard";
import VendorDetailsCard from "../../components/VendorDetailsCard";
import SupervisorDetailsCard from "../../components/SupervisorDetailsCard";
import SurveyorDetailsCard from "../../components/SurveyorDetailsCard";
import DataReport from "../../components/DataReport";
import WorkOrder from "./WorkOrder";

const stripSlashes = (s = "") => s.replace(/^\/+|\/+$/g, "");

// Breadcrumb configuration
const breadcrumb = (listLabel, listPath, detailLabel) => [
  {
    label: listLabel,
    path: listPath,
  },
  {
    label: detailLabel,
  },
];

const ekycBreadcrumbRoutes = [
  {
    path: "/inbox",
    breadcrumb: "EKYC_INBOX",
  },
  {
    path: "/review/:kno",
    breadcrumb: "EKYC_REVIEW",
  },
  {
    path: "/admin-dashboard",
    breadcrumb: "EKYC_ADMIN_DASHBOARD",
  },
  {
    path: "/data-report",
    breadcrumb: "EKYC_DATA_REPORT",
  },
  {
    path: "/work-order",
    breadcrumb: "EKYC_WORK_ORDER",
  },
  {
    path: "/vendors/:vendorId",
    breadcrumb: breadcrumb(
      "EKYC_VENDORS",
      "/digit-ui/employee/ekyc/admin-dashboard",
      "EKYC_VENDOR_DETAILS"
    ),
  },
  {
    path: "/supervisor-dashboard/:id",
    breadcrumb: breadcrumb(
      "EKYC_SUPERVISOR_DASHBOARD",
      "/digit-ui/employee/ekyc/supervisor-dashboard",
      "EKYC_SUPERVISOR_DETAILS"
    ),
  },
  {
    path: "/surveyor-dashboard/:id",
    breadcrumb: breadcrumb(
      "EKYC_SURVEYOR_DASHBOARD",
      "/digit-ui/employee/ekyc/surveyor-dashboard",
      "EKYC_SURVEYOR_DETAILS"
    ),
  },
  {
    path: "/supervisor-dashboard",
    breadcrumb: "EKYC_SUPERVISOR_DASHBOARD",
  },
  {
    path: "/surveyor-dashboard",
    breadcrumb: "EKYC_SURVEYOR_DASHBOARD",
  },
];

// Breadcrumb hook
const useBreadcrumbs = (basePath) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return useMemo(() => {
    const crumbs = [
      { icon: HomeIcon, path: "/digit-ui/employee" },
      { label: t("ACTION_TEST_EKYC"), path: "/digit-ui/employee/module/details" },
    ];

    for (const route of ekycBreadcrumbRoutes) {
      const paths = [].concat(route.path);
      let params = null;

      for (const p of paths) {
        const match = matchPath(pathname, {
          path: `${basePath}/${stripSlashes(p)}`,
          exact: true,
        });

        if (match) {
          params = match.params;
          break;
        }
      }

      if (!params) continue;

      const fillParams = (url) =>
        Object.entries(params).reduce(
          (result, [key, value]) =>
            value
              ? result.replace(new RegExp(`:${key}\\??(?!\\w)`, "g"), value)
              : result,
          url
        );

      if (Array.isArray(route.breadcrumb)) {
        route.breadcrumb.forEach(({ label, path }) =>
          crumbs.push({
            label: t(label),
            ...(path ? { path: fillParams(path) } : {}),
          })
        );
      } else {
        crumbs.push({ label: t(route.breadcrumb) });
      }

      break;
    }

    return crumbs;
  }, [pathname, basePath, t]);
};

// Employee application
const EmployeeApp = ({ path }) => {
  const breadcrumbs = useBreadcrumbs(path);

  useEffect(() => {
    sessionStorage.removeItem("revalidateddone");
  }, []);

  // Route configuration
  const routes = useMemo(() => {
    const createRoute = (routePath, Component, { layout = "normal", props = {} } = {}) => {
      const Routed = (routeProps) => (
        <LayoutWrapper layoutClass={layout}>
          <Component {...routeProps} {...props} />
        </LayoutWrapper>
      );

      return {
        key: routePath,
        path: routePath,
        exact: true,
        component: Routed,
      };
    };

    return [
      createRoute(`${path}/inbox`, Inbox, {props: { parentRoute: path }}),
      createRoute(`${path}/review/:kno`, Review, {layout: "action"}),
      createRoute(`${path}/admin-dashboard`, AdminDashboard),
      createRoute(`${path}/data-report`, DataReport),
      createRoute(`${path}/vendors/:vendorId`, VendorDetailsCard),
      createRoute(`${path}/supervisor-dashboard/:id`, SupervisorDetailsCard),
      createRoute(`${path}/surveyor-dashboard/:id?`, SurveyorDetailsCard),
      createRoute(`${path}/work-order`, WorkOrder),
    ];
  }, [path]);

  return (
    <AppContainer>
      <div className="ground-container employee-app-container form-container">
        <ModuleHeader
          leftContent={
            <React.Fragment>
              <ArrowLeft className="icon" />
              Back
            </React.Fragment>
          }
          onLeftClick={() => window.history.back()}
          breadcrumbs={breadcrumbs}
        />

        <div className="employee-form">
          <Suspense fallback={<Loader />}>
            <Switch>
              {/* Valid eKYC routes */}
              {routes.map(({ key, ...route }) => (
                <PrivateRoute key={key} {...route} />
              ))}

              {/* Fallback for all invalid eKYC routes */}
              <Route component={NotFound} />
            </Switch>
          </Suspense>
        </div>
      </div>
    </AppContainer>
  );
};

export default EmployeeApp;