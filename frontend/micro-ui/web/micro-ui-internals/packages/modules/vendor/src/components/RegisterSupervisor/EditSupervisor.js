import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FormComposer, Loader, Toast, VerticalTimeline } from "@djb25/digit-ui-react-components";
import SupervisorConfig from "../../config/SupervisorConfig";

const EditSupervisor = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { id: supervisorId } = useParams();

  const userInfo = Digit.UserService.getUser()?.info;
  const userType = userInfo?.type;

  const rawTenantId = Digit.ULBService.getCurrentTenantId();
  const tenantId = rawTenantId?.includes(".") ? rawTenantId : `${rawTenantId}.djb`;

  const [showToast, setShowToast] = useState(null);
  const [canSubmit, setCanSubmit] = useState(false);
  const [defaultValues, setDefaultValues] = useState({});
  const [supervisorDetails, setSupervisorDetails] = useState({});

  const { data: supervisorSearchResponse, isLoading } = Digit.Hooks.fsm.useSupervisorSearch(tenantId, { ids: supervisorId }, { staleTime: Infinity });

  const { mutate } = Digit.Hooks.fsm.useSupervisorUpdate(tenantId);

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

  const Config = React.useMemo(() => SupervisorConfig(t, genderMenu, true), [t, genderMenu]);

  useEffect(() => {
    if (supervisorSearchResponse?.supervisors && supervisorSearchResponse.supervisors.length > 0) {
      const details = supervisorSearchResponse.supervisors[0];

      setSupervisorDetails(details);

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
        dob: details?.owner?.dob && Digit.DateUtils.ConvertTimestampToDate(details.owner.dob, "yyyy-MM-dd"),
        correspondenceAddress: details?.correspondenceAddress || details?.owner?.correspondenceAddress,
        description: details?.description,
        zoneIds: details?.assignedZoneId,
      };

      setDefaultValues(values);
    }
  }, [supervisorSearchResponse]);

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
      formData?.fullName &&
      formData?.mobileNumber &&
      formData?.emailId &&
      formData?.dob &&
      formData?.gender &&
      formData?.correspondenceAddress &&
      formData?.zoneIds;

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
          type: userType,
          tenantId,
          roles: userInfo?.roles,
        },
      },
      supervisor: {
        ...supervisorDetails,
        description: data?.description || supervisorDetails?.description || "",
        assignedZoneId: data?.zoneIds || supervisorDetails?.assignedZoneId || null,
        correspondenceAddress: data?.correspondenceAddress || supervisorDetails?.correspondenceAddress,
        owner: {
          ...supervisorDetails.owner,
          name: data?.fullName || supervisorDetails.owner?.name,
          fatherOrHusbandName: "Static Father",
          relationship: "FATHER",
          gender: data?.gender?.code || supervisorDetails.owner?.gender || "OTHERS",
          dob: data?.dob ? new Date(data.dob).getTime() : supervisorDetails.owner?.dob,
          emailId: data?.emailId || supervisorDetails.owner?.emailId,
          mobileNumber: data?.mobileNumber || supervisorDetails.owner?.mobileNumber,
        },
      },
    };

    mutate(formData, {
      onError: (error) => {
        setShowToast({ key: "error", action: error?.message || error });
      },

      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: ["SUPERVISOR_SEARCH"],
        });

        navigate(`/digit-ui/${userType.toLowerCase()}/vendor/registry/supervisor-details/${supervisorId}`, {
          state: {
            showSuccessToast: true,
            message: {
              key: "success",
              action: "UPDATE_SUPERVISOR",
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
                actions: t("ES_VENDOR_SUPERVISOR_DETAILS"),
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
            duration={5000}
          />
        )}
      </div>
    </React.Fragment>
  );
};

export default EditSupervisor;
