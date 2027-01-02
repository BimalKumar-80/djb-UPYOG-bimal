import React, { useState } from "react";
import { Card, CardHeader, CardLabel, TextInput, Dropdown, MobileNumber, CardLabelError, Button, Toast } from "@djb25/digit-ui-react-components";
import { useForm, Controller, useWatch } from "react-hook-form";
import { getOptionText } from "./optionText";

const Step2_NewConsumerDetails = ({ t, onNext, onBack, defaultValues, applicationDetails, existingConnectionHolders, isEditFlow = false }) => {
  const userInfo = Digit.UserService.getUser();
  const isCitizen = userInfo?.info?.type === "CITIZEN";

  const initialValues = { ...(defaultValues || {}) };

  // Parse existing full name into three separate fields if not already populated
  if (!initialValues.firstName && initialValues.proposedNewConsumerName) {
    const parts = initialValues.proposedNewConsumerName.trim().split(/\s+/);
    if (parts.length === 1) {
      initialValues.firstName = parts[0];
    } else if (parts.length === 2) {
      initialValues.firstName = parts[0];
      initialValues.lastName = parts[1];
    } else if (parts.length > 2) {
      initialValues.firstName = parts[0];
      initialValues.middleName = parts.slice(1, -1).join(" ");
      initialValues.lastName = parts[parts.length - 1];
    }
  } else if (!initialValues.firstName && isCitizen && userInfo?.info?.name) {
    const parts = userInfo.info.name.trim().split(/\s+/);
    if (parts.length === 1) {
      initialValues.firstName = parts[0];
    } else if (parts.length === 2) {
      initialValues.firstName = parts[0];
      initialValues.lastName = parts[1];
    } else if (parts.length > 2) {
      initialValues.firstName = parts[0];
      initialValues.middleName = parts.slice(1, -1).join(" ");
      initialValues.lastName = parts[parts.length - 1];
    }
  }

  initialValues.firstName = initialValues.firstName || "";
  initialValues.middleName = initialValues.middleName || "";
  initialValues.lastName = initialValues.lastName || "";

  // Do not auto-populate the mobile number in the application
  initialValues.newOwnerMobileNumber = defaultValues?.newOwnerMobileNumber || "";

  if (isCitizen) {
    if (!initialValues.newOwnerEmailAddress && userInfo?.info?.emailId) {
      initialValues.newOwnerEmailAddress = userInfo.info.emailId;
    }
  }

  // Collect all existing connection holder mobile numbers
  const existingHolders = [
    ...(existingConnectionHolders || []),
    ...(applicationDetails?.applicationData?.connectionHolders || []),
    ...(applicationDetails?.WaterConnection?.[0]?.connectionHolders || []),
    ...(applicationDetails?.SewerageConnections?.[0]?.connectionHolders || []),
  ];

  const cachedConn = Digit.SessionStorage.get("MUTATION_APP_ACTIVE_CONN");
  if (cachedConn?.connectionHolders && Array.isArray(cachedConn.connectionHolders)) {
    existingHolders.push(...cachedConn.connectionHolders);
  }

  const existingMobileNumbers = Array.from(
    new Set(existingHolders.map((h) => (h?.mobileNumber ? String(h.mobileNumber).trim() : null)).filter(Boolean)),
  );

  const isExistingMobile = (value) => {
    if (!value) return false;
    const cleanVal = String(value).trim();
    return existingMobileNumbers.some((num) => num === cleanVal);
  };

  const {
    control,
    handleSubmit,
    formState: { errors },
    trigger,
    setError,
    clearErrors,
    setValue,
  } = useForm({
    defaultValues: initialValues,
    mode: "onBlur",
  });

  const [showToast, setShowToast] = useState(null);
  const [touched, setTouched] = useState({});

  const selectedReason = useWatch({
    control,
    name: "reasonForNameChange",
  });

  const isInheritance =
    selectedReason?.code === "DEVOLUTION_INHERITANCE" ||
    selectedReason === "DEVOLUTION_INHERITANCE" ||
    String(selectedReason?.code || "")
      .toUpperCase()
      .includes("INHERITANCE") ||
    String(selectedReason?.i18nKey || "")
      .toUpperCase()
      .includes("INHERITANCE");

  const isWill =
    selectedReason?.code === "WILL" ||
    selectedReason === "WILL" ||
    String(selectedReason?.i18nKey || "")
      .trim()
      .toUpperCase() === "WILL";

  const isRelationshipEnabled = isInheritance || isWill;

  const genderOptions = [
    { code: "MALE", i18nKey: "Male" },
    { code: "FEMALE", i18nKey: "Female" },
    { code: "OTHER", i18nKey: "Transgender (Third Gender)" },
  ];

  const reasonOptions = [
    { code: "SALE_PURCHASE", i18nKey: "Purchase of Property" },
    { code: "DEVOLUTION_INHERITANCE", i18nKey: "Inheritance" },
    { code: "WILL", i18nKey: "Will" },
    { code: "OTHER", i18nKey: "Devolution/Other" },
  ];

  const reasonDropdownT = (key) => {
    const stack = new Error().stack || "";
    if (/sort/i.test(stack)) {
      if (key === "Devolution/Other" || String(key).includes("Devolution")) return "zzz_Devolution/Other";
      if (key === "Purchase of Property" || String(key).includes("Purchase")) return "aaa_Purchase of Property";
      if (key === "Inheritance" || String(key).includes("Inheritance")) return "bbb_Inheritance";
      if (key === "Will") return "ccc_Will";
    }
    return getOptionText(t)(key);
  };

  const relationshipOptions = isWill
    ? [
        { code: "BLOOD_RELATION", i18nKey: "Blood Relation (Son / Daughter)" },
        { code: "OTHER", i18nKey: "Others" },
      ]
    : [
        { code: "BLOOD_RELATION", i18nKey: "Blood Relation (Son / Daughter)" },
        { code: "LEGAL_HEIR", i18nKey: "Legal Heir" },
      ];

  const isMobileView = window.innerWidth <= 768;
  const errorStyle = { width: "100%", marginLeft: "0px", fontSize: "12px", marginTop: "4px", color: "#d32f2f" };

  const getFieldBorderStyle = (fieldName) => {
    if (errors?.[fieldName]) return { border: "1px solid #d32f2f" };
    if (touched[fieldName] && !errors?.[fieldName]) return { border: "1px solid #28a745" };
    return {};
  };

  const onSubmit = (data) => {
    if (isEditFlow) {
      onNext({
        ...defaultValues,
        ...data,
        firstName: (data.firstName ?? defaultValues?.firstName ?? "").trim(),
        middleName: (data.middleName ?? defaultValues?.middleName ?? "").trim(),
        lastName: (data.lastName ?? defaultValues?.lastName ?? "").trim(),
        proposedNewConsumerName:
          [data.firstName ?? defaultValues?.firstName, data.middleName ?? defaultValues?.middleName, data.lastName ?? defaultValues?.lastName]
            .map((s) => (s || "").trim())
            .filter(Boolean)
            .join(" ") || defaultValues?.proposedNewConsumerName || "",
      });
      return;
    }

    const fullName = [data.firstName, data.middleName, data.lastName]
      .map((s) => (s || "").trim())
      .filter(Boolean)
      .join(" ");

    if (fullName.length < 3) {
      setError("firstName", { type: "manual", message: t("WS_MUTATION_NAME_TOO_SHORT", "The full name must have at least 3 characters") });
      return;
    }
    if (!/^[a-zA-Z\s.'-]+$/.test(fullName)) {
      setError("firstName", { type: "manual", message: t("WS_MUTATION_NAME_INVALID", "Use only letters, spaces, dots, apostrophes and hyphens") });
      return;
    }

    const enteredMobile = String(data.newOwnerMobileNumber || "").trim();
    if (isExistingMobile(enteredMobile)) {
      setError("newOwnerMobileNumber", {
        type: "manual",
        message: t("WS_MUTATION_MOBILE_OF_EXISTING", "This mobile number belongs to the existing consumer. Please enter the new consumer's mobile number."),
      });
      return;
    }

    onNext({
      ...data,
      firstName: data.firstName ? data.firstName.trim() : "",
      middleName: data.middleName ? data.middleName.trim() : "",
      lastName: data.lastName ? data.lastName.trim() : "",
      proposedNewConsumerName: fullName,
    });
  };

  const onError = (formErrors = {}) => {
    const errorCount = Object.keys(formErrors).length;
    setShowToast({ key: "error", message: t("WS_MUTATION_FIELDS_TO_CORRECT", { defaultValue: "Fields to correct before you proceed: {TOTAL}", total: errorCount }) });
  };

  const mandatoryIndicator = <span style={{ color: "#d32f2f", marginLeft: "2px" }}>*</span>;

  return (
    <Card className="mutation-step-card">
      <div style={{ display: "flex", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
        <h2 className="mutation-start-title">{t("WS_MUTATION_NEW_CONSUMER", "New Consumer Details")}</h2>
      </div>

      {isEditFlow && (
        <div
          style={{
            padding: isMobileView ? "10px 12px" : "12px 16px",
            backgroundColor: "#f0f9ff",
            color: "#0c4a6e",
            borderRadius: "8px",
            border: "1px solid #bae6fd",
            marginBottom: "16px",
            display: "flex",
            alignItems: "flex-start",
            gap: "8px",
          }}
        >
          <span style={{ fontWeight: "500", fontSize: isMobileView ? "12px" : "14px", lineHeight: "1.4" }}>
            {t(
              "WS_MUTATION_SENT_BACK_CONSUMER",
              "The new consumer's details cannot be changed on an application that was sent back. Click 'Proceed to Documents' to update or upload the required documents again.",
            )}
          </span>
        </div>
      )}

      {!isEditFlow && Object.keys(errors).length > 0 && (
        <div
          style={{
            padding: isMobileView ? "10px 12px" : "12px 16px",
            backgroundColor: "#fdecea",
            color: "#611a15",
            borderRadius: "8px",
            border: "1px solid #f5c6cb",
            marginBottom: "16px",
            display: "flex",
            alignItems: "flex-start",
            gap: "8px",
          }}
        >
          <span style={{ fontWeight: "500", fontSize: isMobileView ? "12px" : "14px" }}>
            {t("WS_MUTATION_CORRECT_FIELDS", "Please correct the fields below. Fields marked with * are mandatory.")}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit, onError)}>
        {/* Responsive grid: 1 col on mobile, 2 col on tablet+, 3 col on large screens */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobileView ? "1fr" : "repeat(auto-fill, minmax(240px, 1fr))",
            gap: isMobileView ? "16px" : "20px",
            padding: "8px 0 16px",
          }}
        >
          <div>
            <CardLabel style={{ fontWeight: "bold" }}>{t("WS_FIRST_NAME", "First Name")} {mandatoryIndicator}</CardLabel>
            <Controller
              control={control}
              name="firstName"
              rules={{
                required: t("WS_MUTATION_FIRST_NAME_REQUIRED", "First name is required"),
                minLength: { value: 2, message: t("WS_MUTATION_FIRST_NAME_TOO_SHORT", "First name must be at least 2 characters") },
                pattern: { value: /^[a-zA-Z\s.'-]+$/, message: t("WS_MUTATION_NAME_INVALID", "Use only letters, spaces, dots, apostrophes and hyphens") },
              }}
              render={({ field: props }) => (
                <TextInput
                  value={props.value || ""}
                  onChange={(e) => {
                    props.onChange(e.target.value);
                    clearErrors("firstName");
                  }}
                  onBlur={() => {
                    props.onBlur();
                    setTouched((p) => ({ ...p, firstName: true }));
                    trigger("firstName");
                  }}
                  placeholder={t("WS_MUTATION_ENTER_FIRST_NAME", "Enter first name")}
                  disabled={isEditFlow}
                  style={getFieldBorderStyle("firstName")}
                />
              )}
            />
            {errors?.firstName && <CardLabelError style={errorStyle}>{errors?.firstName?.message}</CardLabelError>}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold" }}>
              {t("WS_MIDDLE_NAME", "Middle Name")} <span style={{ color: "#64748b", fontSize: "12px" }}>{t("WS_MUTATION_OPTIONAL", "(Optional)")}</span>
            </CardLabel>
            <Controller
              control={control}
              name="middleName"
              rules={{
                pattern: { value: /^[a-zA-Z\s.'-]*$/, message: t("WS_MUTATION_NAME_INVALID", "Use only letters, spaces, dots, apostrophes and hyphens") },
              }}
              render={({ field: props }) => (
                <TextInput
                  value={props.value || ""}
                  onChange={(e) => {
                    props.onChange(e.target.value);
                    clearErrors("middleName");
                  }}
                  onBlur={() => {
                    props.onBlur();
                    setTouched((p) => ({ ...p, middleName: true }));
                    trigger("middleName");
                  }}
                  placeholder={t("WS_MUTATION_ENTER_MIDDLE_NAME", "Enter middle name")}
                  disabled={isEditFlow}
                  style={getFieldBorderStyle("middleName")}
                />
              )}
            />
            {errors?.middleName && <CardLabelError style={errorStyle}>{errors?.middleName?.message}</CardLabelError>}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold" }}>
              {t("WS_LAST_NAME", "Last Name")} <span style={{ color: "#64748b", fontSize: "12px" }}>{t("WS_MUTATION_OPTIONAL", "(Optional)")}</span>
            </CardLabel>
            <Controller
              control={control}
              name="lastName"
              rules={{
                pattern: { value: /^[a-zA-Z\s.'-]*$/, message: t("WS_MUTATION_NAME_INVALID", "Use only letters, spaces, dots, apostrophes and hyphens") },
              }}
              render={({ field: props }) => (
                <TextInput
                  value={props.value || ""}
                  onChange={(e) => {
                    props.onChange(e.target.value);
                    clearErrors("lastName");
                  }}
                  onBlur={() => {
                    props.onBlur();
                    setTouched((p) => ({ ...p, lastName: true }));
                    trigger("lastName");
                  }}
                  placeholder={t("WS_MUTATION_ENTER_LAST_NAME", "Enter last name")}
                  disabled={isEditFlow}
                  style={getFieldBorderStyle("lastName")}
                />
              )}
            />
            {errors?.lastName && <CardLabelError style={errorStyle}>{errors?.lastName?.message}</CardLabelError>}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold" }}>{t("WS_GENDER", "Gender")} {mandatoryIndicator}</CardLabel>
            <Controller
              control={control}
              name="gender"
              rules={{ required: t("WS_MUTATION_GENDER_REQUIRED", "Please select a gender") }}
              render={({ field: props }) => (
                <Dropdown
                  selected={props.value}
                  option={genderOptions}
                  select={(val) => {
                    props.onChange(val);
                    setTouched((p) => ({ ...p, gender: true }));
                  }}
                  optionKey="i18nKey"
                  t={getOptionText(t)}
                  placeholder={t("WS_MUTATION_SELECT_GENDER", "Select Gender")}
                  disable={isEditFlow}
                  disableSort={true}
                />
              )}
            />
            {errors?.gender && <CardLabelError style={errorStyle}>{errors?.gender?.message}</CardLabelError>}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold" }}>{t("WS_MOBILE_NUMBER_LABEL", "Mobile Number")} {mandatoryIndicator}</CardLabel>
            <Controller
              control={control}
              name="newOwnerMobileNumber"
              rules={{
                required: t("WS_MUTATION_MOBILE_REQUIRED", "Mobile number is required"),
                pattern: { value: /^[6-9]\d{9}$/, message: t("WS_MUTATION_MOBILE_INVALID", "Enter a valid 10-digit mobile number that starts with 6, 7, 8 or 9") },
                validate: {
                  notExistingHolder: (val) => {
                    if (isEditFlow) return true;
                    if (isExistingMobile(val)) {
                      return t("WS_MUTATION_MOBILE_OF_EXISTING", "This mobile number belongs to the existing consumer. Please enter the new consumer's mobile number.");
                    }
                    return true;
                  },
                },
              }}
              render={({ field: props }) => (
                <MobileNumber
                  value={props.value || ""}
                  onChange={(val) => {
                    props.onChange(val);
                    clearErrors("newOwnerMobileNumber");
                  }}
                  onBlur={() => {
                    if (isEditFlow) return;
                    setTouched((p) => ({ ...p, newOwnerMobileNumber: true }));
                    trigger("newOwnerMobileNumber");
                  }}
                  placeholder={t("WS_MUTATION_ENTER_MOBILE", "Enter 10-digit mobile number")}
                  maxLength={10}
                  disable={isEditFlow}
                />
              )}
            />
            {errors?.newOwnerMobileNumber && <CardLabelError style={errorStyle}>{errors?.newOwnerMobileNumber?.message}</CardLabelError>}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold" }}>
              {t("WS_MUTATION_EMAIL_ID", "Email ID")} <span style={{ color: "#64748b", fontSize: "12px" }}>{t("WS_MUTATION_OPTIONAL", "(Optional)")}</span>
            </CardLabel>
            <Controller
              control={control}
              name="newOwnerEmailAddress"
              rules={{
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: t("WS_MUTATION_EMAIL_INVALID", "Please enter a valid email address") },
              }}
              render={({ field: props }) => (
                <TextInput
                  value={props.value || ""}
                  onChange={(e) => {
                    props.onChange(e.target.value);
                    clearErrors("newOwnerEmailAddress");
                  }}
                  onBlur={() => {
                    props.onBlur();
                    setTouched((p) => ({ ...p, newOwnerEmailAddress: true }));
                    trigger("newOwnerEmailAddress");
                  }}
                  placeholder="example@email.com"
                  disabled={isEditFlow}
                  style={{ ...getFieldBorderStyle("newOwnerEmailAddress"), marginBottom: "0px" }}
                />
              )}
            />
            {errors?.newOwnerEmailAddress && <CardLabelError style={errorStyle}>{errors?.newOwnerEmailAddress?.message}</CardLabelError>}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold" }}>{t("WS_MUTATION_REASON", "Reason for Name Change")} {mandatoryIndicator}</CardLabel>
            <Controller
              control={control}
              name="reasonForNameChange"
              rules={{ required: t("WS_MUTATION_REASON_REQUIRED", "Please select a reason for the name change") }}
              render={({ field: props }) => (
                <Dropdown
                  selected={props.value}
                  option={reasonOptions}
                  select={(val) => {
                    const prevCode = selectedReason?.code || selectedReason;
                    const nextCode = val?.code || val;
                    props.onChange(val);
                    setTouched((p) => ({ ...p, reasonForNameChange: true }));
                    const isInheritOrWill =
                      nextCode === "DEVOLUTION_INHERITANCE" ||
                      nextCode === "WILL" ||
                      String(val?.code || "")
                        .toUpperCase()
                        .includes("INHERITANCE") ||
                      String(val?.i18nKey || "")
                        .toUpperCase()
                        .includes("INHERITANCE") ||
                      String(val?.i18nKey || "")
                        .trim()
                        .toUpperCase() === "WILL";
                    if (!isInheritOrWill || prevCode !== nextCode) {
                      setValue("relationshipWithExistingConsumer", null);
                    }
                  }}
                  optionKey="i18nKey"
                  t={reasonDropdownT}
                  placeholder={t("WS_MUTATION_SELECT_REASON", "Select reason")}
                  disable={isEditFlow}
                  disableSort={true}
                />
              )}
            />
            {errors?.reasonForNameChange && <CardLabelError style={errorStyle}>{errors?.reasonForNameChange?.message}</CardLabelError>}
          </div>

          <div>
            <CardLabel style={{ fontWeight: "bold", color: isRelationshipEnabled ? "inherit" : "#64748b" }}>
              {t("WS_MUTATION_RELATION", "Relationship with Existing Consumer")} {isRelationshipEnabled && mandatoryIndicator}
            </CardLabel>
            <Controller
              control={control}
              name="relationshipWithExistingConsumer"
              rules={{
                required: isRelationshipEnabled
                  ? isWill
                    ? t("WS_MUTATION_RELATION_REQUIRED_WILL", "Please select a relationship. It is required for a will.")
                    : t("WS_MUTATION_RELATION_REQUIRED_INHERITANCE", "Please select a relationship. It is required for inheritance.")
                  : false,
              }}
              render={({ field: props }) => (
                <Dropdown
                  selected={props.value}
                  option={relationshipOptions}
                  select={(val) => {
                    props.onChange(val);
                    setTouched((p) => ({ ...p, relationshipWithExistingConsumer: true }));
                  }}
                  optionKey="i18nKey"
                  t={getOptionText(t)}
                  placeholder={t("WS_MUTATION_SELECT_RELATION", "Select relationship")}
                  disable={isEditFlow || !isRelationshipEnabled}
                  disableSort={true}
                />
              )}
            />
            {!isRelationshipEnabled && (
              <span style={{ fontSize: "12px", color: "#64748b", marginTop: "4px", display: "block" }}>
                {t("WS_MUTATION_RELATION_HINT", 'Needed only when the reason is "Inheritance" or "Will"')}
              </span>
            )}
            {errors?.relationshipWithExistingConsumer && (
              <CardLabelError style={errorStyle}>{errors?.relationshipWithExistingConsumer?.message}</CardLabelError>
            )}
          </div>
        </div>

        {/* Navigation Buttons */}
        <div
          style={{
            display: "flex",
            flexDirection: isMobileView ? "column" : "row",
            justifyContent: "space-between",
            alignItems: isMobileView ? "stretch" : "center",
            marginTop: "24px",
            gap: "12px",
          }}
        >
          {!isMobileView && (
            <button
              type="button"
              onClick={onBack}
              className="mutation-button secondary"
            >
              {t("CS_COMMON_BACK", "Back")}
            </button>
          )}

          <div
            style={{ display: "flex", flexDirection: isMobileView ? "column" : "row", alignItems: isMobileView ? "stretch" : "center", gap: "12px" }}
          >
            {!isEditFlow && (
              <span style={{ fontSize: "12px", color: "#64748b", textAlign: isMobileView ? "center" : undefined }}>
                {t("WS_MUTATION_MANDATORY_FIELDS", "Fields marked with * are mandatory")}
              </span>
            )}
            <button
              type="button"
              onClick={isEditFlow ? () => onSubmit(defaultValues || initialValues) : handleSubmit(onSubmit, onError)}
              className="mutation-button"
            >
              {isEditFlow ? t("WS_MUTATION_PROCEED_DOCUMENTS", "Proceed to Documents") : t("WS_MUTATION_SAVE_PROCEED_DOCUMENTS", "Save & Proceed to Documents")}
            </button>
          </div>

          {isMobileView && (
            <button
              type="button"
              onClick={onBack}
              className="mutation-button secondary"
            >
              {t("CS_COMMON_BACK", "Back")}
            </button>
          )}
        </div>
      </form>

      {showToast && (
        <Toast
          error={showToast.key === "error"}
          warning={showToast.key === "warning"}
          label={t(showToast.message)}
          onClose={() => setShowToast(null)}
          isDleteBtn={true}
        />
      )}
    </Card>
  );
};

export default Step2_NewConsumerDetails;
