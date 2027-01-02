import React, { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FormComposer, Loader, Toast, VerticalTimeline } from "@djb25/digit-ui-react-components";
import { useQueryClient } from "@tanstack/react-query";
import SurveyorConfig from "../../config/SurveyorConfig";

const AddSurveyor = ({ parentUrl, heading }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const userInfo = Digit.UserService.getUser()?.info;
  const userType = userInfo?.type;

  const rawTenantId = Digit.ULBService.getCurrentTenantId();
  const tenantId = rawTenantId?.includes(".") ? rawTenantId : `${rawTenantId}.djb`;

  const [showToast, setShowToast] = useState(null);
  const queryClient = useQueryClient();
  const [canSubmit, setCanSubmit] = useState(false);
  const [mobileExists, setMobileExists] = useState(false);

  const mobileExistsRef = useRef(false);
  const isCheckingMobileRef = useRef(false);
  const lastCheckedMobile = useRef("");

  const { mutateAsync } = Digit.Hooks.fsm.useSurveyorCreate(tenantId);

  const isSupervisor = userInfo?.roles?.some((role) => role.code === "EKYC_SUPERVISOR");

  const { data: supervisorSearchResponse, isLoading: isSupervisorSearchLoading } = Digit.Hooks.fsm.useSupervisorSearch(
    tenantId,
    { status: "ACTIVE" },
    { enabled: isSupervisor, staleTime: Infinity },
  );

  const matchedSupervisor = useMemo(() => {
    if (!supervisorSearchResponse?.supervisors) return null;

    return supervisorSearchResponse.supervisors.find(
      (supervisor) =>
        supervisor.id?.toLowerCase() === userInfo?.uuid?.toLowerCase() ||
        supervisor.owner?.uuid?.toLowerCase() === userInfo?.uuid?.toLowerCase() ||
        supervisor.owner?.mobileNumber === userInfo?.mobileNumber ||
        supervisor.mobileNo === userInfo?.mobileNumber,
    );
  }, [supervisorSearchResponse, userInfo]);

  const [defaultValues, setDefaultValues] = useState(null);

  useEffect(() => {
    if (!isSupervisor) {
      setDefaultValues({
        role: { code: "SURVEYOR", name: "Surveyor" },
        mobileNumber: "",
      });
    } else if (supervisorSearchResponse && !isSupervisorSearchLoading) {
      setDefaultValues({
        role: { code: "SURVEYOR", name: "Surveyor" },
        mobileNumber: "",
        zoneIds: matchedSupervisor?.assignedZoneId || "",
      });
    }
  }, [isSupervisor, supervisorSearchResponse, isSupervisorSearchLoading, matchedSupervisor]);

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

  const Config = useMemo(() => {
    const baseConfig = SurveyorConfig(t, genderMenu);

    if (isSupervisor) {
      return baseConfig.map((section) => ({
        ...section,
        body: section.body.map((field) => {
          if (field.key === "zoneIds") {
            return {
              ...field,
              props: {
                ...field.props,
                disable: true,
              },
            };
          }

          return field;
        }),
      }));
    }

    return baseConfig;
  }, [t, genderMenu, isSupervisor]);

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

  const onFormValueChange = async (setValue, formData) => {
    const mobile = formData?.mobileNumber ? `${formData.mobileNumber}`.trim() : "";

    if (mobile.length === 10 && /^[6-9]\d{9}$/.test(mobile)) {
      if (lastCheckedMobile.current !== mobile) {
        lastCheckedMobile.current = mobile;
        isCheckingMobileRef.current = true;
        setCanSubmit(false);

        try {
          const tenant = Digit.ULBService.getStateId() || "dl";
          const response = await Digit.UserService.userSearch(tenant, { mobileNumber: mobile }, {});

          const exists = Boolean(response?.user && response.user.length > 0);

          mobileExistsRef.current = exists;
          setMobileExists(exists);

          if (exists) {
            setShowToast({
              key: "error",
              action: t("ES_USER_ALREADY_EXISTS_WITH_MOBILE", "User already exists with this mobile number"),
            });

            setCanSubmit(false);
            return;
          }
        } catch (error) {
          console.error("Error checking mobile number:", error);
        } finally {
          isCheckingMobileRef.current = false;
        }
      }
    } else {
      lastCheckedMobile.current = "";
      mobileExistsRef.current = false;

      if (mobileExists) {
        setMobileExists(false);
      }
    }

    const isBasicDetailsFilled =
      formData?.fullName && formData?.mobileNumber && formData?.emailId && formData?.dob && formData?.correspondenceAddress;

    const isFormValid = isBasicDetailsFilled && isValidAge(formData?.dob) && !mobileExistsRef.current && !isCheckingMobileRef.current;

    setCanSubmit(Boolean(isFormValid));
  };

  const closeToast = () => {
    setShowToast(null);
  };

  const onSubmit = async (data) => {
    const mobile = data?.mobileNumber ? `${data.mobileNumber}`.trim() : "";

    if (mobileExistsRef.current) {
      setShowToast({
        key: "error",
        action: t("ES_USER_ALREADY_EXISTS_WITH_MOBILE", "User already exists with this mobile number"),
      });
      return;
    }

    try {
      const tenant = Digit.ULBService.getStateId() || "dl";
      const response = await Digit.UserService.userSearch(tenant, { mobileNumber: mobile }, {});

      if (response?.user && response.user.length > 0) {
        mobileExistsRef.current = true;
        setMobileExists(true);

        setShowToast({
          key: "error",
          action: t("ES_USER_ALREADY_EXISTS_WITH_MOBILE", "User already exists with this mobile number"),
        });

        setCanSubmit(false);
        return;
      }
    } catch (error) {
      console.error("Error verifying mobile number on submit:", error);
    }

    const assignedZone = Array.isArray(data?.zoneIds) ? data.zoneIds.map((ele) => ele.code).join(",") || "" : data?.zoneIds || "";

    const formData = {
      RequestInfo: {
        apiId: "Rainmaker",
        ver: "1.0",
        ts: null,
        action: "_create",
        msgId: `${Date.now()}|en_IN`,
        authToken: Digit.UserService.getUser()?.access_token || userInfo?.authToken,
        ...(isSupervisor && {
          userInfo: {
            id: userInfo?.id,
            uuid: userInfo?.uuid,
            userName: userInfo?.userName,
            name: userInfo?.name,
            type: userType,
            tenantId: userInfo?.tenantId || rawTenantId,
            roles: userInfo?.roles,
          },
        }),
      },
      surveyor: {
        tenantId,
        vendorId: isSupervisor ? matchedSupervisor?.vendorId : undefined,
        supervisorId: isSupervisor ? matchedSupervisor?.id : undefined,
        assignedZoneId: assignedZone,
        description: data?.description || "",
        correspondenceAddress: data?.correspondenceAddress,
        additionalDetails: {
          serviceType: "ekyc",
        },
        owner: {
          tenantId,
          name: data?.fullName,
          fatherOrHusbandName: "Static Father",
          relationship: "FATHER",
          gender: data?.gender?.code || "OTHERS",
          dob: data?.dob ? new Date(data.dob).getTime() : null,
          emailId: data?.emailId,
          mobileNumber: data?.mobileNumber,
        },
      },
    };

    try {
      await mutateAsync(formData);

      queryClient.invalidateQueries({
        queryKey: ["SURVEYOR_SEARCH"],
      });

      navigate(`/digit-ui/${userType.toLowerCase()}/vendor/search-vendor`, {
        state: {
          showSuccessToast: true,
          message: {
            key: "success",
            action: t("ES_VENDOR_ADD_SURVEYOR_SUCCESS"),
          },
        },
      });
    } catch (error) {
      setShowToast({ key: "error", action: error?.message || error });
    }
  };

  if (isSupervisor && (isSupervisorSearchLoading || !defaultValues)) {
    return <Loader />;
  }

  return (
    <React.Fragment>
      <VerticalTimeline
        config={[
          {
            route: "surveyor-details",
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

export default AddSurveyor;
