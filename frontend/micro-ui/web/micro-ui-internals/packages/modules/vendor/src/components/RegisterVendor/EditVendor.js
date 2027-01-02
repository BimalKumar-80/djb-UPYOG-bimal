import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormComposer, Loader, Toast, VerticalTimeline } from "@djb25/digit-ui-react-components";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import VendorConfig from "../../config/VendorConfig";

const EditVendor = () => {
  const rawTenantId = Digit.ULBService.getCurrentTenantId();
  const tenantId = rawTenantId?.includes(".") ? rawTenantId : `${rawTenantId}.djb`;

  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: dsoId } = useParams();

  const [showToast, setShowToast] = useState(null);
  const [canSubmit, setCanSubmit] = useState(true);
  const [defaultValues, setDefaultValues] = useState({});
  const [dsoDetails, setDsoDetails] = useState({});
  const [genderMenu, setGenderMenu] = useState([]);
  const [zones, setZones] = useState([]);

  const queryClient = useQueryClient();

  const userInfo = Digit.UserService.getUser()?.info;
  const userType = userInfo?.type;

  const [, setMutationHappened] = Digit.Hooks.useSessionStorage("FSM_MUTATION_HAPPENED", false);

  const [, , clearError] = Digit.Hooks.useSessionStorage("FSM_ERROR_DATA", false);

  const [, , clearSuccessData] = Digit.Hooks.useSessionStorage("FSM_MUTATION_SUCCESS_DATA", false);

  const { data: dsoData, isLoading: daoDataLoading } = Digit.Hooks.fsm.useDsoSearch(tenantId, { ids: dsoId }, { staleTime: Infinity });

  const stateId = Digit.ULBService.getStateId();

  const { data: genderTypeData } = Digit.Hooks.obps.useMDMS(stateId, "common-masters", ["GenderType"]);

  const { data: zroData, isLoading } = Digit.Hooks.useCommonMDMS(tenantId, "common-masters", ["ZroOfficeList"]);

  const { mutate } = Digit.Hooks.fsm.useVendorUpdate(tenantId);
  const { setToast } = Digit.Hooks.useToast();

  // Clear previous mutation states
  useEffect(() => {
    setMutationHappened(false);
    clearSuccessData();
    clearError();
  }, []);

  // Prepare ZRO office options
  useEffect(() => {
    const zroOfficeList = zroData?.["common-masters"]?.ZroOfficeList || zroData?.MdmsRes?.["common-masters"]?.ZroOfficeList || [];

    if (Array.isArray(zroOfficeList)) {
      const activeZros = zroOfficeList
        .filter((zro) => zro && zro.active)
        .map((zro) => ({
          code: zro.code,
          name: zro.code,
        }));

      setZones(activeZros);
    }
  }, [zroData]);

  // Prepare gender options
  useEffect(() => {
    if (genderTypeData?.["common-masters"]?.GenderType?.length) {
      const menuItems = genderTypeData["common-masters"].GenderType.filter((data) => data.active).map((genderDetails) => ({
        i18nKey: `COMMON_GENDER_${genderDetails.code}`,
        code: `${genderDetails.code}`,
        value: `${genderDetails.code}`,
      }));

      setGenderMenu(menuItems);
    }
  }, [genderTypeData]);

  // Populate vendor form values
  useEffect(() => {
    if (dsoData && dsoData[0]) {
      const dsoDetails = dsoData[0]?.dsoDetails;

      if (!dsoDetails) return;

      setDsoDetails(dsoDetails);

      const serviceType = {
        i18nKey: dsoDetails?.additionalDetails?.serviceType?.toUpperCase(),
        code: dsoDetails?.additionalDetails?.serviceType,
      };

      const values = {
        vendorName: dsoDetails?.name,

        propertyAddress: {
          pincode: dsoDetails?.address?.pincode || "",
          city: {
            code: tenantId,
            name: dsoDetails?.address?.city,
            i18nKey: `TENANT_TENANTS_${tenantId.toUpperCase().replace(".", "_")}`,
          },
          locality: {
            ...dsoDetails?.address?.locality,
            i18nkey: `${dsoDetails?.tenantId.toUpperCase().split(".").join("_")}_REVENUE_${dsoDetails?.address?.locality?.code}`,
          },
          houseNo: dsoDetails?.address?.doorNo || "",
          streetName: dsoDetails?.address?.street || "",
          subLocality: dsoDetails?.address?.subLocality,
          addressLine1: dsoDetails?.address?.addressLine1,
          addressLine2: dsoDetails?.address?.addressLine2,
          actualAssembly: dsoDetails?.address?.actualAssembly,
          actualWard: dsoDetails?.address?.actualWard,
          actualZone: dsoDetails?.address?.actualZone,
          landmark: dsoDetails?.address?.landmark || "",
          latitude: dsoDetails?.address?.geoLocation?.latitude || "",
          longitude: dsoDetails?.address?.geoLocation?.longitude || "",
        },

        cpt: {
          details: {
            address: {
              pincode: dsoDetails.address.pincode,
              city: {
                code: tenantId,
                name: dsoDetails.address.city,
                i18nKey: `TENANT_TENANTS_${tenantId.toUpperCase().replace(".", "_")}`,
              },
              locality: {
                ...dsoDetails.address.locality,
                i18nKey: `${dsoDetails.tenantId.toUpperCase().replace(".", "_")}_REVENUE_${dsoDetails.address.locality.code}`,
              },
              houseNo: dsoDetails.address.doorNo,
              street: dsoDetails.address.street,
              subLocality: dsoDetails.address.subLocality,
              addressLine1: dsoDetails.address.addressLine1,
              addressLine2: dsoDetails.address.addressLine2,
              actualAssembly: dsoDetails.address.actualAssembly,
              actualWard: dsoDetails.address.actualWard,
              actualZone: dsoDetails.address.actualZone,
              landmark: dsoDetails.address.landmark,
              geoLocation: {
                latitude: dsoDetails.address.geoLocation?.latitude,
                longitude: dsoDetails.address.geoLocation?.longitude,
              },
            },
            additionalDetails: {
              assembly: "",
              block: "",
              zone: "",
            },
          },
        },

        phone: dsoDetails?.owner?.mobileNumber,
        ownerName: dsoDetails?.owner?.name,
        contractEndDate: Digit.DateUtils.ConvertTimestampToDate(dsoDetails.contractEndDate, "yyyy-MM-dd"),
        contractStartDate: Digit.DateUtils.ConvertTimestampToDate(dsoDetails.contractStartDate, "yyyy-MM-dd"),
        fatherOrHusbandName: dsoDetails?.owner?.fatherOrHusbandName,
        relationship: dsoDetails?.owner?.relationship,

        gender: dsoDetails?.owner?.gender
          ? {
              code: dsoDetails.owner.gender,
              value: dsoDetails.owner.gender,
              i18nKey: `COMMON_GENDER_${dsoDetails.owner.gender}`,
            }
          : null,

        dob: dsoDetails?.owner?.dob && Digit.DateUtils.ConvertTimestampToDate(dsoDetails?.owner?.dob, "yyyy-MM-dd"),

        emailId: dsoDetails?.owner?.emailId === "abc@egov.com" ? "" : dsoDetails?.owner?.emailId,

        correspondenceAddress: dsoDetails?.owner?.correspondenceAddress,
        additionalDetails: dsoDetails?.additionalDetails?.description,
        vendorId: dsoDetails?.vendor_id,
        serviceType,
        zoneIds: dsoDetails?.zoneIds,
      };

      setDefaultValues(values);
    }
  }, [dsoData]);

  // Convert zone IDs into dropdown objects
  useEffect(() => {
    if (!zones.length || !dsoDetails.zoneIds?.length) return;

    if (typeof dsoDetails.zoneIds[0] === "object") return;

    setDefaultValues((prev) => ({
      ...prev,
      zoneIds: zones.filter((z) => {
        const prevZones = prev?.zoneIds || [];

        return prevZones.some((prevZ) => (typeof prevZ === "object" ? prevZ?.code === z.code : prevZ === z.code || prevZ === z.name));
      }),
    }));
  }, [dsoDetails?.zoneIds, zones]);

  const onFormValueChange = (setValue, data) => {
    const isVendorDetailsFilled = data?.vendorName && data?.phone && data?.serviceType?.code;

    const isEkyc = data?.serviceType?.code?.toUpperCase() === "EKYC" || data?.serviceType?.i18nKey?.toUpperCase() === "EKYC";

    let isEkycFieldsFilled = true;

    if (isEkyc) {
      isEkycFieldsFilled =
        data?.ownerName && data?.contractStartDate && data?.contractEndDate && data?.zoneIds?.length > 0 && data?.gender && data?.dob;
    }

    setCanSubmit(!!(isVendorDetailsFilled && isEkycFieldsFilled));
  };

  const closeToast = () => {
    setShowToast(null);
  };

  const onSubmit = (data) => {
    const mergedData = { ...data };
    const address = mergedData?.propertyAddress;

    const pincode = address?.pincode;
    const street = address?.streetName;
    const doorNo = address?.houseNo;
    const landmark = address?.landmark;

    const city = address?.city?.name;
    const state = address?.city?.name;
    const district = address?.city?.name;
    const region = address?.city?.name;

    const localityCode = address?.locality?.code;
    const localityName = address?.locality?.name;
    const localityArea = address?.subLocality;
    const wardCode = address?.ward?.code;
    const wardName = address?.ward?.name;
    const subLocality = address?.subLocality?.name || address?.subLocality;

    const addressLine1 = address?.addressLine1;
    const addressLine2 = address?.addressLine2;
    const actualAssembly = address?.actualAssembly;
    const actualWard = address?.actualWard;
    const actualZone = address?.actualZone;

    const name = mergedData?.vendorName;
    const plotNo = mergedData?.plotNo?.trim();
    const buildingName = mergedData?.buildingName?.trim();
    const emailId = mergedData?.emailId;
    const phone = mergedData?.phone;

    const isEkyc = mergedData?.serviceType?.code?.toUpperCase() === "EKYC" || mergedData?.serviceType?.i18nKey?.toUpperCase() === "EKYC";

    let vendorData = {
      ...dsoDetails,
      tenantId,
      name,
      agencyType: "ULB",
      paymentPreference: "post-service",

      address: {
        ...dsoDetails.address,
        tenantId,
        landmark,
        doorNo,
        plotNo,
        street,
        city,
        district,
        region,
        state,
        country: "india",
        pincode,
        buildingName,

        locality: {
          ...dsoDetails.address.locality,
          code: localityCode || "",
          name: localityName || "",
          label: "Locality",
          area: localityArea || "",
        },

        subLocality,
        addressLine1,
        addressLine2,
        actualAssembly,
        actualWard,
        actualZone,

        ward: wardCode
          ? {
              code: wardCode,
              name: wardName,
            }
          : undefined,

        geoLocation: {
          ...dsoDetails.address.geoLocation,
          latitude: mergedData?.address?.latitude || 28.6139,
          longitude: mergedData?.address?.longitude || 77.209,
        },
      },

      owner: {
        ...dsoDetails.owner,
        tenantId: "dl",
        name: mergedData?.ownerName || name,
        fatherOrHusbandName: mergedData?.fatherOrHusbandName || name,
        relationship: mergedData?.relationship?.code || "OTHER",
        gender: mergedData?.gender?.code || mergedData?.gender || defaultValues?.gender?.code,
        dob: mergedData?.dob ? new Date(mergedData.dob).getTime() : new Date("1/1/1970").getTime(),
        emailId: emailId || "",
        mobileNumber: phone,
      },

      additionalDetails: {
        serviceType: isEkyc ? "ekyc" : mergedData?.serviceType?.code,
      },

      vehicles: [],
      drivers: [],
      source: isEkyc ? "eKYC Portal" : "WhatsApp",
    };

    if (isEkyc) {
      vendorData = {
        ...vendorData,
        zoneIds: mergedData?.zoneIds?.map((z) => z?.code) || [],
        clusterIds: mergedData?.clusterIds?.map((c) => c?.[1]?.code) || [],
        contractStartDate: mergedData.contractStartDate ? new Date(mergedData.contractStartDate).getTime() : null,
        contractEndDate: mergedData.contractEndDate ? new Date(mergedData.contractEndDate).getTime() : null,
      };
    }

    const payload = {
      vendor: vendorData,
    };

    if (isEkyc) {
      payload.RequestInfo = {
        apiId: "Rainmaker",
        msgId: "ekyc-vendor-create",
      };
    }

    mutate(payload, {
      onError: (error) => {
        setShowToast({
          key: "error",
          action: error?.message || error,
        });
      },

      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: ["DSO_SEARCH"],
        });

        setToast({
          key: "success",
          action: "ES_VENDOR_UPDATE_VENDOR",
        });

        navigate(`/digit-ui/${userType.toLowerCase()}/vendor/search-vendor`);
      },
    });
  };

  const config = React.useMemo(() => {
    const addressHeader = dsoDetails?.additionalDetails?.serviceType === "ekyc" ? "PT_LOCATION_DETAILS_EKYC" : "PT_LOCATION_DETAILS";

    return VendorConfig(t, defaultValues?.serviceType?.i18nKey || "", genderMenu, true, addressHeader);
  }, [t, defaultValues?.serviceType?.i18nKey, genderMenu]);

  if (daoDataLoading || isLoading || Object.keys(defaultValues).length === 0) {
    return <Loader />;
  }

  return (
    <React.Fragment>
      <VerticalTimeline
        config={[
          {
            timeLine: [
              {
                actions: t("ES_FSM_REGISTRY_TITLE_EDIT_VENDOR"),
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
          config={config
            .filter((i) => !i.hideInEmployee)
            .map((config) => ({
              ...config,
              body: config.body.filter((a) => !a.hideInEmployee),
            }))}
          fieldStyle={{ marginRight: 0 }}
          onSubmit={onSubmit}
          defaultValues={defaultValues}
          onFormValueChange={onFormValueChange}
          noBreakLine={true}
        />

        {showToast && (
          <Toast
            error={showToast.key === "error"}
            label={t(showToast.key === "success" ? `ES_FSM_REGISTRY_${showToast.action}_SUCCESS` : showToast.action, { nsSeparator: false })}
            onClose={closeToast}
          />
        )}
      </div>
    </React.Fragment>
  );
};

export default EditVendor;
