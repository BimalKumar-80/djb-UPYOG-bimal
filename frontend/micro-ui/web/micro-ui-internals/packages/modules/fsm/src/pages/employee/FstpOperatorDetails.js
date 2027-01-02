import React, { Fragment, useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import TimePicker from "react-time-picker";
import { Dropdown, Header, MultiUploadWrapper, RadioButtons, TextArea } from "@djb25/digit-ui-react-components";
import {
  Card,
  CardLabel,
  CardLabelError,
  DetailsCard,
  TextInput,
  ActionBar,
  SubmitBar,
  Loader,
  Toast,
  StatusTable,
  Row,
  LabelFieldPair,
  Menu,
  CollapsibleCardPage,
  VerticalTimeline,
} from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import CustomTimePicker from "../../components/CustomTimePicker";
import ActionModal from "./ApplicationDetails/Modal/index";

const config = {
  select: (data) => {
    return data.vehicleTrip[0];
  },
};

const totalconfig = {
  select: (data) => {
    return data.vehicleTrip;
  },
};

const FstpOperatorDetails = () => {
  const stateId = Digit.ULBService.getStateId();
  let isMobile = window.Digit.Utils.browser.isMobile();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const allCities = Digit.Hooks.fsm.useTenants();
  const state = Digit.ULBService.getStateId();
  let { id: applicationNos } = useParams();
  const isNew = history.location.pathname.includes("new") ? true : false;
  const { data: urcConfig } = Digit.Hooks.fsm.useMDMS(tenantId, "FSM", "UrcConfig");
  const isUrcEnable = urcConfig && urcConfig.length > 0 && urcConfig[0].URCEnable;
  const [selectedCity, setSelectedCity] = useState(() => allCities.filter((city) => city?.code === tenantId)[0] || null);
  let inputs = [
    {
      active: true,
      code: "WITHIN_ULB_LIMITS",
      i18nKey: "WITHIN_ULB_LIMITS",
      name: "Witnin ULB Limits",
    },
    {
      active: true,
      code: "FROM_GRAM_PANCHAYAT",
      i18nKey: "FROM_GRAM_PANCHAYAT",
      name: "From Gram Panchayat",
    },
    {
      active: true,
      code: "FROM_OTHER_ULB",
      i18nKey: "FROM_OTHER_ULB",
      name: "From Other/Outside ULBs",
    },
  ];
  const { data: fetchedLocalities } = Digit.Hooks.useBoundaryLocalities(
    selectedCity?.code,
    "revenue",
    {
      enabled: !!selectedCity,
    },
    t,
  );
  var { data: fetchedGramPanchayats } = Digit.Hooks.useBoundaryLocalities(
    selectedCity?.code,
    "gramPanchayats",
    {
      enabled: !!selectedCity,
    },
    t,
  );
  const [filters, setFilters] = useState(applicationNos != undefined ? { applicationNos } : { applicationNos: "null" });
  const [isVehicleSearchCompleted, setIsVehicleSearchCompleted] = useState(false);
  const [searchParams, setSearchParams] = useState({});
  const [showToast, setShowToast] = useState(null);
  const [vehicleCapacity, setVehicleCapacity] = useState(null);
  const [wasteCollected, setWasteCollected] = useState(null);
  const [errors, setErrors] = useState({});
  const [tripStartTime, setTripStartTime] = useState(null);
  const [tripTime, setTripTime] = useState(() => {
    const today = new Date();
    const hour = (today.getHours() < 10 ? "0" : "") + today.getHours();
    const minutes = (today.getMinutes() < 10 ? "0" : "") + today.getMinutes();
    return `${hour}:${minutes}`;
  });
  const [displayMenu, setDisplayMenu] = useState(false);
  const [selectedAction, setSelectedAction] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [tripNo, setTripNo] = useState();
  const [appId, setAppId] = useState();
  const [filterVehicle, setFilterVehicle] = useState();
  const [currentTrip, setCurrentTrip] = useState();
  const wasteRecievedRef = useRef();
  const tripStartTimeRef = useRef();
  const tripTimeRef = useRef();
  const [fileStoreId, setFileStoreId] = useState();
  const [file, setFile] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(Array);
  const [error, setError] = useState(null);
  const [newVehicleNumber, setNewVehicleNumber] = useState(applicationNos);
  const [newLocality, setNewLocality] = useState(null);
  const [newDsoName, setNewDsoName] = useState(null);
  const [comments, setComments] = useState();
  const location = useLocation();
  const [selectLocation, setSelectLocation] = useState(isNew ? inputs[0] : null);
  const [gramPanchayats, setGramPanchayats] = useState();
  const [selectedGp, setSelectedGp] = useState();
  const [villages, setVillages] = useState([]);
  const [selectedVillage, setSelectedVillage] = useState();
  const [newGramPanchayat, setNewGramPanchayat] = useState(null);
  const [newVillage, setNewVillage] = useState();
  const [selectedLocality, setSelectedLocality] = useState();
  const [localities, setLocalities] = useState();

  const onChangeVehicleNumber = (value) => {
    setNewVehicleNumber(value);
  };
  const onChangeVehicleCapacity = (value) => {
    setVehicleCapacity(value);
  };

  const onChangeDsoName = (value) => {
    setNewDsoName(value);
  };

  const onChangeLocality = (value) => {
    setNewLocality(value);
  };

  const { isLoading: totalload, isSuccess: totalsuccess, data: totalvehicle } = Digit.Hooks.fsm.useVehicleSearch({ tenantId, totalconfig });
  const { isLoading, isSuccess, data: vehicle } = Digit.Hooks.fsm.useVehicleSearch({ tenantId, filters, config });
  const {
    isLoading: isSearchLoading,
    isIdle,
    data: { data: { table: tripDetails } = {} } = {},
  } = Digit.Hooks.fsm.useSearchAll(tenantId, searchParams, null, {
    enabled: !!isVehicleSearchCompleted,
  });
  useEffect(() => {
    if (fetchedLocalities && fetchedLocalities.length > 0) {
      setLocalities(fetchedLocalities);
    }
  }, [fetchedLocalities]);
  useEffect(() => {
    if (fetchedGramPanchayats && fetchedGramPanchayats.length > 0) {
      setGramPanchayats(fetchedGramPanchayats);
    }
  }, [fetchedGramPanchayats]);
  useEffect(() => {
    filterVehicle?.length == 0 ? setCurrentTrip(1) : setCurrentTrip(tripNo - filterVehicle?.length + 1);
  }, [tripNo, filterVehicle, totalvehicle, totalsuccess, isSuccess]);

  const workflowDetails = Digit.Hooks.useWorkflowDetails({
    tenantId: tenantId,
    id: location.pathname.includes("fstp-operator-details") ? applicationNos : null,
    moduleCode: "FSM_VEHICLE_TRIP",
    role: "FSM_EMP_FSTPO",
  });

  const mutation = Digit.Hooks.fsm.useVehicleUpdate(tenantId);
  const create_mutation = Digit.Hooks.fsm.useVehicleTripCreate(tenantId);

  useEffect(() => {
    if (isSuccess) {
      setWasteCollected();
      const applicationNos = vehicle?.tripDetails?.map((tripData) => tripData.referenceNo).join(",");
      setSearchParams(applicationNos ? { applicationNos } : { applicationNos: "null" });
      setIsVehicleSearchCompleted(true);
    }
  }, [isSuccess]);
  useEffect(() => {
    if (isSuccess) {
      setVehicleCapacity(vehicle?.vehicle?.tankCapacity);
      const applicationNos = vehicle?.tripDetails?.map((tripData) => tripData.referenceNo).join(",");
      setSearchParams(applicationNos ? { applicationNos } : { applicationNos: "null" });
      setIsVehicleSearchCompleted(true);
    }
  }, [isSuccess]);

  useEffect(() => {
    if (!isIdle && !isSearchLoading && tripDetails) {
      setTripNo(tripDetails[0]?.noOfTrips);
      setAppId(tripDetails[0]?.applicationNo);
    }
  }, [isSearchLoading, isIdle, tripDetails]);

  useEffect(() => {
    switch (selectedAction) {
      case "DECLINEVEHICLE":
        return setShowModal(true);
      case "DISPOSE":
      case "READY_FOR_DISPOSAL":
        setSelectedAction(null);
        history.location.pathname.includes("new") ? handleCreate() : handleSubmit();
      default:
        setSelectedAction();
        break;
    }
  }, [selectedAction]);

  useEffect(() => {
    if (totalsuccess) {
      const temp = totalvehicle?.vehicleTrip?.filter(
        (c, i, r) => c?.tripDetails[0]?.referenceNo === appId && c?.applicationStatus === "WAITING_FOR_DISPOSAL",
      );
      setFilterVehicle(temp);
    }
  }, [totalsuccess, totalvehicle, isSuccess, isIdle, appId]);

  const handleSubmit = () => {
    const wasteCombined = tripDetails.reduce((acc, trip) => acc + trip.volume, 0);
    if (applicationNos && (!wasteCollected || wasteCollected > wasteCombined || wasteCollected > vehicle.vehicle.tankCapacity)) {
      setErrors({ wasteRecieved: "ES_FSTP_INVALID_WASTE_AMOUNT" });
      wasteRecievedRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (tripStartTime === null) {
      setErrors({ tripStartTime: "ES_FSTP_INVALID_START_TIME" });
      tripStartTimeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (tripTime === null) {
      setErrors({ tripTime: "ES_FSTP_INVALID_TRIP_TIME" });
      tripTimeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (tripStartTime === tripTime || tripStartTime > tripTime) {
      setErrors({ tripTime: "ES_FSTP_INVALID_TRIP_TIME" });
      tripTimeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setErrors({});

    const d = new Date();
    const timeStamp = Date.parse(new Date(d.toString().split(":")[0].slice(0, -2) + tripTime)) / 1000;
    const tripStartTimestamp = Date.parse(new Date(d.toString().split(":")[0].slice(0, -2) + tripStartTime)) / 1000;
    const tripDetail = { tripNo: currentTrip };
    vehicle.tripStartTime = tripStartTimestamp;
    vehicle.fstpEntryTime = tripStartTimestamp;
    vehicle.tripEndTime = timeStamp;
    vehicle.fstpExitTime = timeStamp;
    vehicle.volumeCarried = wasteCollected;
    vehicle.tripDetails[0].additionalDetails = tripDetail;
    vehicle.additionalDetails = { fileStoreId: uploadedFile, comments: comments, vehicleCapacity: vehicleCapacity };

    const details = {
      vehicleTrip: [vehicle],
      workflow: {
        action: "DISPOSE",
      },
    };

    mutation.mutate(details, {
      onSuccess: handleSuccess,
      onError: handleError,
    });
  };

  const handleCreate = () => {
    const re = new RegExp("[A-Z]{2}\\s{0,1}[0-9]{2}\\s{0,1}[A-Z]{0,2}\\s{0,1}[0-9]{4}");
    const dsoName = new RegExp(/^[A-Za-z0-9 ]*$/);
    const locality = new RegExp(/^[A-Za-z0-9 ]*$/);
    if (!re.test(newVehicleNumber)) {
      setShowToast({ key: "error", action: `ES_FSM_VEHICLE_FORMAT_TIP` });
      setTimeout(() => {
        closeToast();
      }, 5000);
      return;
    }
    if (newDsoName === null || newDsoName?.trim()?.length === 0 || !dsoName.test(newDsoName)) {
      setShowToast({ key: "error", action: `ES_FSTP_INVALID_DSO_NAME` });
      setTimeout(() => {
        closeToast();
      }, 2000);
      return;
    }
    if (
      selectLocation?.code !== "FROM_GRAM_PANCHAYAT" &&
      (selectedLocality === undefined || selectedLocality?.name === "Other") &&
      (newLocality === null || newLocality?.trim()?.length === 0 || !locality.test(newLocality))
    ) {
      setShowToast({ key: "error", action: `ES_FSTP_INVALID_LOCALITY` });
      setTimeout(() => {
        closeToast();
      }, 2000);
      return;
    }
    if (
      selectLocation?.code === "FROM_GRAM_PANCHAYAT" &&
      (selectedGp === undefined || selectedGp?.name === "Other") &&
      (newGramPanchayat === null || newGramPanchayat?.trim()?.length === 0)
    ) {
      setShowToast({ key: "error", action: `ES_FSTP_SELECT_GRAMPANCHAYAT` });
      setTimeout(() => {
        closeToast();
      }, 2000);
      return;
    }
    if (tripStartTime === null) {
      setErrors({ tripStartTime: "ES_FSTP_INVALID_START_TIME" });
      tripStartTimeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (!wasteCollected || wasteCollected?.trim()?.length === 0) {
      setShowToast({ key: "error", action: `ES_FSTP_INVALID_WASTE_AMOUNT` });
      setTimeout(() => {
        closeToast();
      }, 2000);
      return;
    }

    if (tripTime === null) {
      setErrors({ tripTime: "ES_FSTP_INVALID_TRIP_TIME" });
      tripTimeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (tripStartTime === tripTime || tripStartTime > tripTime) {
      setErrors({ tripTime: "ES_FSTP_INVALID_TRIP_TIME" });
      tripTimeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setErrors({});

    let temp = {};
    const d = new Date();
    const timeStamp = Date.parse(new Date(d.toString().split(":")[0].slice(0, -2) + tripTime)) / 1000;
    const tripStartTimestamp = Date.parse(new Date(d.toString().split(":")[0].slice(0, -2) + tripStartTime)) / 1000;
    const tripDetail = { tripNo: 1 };
    temp.tenantId = tenantId;
    temp.status = "ACTIVE";
    temp.tripStartTime = tripStartTimestamp;
    temp.tripEndTime = timeStamp;
    temp.volumeCarried = wasteCollected;
    temp.additionalDetails = {
      vehicleNumber: newVehicleNumber || applicationNos,
      dsoName: newDsoName,
      locality: newLocality,
      vehiclecapacity: vehicleCapacity,
      fileStoreId: uploadedFile,
      comments: comments,
      gramPanchayat: selectedGp,
      village: selectedVillage,
      newGramPanchayat: newGramPanchayat,
      newVillage: newVillage,
      boundaryType: selectLocation?.code === "FROM_GRAM_PANCHAYAT" ? "GP" : "Locality",
      propertyLocation: selectLocation?.code,
      newLocality: newLocality,
    };
    temp.businessService = "FSM_VEHICLE_TRIP";
    temp.tripDetails = [
      {
        tenantId: tenantId,
        status: "ACTIVE",
      },
    ];

    const details = {
      vehicleTrip: [temp],
    };

    create_mutation.mutate(details, {
      onSuccess: handleSuccess,
      onError: handleError,
    });
  };

  const handleDecline = (data) => {
    vehicle.additionalDetails = {
      comments: data?.workflow?.comments,
      vehicleDeclineReason: data?.workflow?.fstpoRejectionReason,
    };
    const details = {
      vehicleTrip: [vehicle],
      workflow: {
        action: "DECLINEVEHICLE",
      },
    };

    mutation.mutate(details, {
      onSuccess: handleSuccess,
      onError: handleError,
    });
  };

  const closeToast = () => {
    setShowToast(null);
  };

  const handleSuccess = () => {
    if (selectedAction === "DECLINEVEHICLE") {
      setShowModal(false);
    }
    /* Show Toast on success */
    queryClient.invalidateQueries({ queryKey: ["FSM_VEHICLE_DATA"] });
    setShowToast({ key: "success", action: `ES_FSM_DISPOSE_UPDATE_SUCCESS` });
    setTimeout(() => {
      closeToast();
      navigate(`/digit-ui/employee`);
    }, 5000);
  };

  const handleError = () => {
    if (selectedAction === "DECLINEVEHICLE") {
      setShowModal(false);
      setSelectedAction(null);
    }
    /* Show Toast on error */
    queryClient.invalidateQueries({ queryKey: ["FSM_VEHICLE_DATA"] });
    setShowToast({ key: "error", action: `ES_FSM_DISPOSE_UPDATE_FAILURE` });
    setTimeout(() => {
      closeToast();
    }, 5000);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    if (name === "tripTime") {
      setTripTime(value);
    } else if (name === "wasteRecieved") {
      setWasteCollected(value);
    }
  };

  if (isLoading) {
    return <Loader type="details" />;
  }

  const vehicleData = [
    {
      title: `${t("ES_INBOX_VEHICLE_NO")} *`,
      value: vehicle?.vehicle?.registrationNumber || applicationNos || (
        <TextInput onChange={(e) => onChangeVehicleNumber(e.target.value)} value={newVehicleNumber} />
      ),
    },
    {
      title: `${t("ES_INBOX_DSO_NAME")} *`,
      value: vehicle?.tripOwner?.name || (
        <TextInput
          //style={{ width: "40%" }}
          onChange={(e) => onChangeDsoName(e.target.value)}
          value={newDsoName}
        />
      ),
    },
  ];

  const handleTimeChange = (value, cb) => {
    if (typeof value === "string") {
      cb(value);
    }
  };

  function onActionSelect(action) {
    setSelectedAction(action);
    setDisplayMenu(false);
  }

  const closeModal = () => {
    setSelectedAction(null);
    setShowModal(false);
  };

  function selectfile(e) {
    if (e) {
      let temp = [...uploadedFile, e?.fileStoreId?.fileStoreId];
      setUploadedFile(temp);
      e && setFile(e.file);
    }
  }

  const getData = (state) => {
    let data = Object.fromEntries(state);
    let newArr = Object.values(data);
    selectfile(newArr[newArr.length - 1]);
  };

  function selectedValue(value) {
    setSelectLocation(value);
  }

  function selectGramPanchayat(value) {
    setSelectedGp(value);
    if (value.name !== "Other") {
      const filteredVillages = gramPanchayats.filter((items) => items.code === value.code)[0]?.children;
      var localitiesWithLocalizationKeys = filteredVillages.map((obj) => ({
        ...obj,
        i18nkey: tenantId.replace(".", "_").toUpperCase() + "_" + obj.code,
      }));
      if (localitiesWithLocalizationKeys.length > 0) {
        localitiesWithLocalizationKeys.push({
          code: "OTHER",
          name: "Other",
          i18nkey: tenantId.replace(".", "_").toUpperCase() + "_OTHER",
        });
        setVillages(localitiesWithLocalizationKeys);
      }
    }
  }

  function selectVillage(value) {
    setSelectedVillage(value);
  }

  const onChangeGramPanchayat = (value) => {
    setNewGramPanchayat(value);
  };

  const onChangeVillage = (value) => {
    setNewVillage(value);
  };
  function selectLocality(locality) {
    setSelectedLocality(locality);
  }

  const renderFormField = (label, content, { isMandatory = false, error = null, fullWidth = false, fieldRef = null } = {}) => (
    <div ref={fieldRef} style={{ gridColumn: fullWidth && !isMobile ? "span 2" : "span 1" }}>
      <LabelFieldPair>
        <CardLabel>
          {label}
          {isMandatory ? <span className="check-page-link-button"> * </span> : null}
        </CardLabel>
        <div className="field">{content}</div>
      </LabelFieldPair>
      {error ? <CardLabelError>{t(error)}</CardLabelError> : null}
    </div>
  );

  return (
    <React.Fragment>
      <VerticalTimeline
        config={[
          {
            route: "fstp-details",
            timeLine: [{ actions: t("ES_INBOX_VEHICLE_LOG"), currentStep: 1 }],
          },
        ]}
        currentActiveIndex={0}
        showFinalStep={false}
      />
      <div style={{ flex: "1", overflowY: "auto" }}>
        <CollapsibleCardPage title={t("ES_INBOX_VEHICLE_LOG")} defaultOpen={true}>
          <div className="formcomposer-section-grid">
            {vehicleData?.map((row) => {
              const isStringVal = typeof row.value === "string" || !row.value;
              return (
                <div key={row.title}>
                  {renderFormField(
                    row.title.replace(/\s*\*\s*$/, ""),
                    isStringVal ? <TextInput value={row.value || "N/A"} disable={true} /> : row.value,
                    { isMandatory: row.title.includes("*") },
                  )}
                </div>
              );
            })}

            {isNew &&
              isUrcEnable &&
              renderFormField(
                t("CS_PROPERTY_LOCATION"),
                <RadioButtons
                  selectedOption={selectLocation}
                  onSelect={selectedValue}
                  style={{ marginBottom: 0 }}
                  innerStyles={{ marginLeft: "10px" }}
                  options={inputs}
                  optionsKey="i18nKey"
                />,
                { isMandatory: true },
              )}

            {(selectLocation?.code === "FROM_GRAM_PANCHAYAT" ||
              (tripDetails && tripDetails.length > 0 && tripDetails[0]?.address?.additionalDetails?.boundaryType === "Village") ||
              (tripDetails && tripDetails.length > 0 && tripDetails[0]?.address?.additionalDetails?.boundaryType === "GP")) && (
              <Fragment>
                {renderFormField(
                  t("CS_GRAM_PANCHAYAT"),
                  tripDetails && tripDetails.length > 0 ? (
                    <TextInput value={tripDetails[0]?.address?.additionalDetails?.gramPanchayat?.name || "N/A"} disable={true} />
                  ) : (
                    <Dropdown
                      className="form-field"
                      isMandatory
                      selected={selectedGp}
                      option={gramPanchayats}
                      select={selectGramPanchayat}
                      optionKey="i18nkey"
                      style={{ width: "100%" }}
                      t={t}
                    />
                  ),
                  { isMandatory: true },
                )}

                {selectedGp?.name === "Other" && (
                  <Fragment>
                    {renderFormField(
                      t("ES_INBOX_PLEASE_SPECIFY_GRAM_PANCHAYAT"),
                      tripDetails && tripDetails.length > 0 ? (
                        <TextInput value={tripDetails[0]?.address?.locality?.name || "N/A"} disable={true} />
                      ) : (
                        <TextInput onChange={(e) => onChangeGramPanchayat(e.target.value)} value={newGramPanchayat} />
                      ),
                      { isMandatory: true },
                    )}
                    {renderFormField(
                      t("ES_INBOX_PLEASE_SPECIFY_VILLAGE"),
                      tripDetails && tripDetails.length > 0 ? (
                        <TextInput value={tripDetails[0]?.address?.locality?.name || "N/A"} disable={true} />
                      ) : (
                        <TextInput onChange={(e) => onChangeVillage(e.target.value)} value={newVillage} />
                      ),
                    )}
                  </Fragment>
                )}

                {selectedGp?.name !== "Other" &&
                  renderFormField(
                    t("CS_VILLAGE_NAME"),
                    tripDetails && tripDetails.length > 0 ? (
                      <TextInput value={tripDetails[0]?.address?.additionalDetails?.village?.name || "N/A"} disable={true} />
                    ) : villages.length > 0 ? (
                      <Dropdown
                        className="form-field"
                        isMandatory
                        selected={selectedVillage}
                        option={villages}
                        select={selectVillage}
                        optionKey="i18nkey"
                        style={{ width: "100%" }}
                        t={t}
                      />
                    ) : (
                      <TextInput onChange={(e) => onChangeVillage(e.target.value)} value={newVillage} />
                    ),
                  )}

                {selectedVillage?.code === "OTHER" &&
                  renderFormField(
                    t("ES_INBOX_PLEASE_SPECIFY_VILLAGE"),
                    tripDetails && tripDetails.length > 0 ? (
                      <TextInput value={tripDetails[0]?.address?.locality?.name || "N/A"} disable={true} />
                    ) : (
                      <TextInput onChange={(e) => onChangeVillage(e.target.value)} value={newVillage} />
                    ),
                    { isMandatory: true },
                  )}
              </Fragment>
            )}

            {(selectLocation?.code === "WITHIN_ULB_LIMITS" ||
              (tripDetails && tripDetails.length > 0 && tripDetails[0]?.address?.additionalDetails?.boundaryType === "Locality")) && (
              <Fragment>
                {renderFormField(
                  t("ES_INBOX_LOCALITY"),
                  tripDetails && tripDetails.length > 0 ? (
                    <TextInput value={tripDetails[0]?.address?.locality?.name || "N/A"} disable={true} />
                  ) : (
                    <Dropdown
                      className="form-field"
                      isMandatory
                      selected={selectedLocality}
                      option={localities?.sort((a, b) => a.name.localeCompare(b.name))}
                      select={selectLocality}
                      optionKey="i18nkey"
                      style={{ width: "100%" }}
                      t={t}
                    />
                  ),
                  { isMandatory: true },
                )}
                {selectedLocality?.name === "Other" &&
                  renderFormField(
                    t("ES_INBOX_PLEASE_SPECIFY_LOCALITY"),
                    tripDetails && tripDetails.length > 0 ? (
                      <TextInput value={tripDetails[0]?.address?.locality?.name || "N/A"} disable={true} />
                    ) : (
                      <TextInput onChange={(e) => onChangeLocality(e.target.value)} value={newLocality} />
                    ),
                    { isMandatory: true },
                  )}
              </Fragment>
            )}

            {selectLocation?.code === "FROM_OTHER_ULB" &&
              renderFormField(
                t("ES_INBOX_LOCALITY"),
                tripDetails && tripDetails.length > 0 ? (
                  <TextInput value={tripDetails[0]?.address?.locality?.name || "N/A"} disable={true} />
                ) : (
                  <TextInput onChange={(e) => onChangeLocality(e.target.value)} value={newLocality} />
                ),
                { isMandatory: true },
              )}

            {renderFormField(
              t("ES_VEHICLE_IN_TIME"),
              <CustomTimePicker name="tripStartTime" onChange={(val) => handleTimeChange(val, setTripStartTime)} value={tripStartTime} />,
              { isMandatory: true, error: errors.tripStartTime, fieldRef: tripStartTimeRef },
            )}

            {renderFormField(
              t("ES_VEHICLE_CAPACITY"),
              <TextInput
                type="number"
                name="vehicleCapacity"
                value={vehicleCapacity}
                onChange={(e) => onChangeVehicleCapacity(e.target.value)}
                disable={true}
              />,
              { isMandatory: true },
            )}

            {renderFormField(
              t("ES_VEHICLE_SEPTAGE_DUMPED"),
              <TextInput type="number" name="wasteRecieved" value={wasteCollected} onChange={handleChange} />,
              { isMandatory: true, error: errors.wasteRecieved, fieldRef: wasteRecievedRef },
            )}

            {renderFormField(
              t("ES_VEHICLE_OUT_TIME"),
              <CustomTimePicker name="tripTime" onChange={(val) => handleTimeChange(val, setTripTime)} value={tripTime} />,
              { isMandatory: true, error: errors.tripTime, fieldRef: tripTimeRef },
            )}

            {renderFormField(
              t("ES_FSM_ADDITIONAL_DETAILS"),
              <TextArea
                className="form-field"
                onChange={(e) => {
                  if (e.target.value.length > 1024) {
                    return null;
                  } else {
                    setComments(e.target.value);
                  }
                }}
              />,
            )}

            {renderFormField(t("ES_FSM_ATTACHMENT"), <MultiUploadWrapper t={t} module="fsm" tenantId={stateId} getFormState={(e) => getData(e)} />, {
              fullWidth: true,
            })}
          </div>
        </CollapsibleCardPage>
        {showModal ? (
          <ActionModal
            t={t}
            action={selectedAction}
            tenantId={tenantId}
            state={state}
            id={applicationNos}
            closeModal={closeModal}
            submitAction={handleDecline}
            actionData={workflowDetails?.data?.timeline}
          />
        ) : null}
        {!workflowDetails?.isLoading &&
          workflowDetails?.data?.nextActions?.length > 0 &&
          (workflowDetails?.data?.nextActions?.length === 1 ? (
            <ActionBar>
              <SubmitBar
                label={t(`CS_ACTION_${workflowDetails?.data?.nextActions?.[0]?.action}`)}
                onSubmit={() => onActionSelect(workflowDetails?.data?.nextActions?.[0]?.action)}
              />
            </ActionBar>
          ) : (
            <ActionBar>
              {displayMenu && workflowDetails?.data?.nextActions ? (
                <Menu
                  localeKeyPrefix={""}
                  options={workflowDetails?.data?.nextActions.map((action) => action.action)}
                  t={t}
                  onSelect={onActionSelect}
                />
              ) : null}
              <SubmitBar label={t("ES_COMMON_TAKE_ACTION")} onSubmit={() => setDisplayMenu(!displayMenu)} />
            </ActionBar>
          ))}
        {showToast && (
          <Toast
            error={showToast.key === "error" ? true : false}
            label={t(showToast.key === "success" ? showToast.action : showToast.action, { nsSeparator: false })}
            onClose={closeToast}
          />
        )}
      </div>
    </React.Fragment>
  );
};

export default FstpOperatorDetails;
