import { Banner, Card, CardText, LinkButton, Loader, Row, StatusTable, SubmitBar } from "@djb25/digit-ui-react-components";
import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
// import getPTAcknowledgementData from "../../../getPTAcknowledgementData";
import { convertToPropertyLightWeight, convertToUpdatePropertyLightWeight } from "../utils";

const GetActionMessage = (props) => {
  const { t } = useTranslation();
  const isEdit =
    props?.isEdit ||
    props?.isUpdate ||
    window.location.href.includes("edit-property") ||
    window.location.href.includes("edit-application") ||
    window.location.href.includes("update-property");

  if (props.isSuccess) {
    if (isEdit) {
      const translated = t("CS_PROPERTY_UPDATE_APPLICATION_SUCCESS");
      return translated && translated !== "CS_PROPERTY_UPDATE_APPLICATION_SUCCESS" && !translated.toLowerCase().includes("create")
        ? translated
        : t("Property Updated Successfully");
    }
    return window.location.href.includes("employee")
      ? t("CS_NEW_PROPERTY_APPLICATION_CREATED_SUCCESS")
      : t("CS_NEW_PROPERTY_APPLICATION_SUBMITTED_SUCCESS");
  } else if (props.isLoading) {
    return isEdit ? t("CS_PROPERTY_UPDATE_APPLICATION_PENDING") : t("CS_PROPERTY_APPLICATION_PENDING");
  } else if (!props.isSuccess) {
    return isEdit ? t("CS_PROPERTY_UPDATE_APPLICATION_FAILED") : t("CS_PROPERTY_APPLICATION_FAILED");
  }
};

const rowContainerStyle = {
  padding: "4px 0px",
  justifyContent: "space-between",
};

const BannerPicker = (props) => {
  return (
    <Banner
      message={GetActionMessage(props)}
      // applicationNumber={props.data?.Properties?.[0]?.acknowldgementNumber}
      // info={props.isSuccess ? props.t("PT_APPLICATION_NO") : ""}
      successful={props.isSuccess}
    />
  );
};

const PTAcknowledgement = ({ onSuccess, onSelect, formData, redirectUrl, userType, isEdit, isUpdate }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const stateId = Digit.ULBService.getStateId();
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const navigate = useNavigate();

  const isEditOrUpdate = Boolean(
    isEdit ||
    isUpdate ||
    location?.state?.isEdit ||
    location?.state?.isUpdate ||
    window.location.href.includes("edit-property") ||
    window.location.href.includes("edit-application") ||
    window.location.href.includes("update-property"),
  );

  let data = location?.state?.data;
  if (onSelect) {
    data = formData?.cptNewProperty?.property;
  }
  const propertyFromState = location?.state?.property || (onSelect && formData?.cptNewProperty?.property ? formData?.cptNewProperty?.property : null);
  const errorMsg = location?.state?.errorMsg || sessionStorage.getItem("PT_ERROR_MSG");
  const isErrorState = location?.state?.isError || !!errorMsg;
  useEffect(() => {
    return () => {
      sessionStorage.removeItem("PT_ERROR_MSG");
    };
  }, []);

  let createNUpdate = false;
  let { data: mdmsConfig, isLoading } = Digit.Hooks.pt.useMDMS(stateId, "PropertyTax", "PTWorkflow");
  (mdmsConfig?.PropertyTax?.PTWorkfow || []).forEach((data) => {
    if (data.enable) {
      if (data.businessService.includes("WNS")) {
        createNUpdate = true;
      }
    }
  });

  const mutation = Digit.Hooks.pt.usePropertyAPI(
    data?.locationDet?.city ? data.locationDet?.city?.code : tenantId,
    true, // create
  );

  const mutationForUpdate = Digit.Hooks.pt.usePropertyAPI(
    data?.locationDet?.city ? data.locationDet?.city?.code : tenantId,
    false, // update
  );

  const { data: storeData } = Digit.Hooks.useStore.getInitData();
  const { tenants } = storeData || {};

  useEffect(() => {
    if (propertyFromState || isErrorState || !data) return; // Skip if already created or error passed or data missing
    try {
      let tenant = userType === "employee" ? tenantId : data?.locationDet?.city?.code;
      data.tenantId = tenant;

      let formdata = convertToPropertyLightWeight(data);
      formdata.Property.tenantId = formdata?.Property?.tenantId || tenant;

      mutation.mutate(formdata, {
        onSuccess,
      });

      if (!createNUpdate) {
        if (!(mutation.isLoading && mutation.isIdle)) {
          if (mutation.isSuccess) {
            /* setTimeout(() => {
              const queryParams = new URLSearchParams(location.search);
              const redirectUrlFromQuery = queryParams.get("redirectToUrl");
              const finalRedirectUrl = (redirectUrl && redirectUrl !== "undefined") ? redirectUrl : (redirectUrlFromQuery && redirectUrlFromQuery !== "undefined" ? redirectUrlFromQuery : null);
              if (finalRedirectUrl) {
                navigate(`${finalRedirectUrl}?propertyId=${mutation?.data?.Properties[0]?.propertyId}&tenantId=${formdata.Property.tenantId}`, {
                  ...location?.state?.prevState,
                });
                const scrollConst = finalRedirectUrl?.includes("employee/tl") ? 1600 : 300;
                setTimeout(() => window.scrollTo(0, scrollConst), 400);
                return;
              }
            }, 3000); */
          }
        }
      }
    } catch (err) {}
  }, []);

  useEffect(() => {
    let tenant = userType === "employee" ? tenantId : data?.locationDet?.city?.code;

    const queryParams = new URLSearchParams(location.search);
    const redirectUrlFromQuery = queryParams.get("redirectToUrl");
    const finalRedirectUrl =
      redirectUrl && redirectUrl !== "undefined"
        ? redirectUrl
        : redirectUrlFromQuery && redirectUrlFromQuery !== "undefined"
          ? redirectUrlFromQuery
          : null;

    if (mutation.isSuccess) {
      /* setTimeout(() => {
        if (finalRedirectUrl) {
          navigate(`${finalRedirectUrl}?propertyId=${mutation?.data?.Properties[0]?.propertyId}&tenantId=${tenant}`, {
            ...location?.state?.prevState,
          });
          const scrollConst = finalRedirectUrl?.includes("employee/tl") ? 1600 : 300;
          setTimeout(() => window.scrollTo(0, scrollConst), 400);
          return;
        }
      }, 3000); */
    }
  }, [mutation]);

  useEffect(() => {
    if (mutation.isSuccess && createNUpdate) {
      try {
        let tenant = userType === "employee" ? tenantId : data?.locationDet?.city?.code;
        data.tenantId = tenant;

        let formdata = convertToUpdatePropertyLightWeight(data);
        formdata.Property.tenantId = formdata?.Property?.tenantId || tenant;

        mutationForUpdate.mutate(formdata, {
          onSuccess,
        });

        if (mutationForUpdate.isSuccess) {
          /* setTimeout(() => {
            if (redirectUrl) {
              navigate(
                `${redirectUrl}?propertyId=${mutationForUpdate?.data?.Properties[0]?.propertyId}&tenantId=${mutationForUpdate?.data?.Properties[0]?.tenantId}`,
                { ...location?.state?.prevState }
              );
              const scrollConst = redirectUrl?.includes("employee/tl") ? 1600 : 300;
              setTimeout(() => window.scrollTo(0, scrollConst), 400);
              return;
            }
          }, 3000); */
        }
      } catch (er) {}
    }
  }, [mutation.isSuccess]);

  const isMutationError =
    mutation.isError ||
    mutation.data instanceof Error ||
    mutation.data?.isAxiosError ||
    mutation.data?.response?.status >= 400 ||
    mutation.data?.Errors?.length > 0;

  const isMutationLoading = propertyFromState || isErrorState || !data ? false : mutation.isLoading || mutation.isIdle;
  const isMutationSuccess = propertyFromState ? true : isErrorState || isMutationError ? false : mutation.isSuccess;
  const responseData = propertyFromState ? { Properties: [propertyFromState] } : mutation.data;

  const onNext = () => {
    if (isMutationSuccess) {
      if (isEditOrUpdate) {
        navigate(window.location.href.includes("/employee/") ? "/digit-ui/employee/ws/water/inbox" : "/digit-ui/citizen/ws/my-applications");
        return;
      }

      sessionStorage.setItem("Digit_OBPS_PT", JSON.stringify(responseData?.Properties?.[0]));
      sessionStorage.setItem("Digit_FSM_PT", JSON.stringify(responseData?.Properties?.[0]));

      const queryParams = new URLSearchParams(location.search);
      const redirectUrlFromQuery = queryParams.get("redirectToUrl") || queryParams.get("redirectUrl");
      const fallbackUrl = window.location.href.includes("/employee/") ? "/digit-ui/employee/ws/info" : "/digit-ui/citizen/ws/info";

      const finalRedirectUrl =
        redirectUrl && redirectUrl !== "undefined"
          ? redirectUrl
          : redirectUrlFromQuery && redirectUrlFromQuery !== "undefined"
            ? redirectUrlFromQuery
            : fallbackUrl;

      if (finalRedirectUrl) {
        const isWsInfo = finalRedirectUrl.includes("ws/info");
        const separator = finalRedirectUrl.includes("?") ? "&" : "?";

        const targetUrl = isWsInfo
          ? finalRedirectUrl
          : `${finalRedirectUrl}${separator}propertyId=${responseData?.Properties?.[0]?.propertyId}&tenantId=${responseData?.Properties?.[0]?.tenantId}`;

        navigate(targetUrl, {
          state: {
            property: responseData?.Properties?.[0],
            propertyId: responseData?.Properties?.[0]?.propertyId,
            hasProperty: "YES",
            fromPropertyCreate: !isEditOrUpdate,
            fromPropertyUpdate: !!isEditOrUpdate,
            ...location?.state?.prevState,
          },
        });

        return;
      }

      if (onSelect) {
        onSelect("cpt", { details: responseData?.Properties?.[0] });
      } else {
        const fallbackTarget = fallbackUrl;

        navigate(fallbackTarget, {
          state: {
            property: responseData?.Properties?.[0],
            propertyId: responseData?.Properties?.[0]?.propertyId,
            hasProperty: "YES",
            fromPropertyCreate: !isEditOrUpdate,
            fromPropertyUpdate: !!isEditOrUpdate,
            ...location?.state?.prevState,
          },
        });
      }
    }
  };

  return isMutationLoading ? (
    <Loader />
  ) : (
    <div style={{ width: "100%" }}>
      <Card>
        <BannerPicker t={t} data={responseData} isSuccess={isMutationSuccess} isLoading={isMutationLoading} isEdit={isEditOrUpdate} />
        {isMutationSuccess && (
          <CardText>
            {isEditOrUpdate
              ? (() => {
                  const updateKey = window.location.href.includes("employee")
                    ? "CS_UPDATE_PROPERTY_SUCCESS_EMP_RESPONSE"
                    : "CS_UPDATE_PROPERTY_SUCCESS_CITIZEN_RESPONSE";
                  const translated = t(updateKey);
                  return translated && translated !== updateKey && !translated.toLowerCase().includes("creation")
                    ? translated
                    : t("The Notification regarding property update is sent to the owner's registered mobile number.");
                })()
              : window.location.href.includes("employee")
                ? t("CS_CREATE_PROPERTY_SUCCESS_EMP_RESPONSE")
                : t("CS_CREATE_PROPERTY_SUCCESS_CITIZEN_RESPONSE")}
          </CardText>
        )}
        {!isMutationSuccess && (
          <CardText>
            {isErrorState && errorMsg
              ? errorMsg
              : mutation.data?.response?.data?.Errors?.[0]?.message || mutation.data?.message || t("CS_FILE_PROPERTY_FAILED_RESPONSE")}
          </CardText>
        )}

        {/* <StatusTable>
        {isMutationSuccess && (
          <Row
            rowContainerStyle={rowContainerStyle}
            last
            label={t("PT_COMMON_TABLE_COL_PT_ID")}
            text={responseData?.Properties[0]?.propertyId}
            textStyle={{ whiteSpace: "pre", width: "200%" }}
          />
        )}
      </StatusTable> */}
        {/* {mutation.isSuccess && !onSelect && <SubmitBar label={t("PT_DOWNLOAD_ACK_FORM")} onSubmit={null} />} */}
        {!isMutationSuccess && isErrorState && (
          <div style={{ marginTop: "24px", display: "flex", justifyContent: "flex-start", width: "100%" }}>
            <SubmitBar
              label={t("CORE_COMMON_GO_TO_HOME")}
              style={{
                width: "auto",
                minWidth: "240px",
                minHeight: "44px",
                height: "auto",
                padding: "10px 24px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "4px",
                boxSizing: "border-box",
                whiteSpace: "nowrap",
                fontSize: "16px",
                cursor: "pointer",
              }}
              onSubmit={() => {
                navigate(window.location.href.includes("/employee/") ? "/digit-ui/employee" : "/digit-ui/citizen/commonpt/property/citizen-search");
              }}
            />
          </div>
        )}
        {isMutationSuccess && (window.location.href.includes("/citizen/") || window.location.href.includes("/employee/")) && (
          <div style={{ marginTop: "24px", display: "flex", justifyContent: "flex-start", width: "100%" }}>
            <SubmitBar
              label={
                isEditOrUpdate
                  ? t("CS_COMMON_GO_TO_MY_APPLICATIONS") && t("CS_COMMON_GO_TO_MY_APPLICATIONS") !== "CS_COMMON_GO_TO_MY_APPLICATIONS"
                    ? t("CS_COMMON_GO_TO_MY_APPLICATIONS")
                    : t("PT_GO_TO_MY_APPLICATIONS") && t("PT_GO_TO_MY_APPLICATIONS") !== "PT_GO_TO_MY_APPLICATIONS"
                      ? t("PT_GO_TO_MY_APPLICATIONS")
                      : t("Go to My Applications") && t("Go to My Applications") !== "Go to My Applications"
                        ? t("Go to My Applications")
                        : "Go to My Applications"
                  : t("CS_COMMON_PROCEED")
              }
              style={{
                width: "auto",
                minWidth: isEditOrUpdate ? "240px" : "320px",
                minHeight: "44px",
                height: "auto",
                padding: "10px 28px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "4px",
                boxSizing: "border-box",
                whiteSpace: "nowrap",
                fontSize: "16px",
                cursor: "pointer",
              }}
              onSubmit={onNext}
            />
          </div>
        )}
      </Card>
    </div>
  );
};

export default PTAcknowledgement;
