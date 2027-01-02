import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FormComposer, Loader, Toast, VerticalTimeline } from "@djb25/digit-ui-react-components";
import SurveyorConfig from "../../config/SurveyorConfig";

const EditSurveyor = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { id: surveyorId } = useParams();
  const userInfo = Digit.UserService.getUser()?.info;
  const type = userInfo?.type;

  const rawTenantId = Digit.ULBService.getCurrentTenantId();
  const tenantId = rawTenantId?.includes(".") ? rawTenantId : `${rawTenantId}.djb`;

  const [showToast, setShowToast] = useState(null);
  const [canSubmit, setCanSubmit] = useState(false);
  const [defaultValues, setDefaultValues] = useState({});
  const [surveyorDetails, setSurveyorDetails] = useState({});

  const { data: surveyorSearchResponse, isLoading } = Digit.Hooks.fsm.useSurveyorSearch(tenantId, { ids: surveyorId }, { staleTime: Infinity });

  const { mutate } = Digit.Hooks.fsm.useSurveyorUpdate(tenantId);

  const [genderMenu, setGenderMenu] = useState([]);
  const stateId = Digit.ULBService.getStateId();

  const { data: genderTypeData } = Digit.Hooks.obps.useMDMS(stateId, "common-masters", ["GenderType"]);

  useEffect(() => {
    if (genderTypeData && genderTypeData["common-masters"]?.GenderType?.length) {
      const menuItems = genderTypeData["common-masters"].GenderType.filter((data) => data.active).map((genderDetails) => ({
        i18nKey: `COMMON_GENDER_${genderDetails.code}`,
        code: `${genderDetails.code}`,
        value: `${genderDetails.code}`,
      }));

      setGenderMenu(menuItems);
    }
  }, [genderTypeData]);

  const Config = React.useMemo(() => SurveyorConfig(t, genderMenu, true), [t, genderMenu]);

  useEffect(() => {
    if (surveyorSearchResponse?.surveyors?.length > 0) {
      const details = surveyorSearchResponse.surveyors[0];

      setSurveyorDetails(details);

      const values = {
        fullName: details?.owner?.name || details?.name,
        mobileNumber: details?.owner?.mobileNumber || details?.mobileNo,
        emailId: details?.owner?.emailId,
        employeeId: details?.employeeId,
        gender: details?.owner?.gender
          ? {
              code: details.owner.gender,
              value: details.owner.gender,
              i18nKey: `COMMON_GENDER_${details.owner.gender}`,
            }
          : null,
        fatherOrHusbandName: details?.owner?.fatherOrHusbandName,
        relationship: details?.owner?.relationship
          ? {
              code: details.owner.relationship,
              value: details.owner.relationship,
              i18nKey: `ES_COMMON_RELATION_${details.owner.relationship}`,
            }
          : null,
        dob: details?.owner?.dob && Digit.DateUtils.ConvertTimestampToDate(details.owner.dob, "yyyy-MM-dd"),
        correspondenceAddress: details?.correspondenceAddress || details?.owner?.correspondenceAddress,
        description: details?.description,
      };

      setDefaultValues(values);
    }
  }, [surveyorSearchResponse]);

  const isValidAge = (dateStr) => {
    if (!dateStr) return false;

    const today = new Date();
    const dob = new Date(dateStr);

    let age = today.getFullYear() - dob.getFullYear();
    const monthDifference = today.getMonth() - dob.getMonth();

    if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < dob.getDate())) {
      age--;
    }

    return age >= 18;
  };

  const onFormValueChange = (setValue, formData) => {
    const isBasicDetailsFilled =
      formData?.fullName && formData?.mobileNumber && formData?.emailId && formData?.dob && formData?.gender && formData?.correspondenceAddress;

    setCanSubmit(Boolean(isBasicDetailsFilled && isValidAge(formData?.dob)));
  };

  const closeToast = () => {
    setShowToast(null);
  };

  const onSubmit = (data) => {
    const formData = {
      RequestInfo: {
        apiId: "Rainmaker",
        ver: "1.0",
        ts: null,
        action: "_update",
        msgId: `${Date.now()}|en_IN`,
        authToken: userInfo?.authToken,
        userInfo: {
          id: userInfo?.id,
          uuid: userInfo?.uuid,
          userName: userInfo?.userName,
          name: userInfo?.name,
          type,
          tenantId,
          roles: userInfo?.roles,
        },
      },
      surveyor: {
        ...surveyorDetails,
        description: data?.description || surveyorDetails?.description || "",
        name: data?.fullName || surveyorDetails?.name,
        mobileNo: data?.mobileNumber || surveyorDetails?.mobileNo,
        employeeId: data?.employeeId || surveyorDetails?.employeeId,
        correspondenceAddress: data?.correspondenceAddress || surveyorDetails?.correspondenceAddress,
        owner: {
          ...surveyorDetails.owner,
          name: data?.fullName || surveyorDetails.owner?.name,
          fatherOrHusbandName: data?.fatherOrHusbandName || surveyorDetails.owner?.fatherOrHusbandName,
          relationship: data?.relationship?.code || surveyorDetails.owner?.relationship,
          gender: data?.gender?.code || surveyorDetails.owner?.gender || "OTHERS",
          dob: data?.dob ? new Date(data.dob).getTime() : surveyorDetails.owner?.dob,
          emailId: data?.emailId || surveyorDetails.owner?.emailId,
          mobileNumber: data?.mobileNumber || surveyorDetails.owner?.mobileNumber,
        },
      },
    };

    mutate(formData, {
      onError: (error) => {
        setShowToast({ key: "error", action: error?.message || error });
      },

      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: ["SURVEYOR_SEARCH"],
        });

        navigate(`/digit-ui/${type.toLowerCase()}/vendor/registry/surveyor-details/${surveyorId}`, {
          state: {
            showSuccessToast: true,
            message: {
              key: "success",
              action: "UPDATE_SURVEYOR",
            },
          },
        });
      },
    });
  };

  if (isLoading || Object.keys(defaultValues).length === 0) {
    return <Loader />;
  }

  return (
    <React.Fragment>
      <VerticalTimeline
        config={[
          {
            timeLine: [
              {
                actions: t("ES_VENDOR_SURVEYOR_DETAILS"),
                currentStep: 1,
              },
            ],
          },
        ]}
        currentActiveIndex={0}
        showFinalStep={false}
      />

      <div style={{ flex: "1", overflowY: "auto" }}>
        <FormComposer
          isDisabled={!canSubmit}
          label={t("ES_COMMON_APPLICATION_SUBMIT")}
          config={Config.map((config) => ({
            ...config,
            isCollapsible: true,
            isDefaultOpen: true,
          }))}
          fieldStyle={{ marginRight: 0 }}
          onSubmit={onSubmit}
          defaultValues={defaultValues}
          onFormValueChange={onFormValueChange}
          noBreakLine={true}
          mode="onChange"
          noCard={true}
        />

        {showToast && (
          <Toast
            error={showToast.key === "error"}
            label={t(showToast.key === "success" ? `ES_VENDOR_${showToast.action}_SUCCESS` : showToast.action, { nsSeparator: false })}
            onClose={closeToast}
          />
        )}
      </div>
    </React.Fragment>
  );
};

export default EditSurveyor;
