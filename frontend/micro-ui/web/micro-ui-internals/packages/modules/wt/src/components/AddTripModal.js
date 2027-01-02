import React, { useState, useEffect, useCallback } from "react";

import { TextInput, MultiSelectDropdown, CustomNameDropdown, CardLabel, Loader } from "@djb25/digit-ui-react-components";

import { useForm, Controller } from "react-hook-form";

const AddTripModal = ({ t, closeModal, onSubmit, initialValues }) => {
  const now = new Date();

  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const isEditMode = Boolean(initialValues);
  const normalizeToString = (value) => (value === undefined || value === null ? "" : String(value).trim().toLowerCase());
  const normalizeActiveValue = (value) => {
    const parsedValue = value?.value !== undefined ? value.value : value;
    if (typeof parsedValue === "string") {
      const normalized = parsedValue.trim().toUpperCase();
      return normalized === "TRUE" || normalized === "YES" || normalized === "Y";
    }
    return Boolean(parsedValue);
  };

  const defaultValues = initialValues
    ? {
        ...initialValues,
        arrivalTimeFpl: initialValues.arrivalTimeFpl || initialValues.arrival_time_to_fpl || currentTime,
        departureTimeFpl: initialValues.departureTimeFpl || initialValues.departure_time_from_fpl || currentTime,
        arrivalFixedPoint: initialValues.arrivalFixedPoint || initialValues.arrival_time_delivery_point || currentTime,
        departureFixedPoint: initialValues.departureFixedPoint || initialValues.departure_time_delivery_point || currentTime,
        returnFpl: initialValues.returnFpl || initialValues.time_of_arriving_back_fpl_after_delivery || currentTime,
        frequencyNo: initialValues.frequencyNo || initialValues.trip_no || 1,
        vehicleId: initialValues.vehicleId || initialValues.vehicle_id || "",
        fixedPointCode: initialValues.fixedPointCode || initialValues.fixed_point_code || initialValues.fixedPointId || "",
        fillingPointCode: initialValues.fillingPointCode || initialValues.fillingPointId || "",
        day: initialValues.day || [],
        volume: initialValues.volume || initialValues.volume_water_tobe_delivery || "",
        remarks: initialValues.remarks || "",
        active: normalizeActiveValue(initialValues.active),
      }
    : {
        fixedPointCode: "",

        fillingPointCode: "",

        day: [],

        arrivalTimeFpl: currentTime,

        departureTimeFpl: currentTime,

        arrivalFixedPoint: currentTime,

        departureFixedPoint: currentTime,

        returnFpl: currentTime,

        volume: "",

        remarks: "",

        frequencyNo: 1,

        active: true,
      };

  const {
    register,

    handleSubmit,

    control,

    formState: { errors },

    watch,
  } = useForm({
    defaultValues,
  });

  const tenantId = Digit.ULBService.getCurrentTenantId();

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const handleSearch = useCallback((val) => {
    setSearchQuery(val);
  }, []);

  const { isLoading: isFixedPointLoading, data: fixedPointsData } = Digit.Hooks.wt.useFixedPointSearchAPI(
    {
      tenantId,

      filters: {
        limit: 1000,
        ...(debouncedSearchQuery ? { name: debouncedSearchQuery } : {}),
      },
    },
    { keepPreviousData: true },
  );

  const { isLoading: isFillingPointLoading, data: fillingPointsData } = Digit.Hooks.wt.useFillPointSearch({
    tenantId,

    filters: { limit: 1000 },
  });

  const fixedPoints = [
    ...(fixedPointsData?.waterTankerBookingDetail || []),
    ...(fixedPointsData?.fixedPointTimeTableDetails || []),
    ...(fixedPointsData?.fixedPoints || []),
  ];

  const fillingPoints = fillingPointsData?.fillingPoints || [];

  const initialFixedPointCode = initialValues?.fixedPointCode || initialValues?.fixed_point_code || initialValues?.fixedPointId || "";
  const initialFixedPointName = initialValues?.fixedPointName || initialFixedPointCode || "NA";

  const baseFixedPointOptions = fixedPoints.map((fp) => {
    const code = fp?.fixedPointCode || fp?.applicantDetail?.fixedPointId || fp?.fixedPointId || fp?.code || fp?.id || "";
    const id = fp?.applicantDetail?.fixedPointId || fp?.fixedPointId || fp?.id || code;
    const value = fp?.applicantDetail?.applicantId || fp?.id || fp?.bookingId || code;
    const name = fp?.applicantDetail?.name || fp?.fixedPointName || fp?.name || code || "NA";
    const displayName = code ? `${name} (${code})` : name;
    const mobileNumber = fp?.applicantDetail?.mobileNumber || fp?.mobileNumber || "NA";
    const locality = fp?.address?.locality || fp?.locality || "NA";

    return {
      name: displayName,
      mobileNumber,
      locality,
      displayLabel: `${displayName} | ${mobileNumber} | ${locality}`,
      value,
      code,
      id,
      fullAddress: [
        fp?.address?.houseNo && `${t("WT_HOUSE_NO")} = ${fp.address.houseNo}`,
        fp?.address?.streetName && `${t("WT_STREET_NAME")} = ${fp.address.streetName}`,
        fp?.address?.landmark && `${t("WT_LANDMARK")} = ${fp.address.landmark}`,
        fp?.address?.locality && `${t("WT_LOCALITY")} = ${fp.address.locality}`,
      ]
        .filter(Boolean)
        .join(", "),
    };
  });

  const fixedPointOptions = baseFixedPointOptions.reduce((acc, option) => {
    const isDuplicate = acc.some((existing) =>
      [existing.value, existing.code, existing.id].some((candidate) =>
        [option.value, option.code, option.id].some((incoming) => normalizeToString(candidate) === normalizeToString(incoming)),
      ),
    );
    if (!isDuplicate) acc.push(option);
    return acc;
  }, []);

  const hasInitialFixedPointInOptions =
    initialFixedPointCode &&
    fixedPointOptions.some((opt) =>
      [opt.value, opt.code, opt.id].some((candidate) => normalizeToString(candidate) === normalizeToString(initialFixedPointCode)),
    );

  if (initialFixedPointCode && !hasInitialFixedPointInOptions) {
    const displayName =
      initialFixedPointCode && normalizeToString(initialFixedPointName) !== normalizeToString(initialFixedPointCode)
        ? `${initialFixedPointName} (${initialFixedPointCode})`
        : initialFixedPointName;
    fixedPointOptions.unshift({
      name: displayName,
      mobileNumber: "NA",
      locality: "NA",
      displayLabel: `${displayName} | NA | NA`,
      value: initialFixedPointCode,
      code: initialFixedPointCode,
      id: initialValues?.fixedPointId || initialFixedPointCode,
      fullAddress: "",
    });
  }

  const getFixedPointByAnyKey = (selectedValue) =>
    fixedPointOptions.find((opt) =>
      [opt.value, opt.code, opt.id].some((candidate) => normalizeToString(candidate) === normalizeToString(selectedValue)),
    );

  const fillingPointOptions = fillingPoints.map((fp) => ({
    displayLabel: fp?.fillingPointName || "NA",

    value: fp?.fillingPointId || fp?.id,

    eeName: fp?.eeName || "NA",

    aeName: fp?.aeName || "NA",
  }));

  const selectedFixedPointCode = watch("fixedPointCode");

  const selectedFixedPoint = getFixedPointByAnyKey(selectedFixedPointCode);

  const dayOptions = [
    { label: t("MONDAY"), value: "MONDAY" },

    { label: t("TUESDAY"), value: "TUESDAY" },

    { label: t("WEDNESDAY"), value: "WEDNESDAY" },

    { label: t("THURSDAY"), value: "THURSDAY" },

    { label: t("FRIDAY"), value: "FRIDAY" },

    { label: t("SATURDAY"), value: "SATURDAY" },

    { label: t("SUNDAY"), value: "SUNDAY" },
  ];

  const activeOptions = [
    { label: "true", value: true },
    { label: "false", value: false },
  ];

  const formData = watch();

  const isFormValid =
    formData?.fixedPointCode &&
    formData?.fillingPointCode &&
    formData?.day &&
    Array.isArray(formData?.day) &&
    formData?.day?.length > 0 &&
    formData?.arrivalTimeFpl &&
    formData?.departureTimeFpl &&
    formData?.arrivalFixedPoint &&
    formData?.departureFixedPoint &&
    formData?.returnFpl &&
    formData?.volume !== "" &&
    formData?.volume !== undefined &&
    formData?.volume !== null;

  const onFormSubmit = (data) => {
    const selectedFixedPoint = getFixedPointByAnyKey(data.fixedPointCode);
    const enrichedData = {
      ...data,
      fixedPointId: selectedFixedPoint ? selectedFixedPoint.id : initialValues?.fixedPointId || "",
      fixedPointCode: selectedFixedPoint ? selectedFixedPoint.code : data.fixedPointCode || initialValues?.fixedPointCode || "",
    };
    onSubmit(enrichedData);
  };

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: "fixed",

        top: 30,

        left: 0,

        width: "100%",

        height: "100%",

        backgroundColor: "rgba(0, 0, 0, 0.5)",

        display: "flex",

        justifyContent: "center",

        alignItems: "center",

        zIndex: 200000,
      }}
    >
      <style>
        {`

          .custom-modal-content {

            background-color: #fff;

            border-radius: 8px;

            width: 70%;

            max-width: 800px;

            max-height: 90vh;

            display: flex;

            flex-direction: column;

            box-shadow: 0 4px 12px rgba(0,0,0,0.15);

            position: relative;

          }

          .add-trip-form {

            display: grid;

            grid-template-columns: repeat(2, 1fr);

            gap: 20px;

          }

          @media (max-width: 768px) {

            .custom-modal-content {

              width: 90%;

              max-height: 85vh;

            }

            .add-trip-form {

              grid-template-columns: 1fr;

              gap: 15px;

            }

          }

          @media (max-width: 480px) {

            .custom-modal-content {

              width: 95%;

              max-height: 95vh;

            }

            .custom-modal-body {

              padding: 15px !important;

            }

            .custom-modal-footer {

              padding: 12px 15px !important;

              flex-direction: row;

              justify-content: flex-end;

            }

            .custom-modal-header {

                padding: 12px 15px !important;

            }

            .custom-modal-header h1 {

                font-size: 18px !important;

            }

          }

           @media (max-width: 320px) {

             .custom-modal-footer {

              flex-direction: column-reverse;

              align-items: stretch;

            }

            .custom-modal-footer button {

              width: 100%;

            }

          }

        `}
      </style>

      <div className="custom-modal-content">
        {/* Header */}

        <div
          className="custom-modal-header"
          style={{
            padding: "16px 24px",

            borderBottom: "1px solid #eee",

            display: "flex",

            justifyContent: "space-between",

            alignItems: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: "600", color: "#1D4E7F" }}>{initialValues ? t("WT_EDIT_TRIP") : t("WT_ADD_TRIP")}</h1>

          <button
            onClick={closeModal}
            style={{
              background: "none",

              border: "none",

              fontSize: "24px",

              cursor: "pointer",

              color: "#666",
            }}
          >
            ×
          </button>
        </div>

        {/* Body */}

        <div
          className="custom-modal-body"
          style={{
            padding: "24px",

            overflowY: "auto",
          }}
        >
          <div className="add-trip-form">
            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_FIXED_POINT_CODE")}</CardLabel>

              {isFixedPointLoading ? (
                <Loader />
              ) : (
                <Controller
                  control={control}
                  name="fixedPointCode"
                  defaultValue={defaultValues.fixedPointCode || defaultValues.fixedPointId || ""}
                  render={(props) => (
                    <CustomNameDropdown
                      option={fixedPointOptions}
                      optionKey="displayLabel"
                      selected={getFixedPointByAnyKey(props.value)}
                      select={(val) => props.onChange(val.code || val.id || val.value)}
                      t={t}
                      optionsHeader={{
                        name: "WT_NAME",

                        mobileNumber: "WT_MOBILE_NUMBER",

                        locality: "WT_LOCALITY",
                      }}
                      onSearch={handleSearch}
                    />
                  )}
                />
              )}

              {selectedFixedPoint?.fullAddress && (
                <div
                  style={{
                    marginTop: "8px",

                    padding: "10px",

                    backgroundColor: "#f9f9f9",

                    border: "1px solid #ddd",

                    borderRadius: "4px",

                    fontSize: "14px",

                    color: "#555",
                  }}
                >
                  <strong>{t("WT_ADDRESS")}:</strong> {selectedFixedPoint.fullAddress}
                </div>
              )}
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_FILLING_POINT")}</CardLabel>

              {isFillingPointLoading ? (
                <Loader />
              ) : (
                <Controller
                  control={control}
                  name="fillingPointCode"
                  defaultValue={defaultValues.fillingPointCode}
                  render={(props) => (
                    <CustomNameDropdown
                      option={fillingPointOptions}
                      optionKey="displayLabel"
                      selected={fillingPointOptions.find((opt) => opt.value === props.value)}
                      select={(val) => props.onChange(val.value)}
                      t={t}
                    />
                  )}
                />
              )}
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_DAY")}</CardLabel>

              <Controller
                control={control}
                name="day"
                render={(props) => (
                  <MultiSelectDropdown
                    options={dayOptions}
                    optionsKey="label"
                    selected={dayOptions.filter((opt) => (props.value || []).some((v) => v === opt.value || v?.value === opt.value))}
                    onSelect={(val) => {
                      const selectedData = (val || []).map((v) => (v?.[1] ? v[1] : v?.value || v));

                      props.onChange(selectedData);
                    }}
                    t={t}
                    defaultLabel={t("WT_SELECT_DAYS")}
                    defaultUnit={t("WT_DAYS")}
                    ServerStyle={{
                      backgroundColor: "#fff",
                      zIndex: 1000,
                      border: "1px solid #ccc",
                      boxShadow: "0px 4px 6px rgba(0,0,0,0.1)",
                      borderRadius: "4px",
                    }}
                  />
                )}
              />
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_ARRIVAL_TIME_TO_FPL")}</CardLabel>

              <Controller
                control={control}
                name="arrivalTimeFpl"
                defaultValue={defaultValues.arrivalTimeFpl}
                render={(props) => (
                  <TextInput type="time" value={props.value} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />
                )}
              />
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_DEPARTURE_TIME_FROM_FPL")}</CardLabel>

              <Controller
                control={control}
                name="departureTimeFpl"
                defaultValue={defaultValues.departureTimeFpl}
                render={(props) => (
                  <TextInput type="time" value={props.value} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />
                )}
              />
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_ARRIVAL_AT_FIXED_POINT")}</CardLabel>

              <Controller
                control={control}
                name="arrivalFixedPoint"
                defaultValue={defaultValues.arrivalFixedPoint}
                render={(props) => (
                  <TextInput type="time" value={props.value} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />
                )}
              />
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_DEPARTURE_AT_FIXED_POINT")}</CardLabel>

              <Controller
                control={control}
                name="departureFixedPoint"
                defaultValue={defaultValues.departureFixedPoint}
                render={(props) => (
                  <TextInput type="time" value={props.value} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />
                )}
              />
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_RETURN_TO_FPL")}</CardLabel>

              <Controller
                control={control}
                name="returnFpl"
                defaultValue={defaultValues.returnFpl}
                render={(props) => (
                  <TextInput type="time" value={props.value} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />
                )}
              />
            </div>

            <div className="field-group">
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_VOLUME")}</CardLabel>

              <Controller
                control={control}
                name="volume"
                defaultValue={defaultValues.volume}
                render={(props) => <TextInput value={props.value} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />}
              />
            </div>

            {isEditMode && (
              <div className="field-group">
                <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_ACTIVE")}</CardLabel>
                <Controller
                  control={control}
                  name="active"
                  defaultValue={defaultValues.active}
                  render={(props) => (
                    <CustomNameDropdown
                      option={activeOptions}
                      optionKey="label"
                      selected={activeOptions.find((opt) => opt.value === normalizeActiveValue(props.value)) || activeOptions[0]}
                      select={(val) => props.onChange(val.value)}
                      t={t}
                    />
                  )}
                />
              </div>
            )}

            <div className="field-group remarks-field-group" style={{ gridColumn: "span 2" }}>
              <CardLabel style={{ marginBottom: "8px", fontWeight: "500" }}>{t("WT_REMARKS")}</CardLabel>

              <Controller
                control={control}
                name="remarks"
                defaultValue={defaultValues.remarks}
                render={(props) => <TextInput value={props.value} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />}
              />
            </div>
          </div>
        </div>

        {/* Footer */}

        <div
          className="custom-modal-footer"
          style={{
            padding: "16px 24px",

            borderTop: "1px solid #eee",

            display: "flex",

            justifyContent: "flex-end",

            gap: "12px",
          }}
        >
          <button
            onClick={closeModal}
            className="submit-bar secondary fit"
          >
            {t("CS_COMMON_CANCEL")}
          </button>

          <button
            className="button-save"
            // disabled={!isFormValid}

            onClick={handleSubmit(onFormSubmit)}
            style={{
              padding: "8px 20px",

              background: "#1D4E7F",

              color: "#ffffffff",

              border: "none",

              borderRadius: "4px",

              cursor: "pointer",
            }}
          >
            {initialValues ? t("WT_UPDATE") : t("CS_COMMON_SAVE")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddTripModal;
