import { Loader } from "@djb25/digit-ui-react-components";
import React from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { createConfig } from "../../config/Create/createConfig";

const VENDORCreate = ({ parentRoute }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { pathname, search } = useLocation();

  const additionalDetailsMatch = pathname.match(/^(.*\/registry\/additionaldetails)/);

  const basePath = additionalDetailsMatch
    ? additionalDetailsMatch[1]
    : parentRoute
      ? `${parentRoute}/registry/additionaldetails`
      : pathname.replace(/\/[^/]*$/, "");

  let config = [];

  const [params, setParams, clearParams] = Digit.Hooks.useSessionStorage("VENDOR_Test", {});

  React.useEffect(() => {
    const searchParams = new URLSearchParams(search || window.location.search);
    const vendorId = searchParams.get("vendorId");

    if (vendorId) {
      if (params.vendor_id !== vendorId) {
        setParams({ ...params, vendor_id: vendorId });
      }
    } else {
      if (
        params &&
        Object.keys(params).length > 0 &&
        window.location.href.includes("/info") &&
        sessionStorage.getItem("docReqScreenByBack") !== "true"
      ) {
        clearParams();

        queryClient.invalidateQueries({
          queryKey: ["VENDOR_CREATE"],
        });
      }
    }
  }, [search, pathname, params, setParams, clearParams, queryClient]);

  const goNext = (skipStep, index, isAddMultiple, key) => {
    let currentPath = pathname.split("/").pop();
    const lastchar = currentPath.charAt(currentPath.length - 1);
    let isMultiple = false;
    let nextPage;

    if (Number.parseInt(currentPath) || currentPath === "0" || currentPath === "-1") {
      if (currentPath === "-1" || currentPath === "-2") {
        currentPath = pathname.slice(0, -3);
        currentPath = currentPath.split("/").pop();
        isMultiple = true;
      } else {
        currentPath = pathname.slice(0, -2);
        currentPath = currentPath.split("/").pop();
        isMultiple = true;
      }
    }

    if (!isNaN(lastchar)) {
      isMultiple = true;
    }

    let { nextStep = {} } = config.find((routeObj) => routeObj.route === (currentPath || "0")) || {};

    if (isAddMultiple) {
      nextStep = key;
    }

    if (nextStep === null) {
      navigate(`${basePath}/check`, {
        replace: skipStep,
      });
      return;
    }

    if (!isNaN(nextStep.split("/").pop())) {
      nextPage = `${basePath}/${nextStep}`;
    } else {
      nextPage = isMultiple && nextStep !== "map" ? `${basePath}/${nextStep}/${index}` : `${basePath}/${nextStep}`;
    }

    navigate(nextPage, {
      replace: skipStep,
    });
  };

  const vendorcreate = async () => {
    navigate(`${basePath}/acknowledgement`);
  };

  function handleSelect(key, data, skipStep, index, isAddMultiple = false) {
    if (key === "owners") {
      let owners = params.owners || [];
      owners[index] = data;

      setParams({
        ...params,
        [key]: [...owners],
      });
    } else if (key === "units") {
      const units = data;

      setParams({
        ...params,
        units,
      });
    } else {
      setParams({
        ...params,
        [key]: {
          ...params[key],
          ...data,
        },
      });
    }

    goNext(skipStep, index, isAddMultiple, key);
  }

  const handleSkip = () => {};

  const handleMultiple = () => {};

  const onSuccess = () => {
    clearParams();

    queryClient.invalidateQueries({
      queryKey: ["VENDOR_CREATE"],
    });
  };

  let isLoading;

  if (isLoading) {
    return <Loader />;
  }

  /* Use newConfig instead of commonFields for local development if needed */
  createConfig.forEach((obj) => {
    config = config.concat(obj.body.filter((a) => !a.hideInCitizen));
  });

  config.indexRoute = "info";

  const CheckPage = Digit?.ComponentRegistryService?.getComponent("VENDORCheckPage");

  const NewResponse = Digit?.ComponentRegistryService?.getComponent("NewResponse");

  return (
    <Routes>
      {config.map((routeObj, index) => {
        const { component, texts, inputs, key } = routeObj;

        const Component = typeof component === "string" ? Digit.ComponentRegistryService.getComponent(component) : component;

        return (
          <Route
            key={index}
            path={routeObj.route}
            element={
              <Component config={{ texts, inputs, key }} onSelect={handleSelect} onSkip={handleSkip} t={t} formData={params} onAdd={handleMultiple} />
            }
          />
        );
      })}

      <Route path="check" element={<CheckPage onSubmit={vendorcreate} value={params} />} />

      <Route path="acknowledgement" element={<NewResponse data={params} onSuccess={onSuccess} />} />

      <Route path="*" element={<Navigate to={`${basePath}/${config.indexRoute}`} replace />} />
    </Routes>
  );
};

export default VENDORCreate;
