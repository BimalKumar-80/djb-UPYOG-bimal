import React, { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import {
  Navigate,
  Route,
  useLocation,
  Routes,
} from "react-router-dom";

import { commonConfig } from "../../../config/config";
import VerticalTimeline from "../../../components/VerticalTimeline";

const WTCreate = () => {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = Digit.Hooks.useStepNavigate();

  const [params, setParams, clearParams] = Digit.Hooks.useSessionStorage(
    "WT_Create",
    {}
  );

  const userInfo = Digit.UserService.getUser();
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const uuid = userInfo?.info?.uuid;

  const { data: userDetails } = Digit.Hooks.useUserSearch(
    tenantId,
    { uuid: uuid ? [uuid] : [] },
    {},
    { enabled: Boolean(uuid) }
  );

  const sectionRefs = useRef({});

  const serviceTypeCode = params?.serviceType?.serviceType?.code;

  const formStepRoutes = [
    "applicant-details",
    "address-details",
    "request-details",
    "toiletRequest-details",
    "treePruningRequest-details",
  ];

  const isFormStep = formStepRoutes.some((route) =>
    pathname.includes(route)
  );

  // Resolve registered components safely.
  const getRegisteredComponent = (name) => {
    const Component = Digit?.ComponentRegistryService?.getComponent(name);

    if (!Component) {
      console.error(`WTCreate: Component "${name}" is not registered.`);
    }

    return Component;
  };

  const CheckPage = getRegisteredComponent("WTCheckPage");
  const WTAcknowledgement = getRegisteredComponent("WTAcknowledgement");
  const MTAcknowledgement = getRegisteredComponent("MTAcknowledgement");
  const TPAcknowledgement = getRegisteredComponent("TPAcknowledgement");

  // Build route configuration.
  const config = useMemo(() => {
    return commonConfig.reduce((result, obj) => {
      return result.concat(obj.body.filter((item) => !item.hideInCitizen));
    }, []);
  }, []);

  const indexRoute = pathname.includes("citizen") ? "service-type" : "info";

  // Initialize employee service type.
  useEffect(() => {
    const currentServiceType = params?.serviceType?.serviceType?.code;

    if (
      (!currentServiceType || Object.keys(params?.serviceType || {}).length === 0) &&
      pathname.includes("employee")
    ) {
      let serviceType;

      if (pathname.includes("mt")) {
        serviceType = {
          code: "MobileToilet",
          i18nKey: "Mobile Toilet",
          value: "Mobile Toilet",
        };
      } else if (pathname.includes("tp")) {
        serviceType = {
          code: "TREE_PRUNING",
          i18nKey: "Tree Pruning",
          value: "Tree Pruning",
        };
      } else {
        serviceType = {
          code: "WT",
          i18nKey: "Water Tanker",
          value: "Water Tanker",
        };
      }

      setParams({
        ...params,
        serviceType: {
          serviceType,
        },
      });
    }
  }, [pathname]);

  // Clear form data when navigating back to service type.
  useEffect(() => {
    if (
      params &&
      Object.keys(params).length > 0 &&
      window.location.href.includes("/service-type") &&
      sessionStorage.getItem("docReqScreenByBack") !== "true"
    ) {
      clearParams();

      queryClient.invalidateQueries({
        queryKey: ["WT_Create"],
      });
    }
  }, [pathname]);

  const onSuccess = () => {
    clearParams();

    queryClient.invalidateQueries({
      queryKey: ["WT_Create"],
    });
  };

  const wt_create = () => {
    const acknowledgementRoutes = {
      WT: "wt-acknowledgement",
      MobileToilet: "mt-acknowledgement",
      TREE_PRUNING: "tp-acknowledgement",
    };

    const route = acknowledgementRoutes[serviceTypeCode];

    if (route) {
      navigate(route);
    }
  };

  const goNext = (skipStep, index, isAddMultiple, key) => {
    let currentPath = pathname.split("/").pop();

    let isMultiple = false;

    if (!isNaN(Number(currentPath)) || currentPath === "0" || currentPath === "-1" || currentPath === "-2") {
      if (currentPath === "-1" || currentPath === "-2") {
        currentPath = pathname.slice(0, -3).split("/").pop();
      } else {
        currentPath = pathname.slice(0, -2).split("/").pop();
      }

      isMultiple = true;
    }

    const lastChar = currentPath.charAt(currentPath.length - 1);

    if (!isNaN(Number(lastChar))) {
      isMultiple = true;
    }

    let routeObj = config.find((item) => (key ? item.key === key : item.route === currentPath));

    if (!routeObj) {
      routeObj = config.find((item) => item.route === currentPath);
    }

    let nextStep = routeObj?.nextStep;

    if (isAddMultiple) {
      nextStep = key;
    }

    const redirectWithHistory = (to) => navigate(to, skipStep ? { replace: true } : undefined);

    /* The last section: everything above it must be filled before the review */
    if (nextStep === null) {
      const { owner, address } = params || {};
      const hasApplicant = owner?.applicantName && owner?.mobileNumber;
      const hasAddress = address?.pincode && address?.locality && address?.houseNo;
      redirectWithHistory(!hasApplicant ? "applicant-details" : !hasAddress ? "address-details" : "check");
      return;
    }

    if (!nextStep) {
      return;
    }

    if (nextStep === "request-details") {
      if (serviceTypeCode === "MobileToilet") {
        nextStep = "toiletRequest-details";
      } else if (serviceTypeCode === "TREE_PRUNING") {
        nextStep = "treePruningRequest-details";
      }
    }

    const hasIndex = !isNaN(Number(nextStep.split("/").pop()));
    redirectWithHistory(isMultiple && !hasIndex && nextStep !== "map" ? `${nextStep}/${index}` : nextStep);
  };

  const handleSelect = (
    key,
    data,
    skipStep,
    index,
    isAddMultiple = false
  ) => {
    if (key === "owners") {
      const owners = [...(params.owners || [])];
      owners[index] = data;

      setParams({
        ...params,
        owners,
      });
    } else if (key === "units") {
      setParams({
        ...params,
        units: data,
      });
    } else {
      const { silent, ...values } = data || {};
      setParams({
        ...params,
        [key]: {
          ...params[key],
          ...values,
        },
      });
    }

    if (data?.silent) return;

    goNext(skipStep, index, isAddMultiple, key);
  };

  // Resolve a route component safely.
  const resolveComponent = (component) => {
    const Component =
      typeof component === "string"
        ? Digit?.ComponentRegistryService?.getComponent(component)
        : component;

    if (!Component) {
      console.error("WTCreate: Missing route component", component);
      return null;
    }

    return Component;
  };

  useEffect(() => {
    if (!isFormStep) return;

    const currentRoute = pathname.split("/").pop();
    const section = sectionRefs.current[currentRoute];

    if (section) {
      section.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [pathname, isFormStep]);

  const renderDynamicRoute = (routeObj, index) => {
    const {
      component,
      texts,
      inputs,
      key,
      additionaFields,
    } = routeObj;

    const Component = resolveComponent(component);

    if (!Component) return null;

    return (
      <Route
        key={routeObj.route || index}
        path={routeObj.route}
        element={
          <Component
            config={{
              ...routeObj,
              texts,
              inputs,
              key,
              additionaFields,
            }}
            onSelect={handleSelect}
            t={t}
            formData={params}
            userDetails={userDetails?.user?.[0]}
          />
        }
      />
    );
  };

  const renderFormSteps = () => {
    return formStepRoutes.map((formStepRoute) => (
      <Route
        key={formStepRoute}
        path={formStepRoute}
        element={
          <div className="single-page-form-container">
            {config
              .filter((routeObj) =>
                formStepRoutes.includes(routeObj.route)
              )
              .map((routeObj, index) => {
                const Component = resolveComponent(routeObj.component);

                if (!Component) return null;

                // Show only the request-details variant matching the service type.
                if (
                  routeObj.route === "request-details" &&
                  serviceTypeCode !== "WT"
                ) {
                  return null;
                }

                if (
                  routeObj.route === "toiletRequest-details" &&
                  serviceTypeCode !== "MobileToilet"
                ) {
                  return null;
                }

                if (
                  routeObj.route === "treePruningRequest-details" &&
                  serviceTypeCode !== "TREE_PRUNING"
                ) {
                  return null;
                }

                return (
                  <div
                    key={routeObj.route || index}
                    ref={(el) => {
                      sectionRefs.current[routeObj.route] = el;
                    }}
                    className="form-section-unit"
                  >
                    <Component
                      config={{
                        ...routeObj,
                        isCollapsible: true,
                        defaultOpen: true,
                      }}
                      onSelect={handleSelect}
                      t={t}
                      formData={params}
                      userDetails={userDetails?.user?.[0]}
                    />
                  </div>
                );
              })}
          </div>
        }
      />
    ));
  };

  return (
    <div className="employee-form-section-wrapper">
      {!pathname.includes("/info") && (
        <VerticalTimeline config={config} showFinalStep={true} />
      )}

      <div className="employee-form-section">
        <Routes>
          {CheckPage && (
            <Route
              path="check"
              element={
                <CheckPage
                  onSubmit={wt_create}
                  value={params}
                />
              }
            />
          )}

          {WTAcknowledgement && (
            <Route
              path="wt-acknowledgement"
              element={
                <WTAcknowledgement
                  data={params}
                  onSuccess={onSuccess}
                />
              }
            />
          )}

          {MTAcknowledgement && (
            <Route
              path="mt-acknowledgement"
              element={
                <MTAcknowledgement
                  data={params}
                  onSuccess={onSuccess}
                />
              }
            />
          )}

          {TPAcknowledgement && (
            <Route
              path="tp-acknowledgement"
              element={
                <TPAcknowledgement
                  data={params}
                  onSuccess={onSuccess}
                />
              }
            />
          )}

          {config
            .filter((routeObj) => !formStepRoutes.includes(routeObj.route))
            .map(renderDynamicRoute)}

          {renderFormSteps()}

          <Route
            path="*"
            element={<Navigate replace to={indexRoute} />}
          />
        </Routes>
      </div>
    </div>
  );
};

export default WTCreate;