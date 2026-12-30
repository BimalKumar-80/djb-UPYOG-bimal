import { Header, ActionBar, SubmitBar } from "@djb25/digit-ui-react-components";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router-dom";
import ApplicationDetails from "../../../../templates/ApplicationDetails";
import WaterConnectionDetailsModal from "../../components/WaterConnectionDetailsModal";

/**
 * Page which renders a
 * Generic property screen using property id and tenant id
 *
 * @author jagankumar-egov
 *
 * @example
 *   for employee
 *   digit-ui/employee/commonpt/view-property?propertyId={propertyId}&tenantId={tenantId}
 *
 *   for citizen
 *   digit-ui/citizen/commonpt/view-property?propertyId={propertyId}&tenantId={tenantId}
 *
 * @returns {Screen}  Property Details screen
 */
const ViewProperty = () => {
  const { t } = useTranslation();
  const { propertyId, tenantId, redirectToUrl } = Digit.Hooks.useQueryParams();
  const { isLoading, data: applicationDetails } = Digit.Hooks.pt.useGenericViewProperty(t, tenantId, propertyId, {});
  const { state } = useLocation();
  const navigate = useNavigate();

  const [showWaterModal, setShowWaterModal] = useState(false);
  const [waterConnectionModalData, setWaterConnectionModalData] = useState(null);
  let workflowDetails = {};

  const handleContinueWithNewApplication = () => {
    const prop = applicationDetails?.applicationData || state?.property;
    const propId = propertyId || prop?.propertyId || prop?.id;

    if (redirectToUrl?.includes("/fsm/") || window.location.pathname.includes("/fsm/") || state?.fromFsm) {
      navigate("/digit-ui/citizen/fsm/new-application/apply", {
        state: {
          property: prop,
          propertyId: propId,
        },
      });
      return;
    }
    const waterDetails = prop?.waterConnectionDetails || prop?.additionalDetails?.waterConnectionDetails || state?.waterConnectionDetails;

    if (waterDetails && waterDetails.canApply === false) {
      setWaterConnectionModalData(waterDetails);
      setShowWaterModal(true);
      return;
    }

    // const propId = propertyId || prop?.propertyId || prop?.id;
    const mobileNo = prop?.owners?.[0]?.mobileNumber || state?.mobileNumber;
    const targetUrl = `/digit-ui/citizen/ws/info`;

    navigate(targetUrl, {
      state: {
        property: prop,
        propertyId: propId,
        mobileNumber: mobileNo,
        hasProperty: "YES",
        fromPropertyCreate: true,
      },
    });
  };

  const onSubmit = () => {
    const scrollConst = redirectToUrl?.includes("employee/tl") ? 1600 : 300;
    setTimeout(() => window.scrollTo(0, scrollConst), 400);

    return navigate(
      `${redirectToUrl}?propertyId=${propertyId}&tenantId=${applicationDetails?.tenantId || tenantId}${
        state?.data?.applicationDetails?.applicationStatus === "PENDING_FOR_FIELD_INSPECTION"
          ? `&applicationNumber=${state?.data?.applicationDetails?.applicationNo}&service=${state?.data?.applicationDetails?.applicationData?.serviceType}`
          : ""
      }`,
      {
        state: { ...state },
      },
    );
  };

  useEffect(() => {
    if (sessionStorage.getItem("isCreateEnabledEmployee") === "true") {
      sessionStorage.removeItem("isCreateEnabledEmployee");
      navigate("/digit-ui/employee", { replace: true });
    } else {
      sessionStorage.removeItem("isCreateEnabledEmployee");
    }
  }, [navigate]);

  return (
    <React.Fragment>
      <ApplicationDetails
        applicationDetails={applicationDetails}
        isLoading={isLoading}
        isDataLoading={isLoading}
        workflowDetails={workflowDetails}
        applicationData={applicationDetails?.applicationData}
        moduleCode="PT"
      />

      {window.location.href.includes("/digit-ui/employee/") &&
        (!window.location.href.includes("redirectToUrl") ||
          window.location.href.includes("redirectToUrl=null") ||
          window.location.href.includes("redirectToUrl=undefined")) &&
        applicationDetails?.applicationData?.status !== "INACTIVE" && (
          <ActionBar style={{ display: "flex", justifyContent: "flex-end", alignItems: "baseline", gap: "16px" }}>
            <SubmitBar label={t("PT_UPDATE_PROPERTY_BUTTON")} onSubmit={() => navigate(`/digit-ui/employee/commonpt/edit-property/${propertyId}`)} />
          </ActionBar>
        )}

      {window.location.href.includes("/digit-ui/citizen/") && applicationDetails?.applicationData?.status !== "INACTIVE" && (
        <ActionBar style={{ display: "flex", justifyContent: "flex-end", alignItems: "baseline", gap: "16px" }}>
          <SubmitBar label={t("PT_UPDATE_PROPERTY_BUTTON")} onSubmit={() => navigate(`/digit-ui/citizen/commonpt/edit-property/${propertyId}`)} />
          <SubmitBar
            label={
              t("WS_CONTINUE_WITH_NEW_APPLICATION") && t("WS_CONTINUE_WITH_NEW_APPLICATION") !== "WS_CONTINUE_WITH_NEW_APPLICATION"
                ? t("WS_CONTINUE_WITH_NEW_APPLICATION")
                : "Continue with New Application"
            }
            onSubmit={handleContinueWithNewApplication}
          />
        </ActionBar>
      )}

      <WaterConnectionDetailsModal isOpen={showWaterModal} onClose={() => setShowWaterModal(false)} details={waterConnectionModalData} t={t} />

      {window.location.href.includes("redirectToUrl") &&
        window.location.href.includes("redirectToUrl=null") === false &&
        window.location.href.includes("redirectToUrl=undefined") === false &&
        applicationDetails?.applicationData?.status !== "INACTIVE" && (
          <ActionBar style={{ display: "flex", justifyContent: "flex-end", alignItems: "baseline" }}>
            <div>
              <SubmitBar label={t("PT_ADD_PROPERTY_TO_APP")} onSubmit={() => onSubmit()} />
            </div>
          </ActionBar>
        )}
    </React.Fragment>
  );
};

export default ViewProperty;
