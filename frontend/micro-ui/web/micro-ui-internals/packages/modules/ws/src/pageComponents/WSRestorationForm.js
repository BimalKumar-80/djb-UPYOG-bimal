import {
  ButtonSelector,
  Card,
  CardLabel,
  CardText,
  FormStep,
  Loader,
  RadioButtons,
  TextInput,
  UploadFile,
  LabelFieldPair,
  TextArea,
  SubmitBar,
  CitizenInfoLabel,
  CardHeader,
  Toast,
  DatePicker,
  Header,
  CardSectionHeader,
  StatusTable,
  Row,
  InfoBannerIcon,
  ActionBar,
  Dropdown,
  InfoIcon,
} from "@djb25/digit-ui-react-components";
import React, { useEffect, useState, Fragment } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import DisconnectTimeline from "../components/DisconnectTimeline";
import {
  stringReplaceAll,
  createPayloadOfWSDisconnection,
  updatePayloadOfWSDisconnection,
  convertDateToEpoch,
  updatePayloadOfWSRestoration,
  createPayloadOfWSReconnection,
} from "../utils";
import { addDays, format } from "date-fns";

const WSRestorationForm = ({ t, config, onSelect, userType, flow }) => {
  let validation = {};
  const stateCode = Digit.ULBService.getStateId();
  const tenantId = Digit.ULBService.getCurrentTenantId();

  const isMobile = window.Digit.Utils.browser.isMobile();
  const sessionData = Digit.SessionStorage.get("WS_DISCONNECTION") || {};
  const [applicationData, setApplicationData] = useState(sessionData);
  const navigate = useNavigate();
  const location = useLocation();
  const routeConnection = location.state?.connection || {};
  const queryParams = new URLSearchParams(location.search);
  const connectionNumberFromQuery = queryParams.get("connectionNumber") || queryParams.get("applicationNumber") || "";
  const [searchConnNo, setSearchConnNo] = useState(
    connectionNumberFromQuery ||
      applicationData?.applicationData?.connectionNo ||
      applicationData?.connectionNo ||
      routeConnection?.connectionNo ||
      "",
  );
  const [isSearching, setIsSearching] = useState(false);

  const [disconnectionData, setDisconnectionData] = useState({
    type: applicationData?.WSDisconnectionForm ? applicationData?.WSDisconnectionForm.type : "",
    date: applicationData?.WSDisconnectionForm ? applicationData?.WSDisconnectionForm.date : "",
    reason: applicationData?.WSDisconnectionForm ? applicationData?.WSDisconnectionForm.reason : "",
    documents: applicationData?.WSDisconnectionForm ? applicationData?.WSDisconnectionForm.documents : [],
  });
  const [documents, setDocuments] = useState(applicationData?.WSDisconnectionForm ? applicationData?.WSDisconnectionForm.documents : []);
  const [error, setError] = useState(null);
  const [disconnectionTypeList, setDisconnectionTypeList] = useState([]);
  const [checkRequiredFields, setCheckRequiredFields] = useState(false);
  const [isEnableLoader, setIsEnableLoader] = useState(false);
  const [ownershipDocument, setOwnershipDocument] = useState(null);
  const [isAltered, setIsAltered] = useState(applicationData?.reconnectionValidation?.isAltered ?? false);
  const [isModified, setIsModified] = useState(false);
  const [dwellingUnits, setDwellingUnits] = useState(applicationData?.reconnectionValidation?.dwellingUnits ?? "");
  const [extendedArea, setExtendedArea] = useState(applicationData?.reconnectionValidation?.extendedArea ?? "");
  const [additionalArea, setAdditionalArea] = useState(applicationData?.reconnectionValidation?.additionalArea ?? "");
  const [additionalPlotArea, setAdditionalPlotArea] = useState(applicationData?.reconnectionValidation?.additionalPlotArea ?? "");
  const [buildingHeight, setBuildingHeight] = useState(applicationData?.reconnectionValidation?.buildingHeight ?? "");
  const [showDemandClearance, setShowDemandClearance] = useState(false);
  const [estimateData, setEstimateData] = useState(null);
  const [estimateLoading, setEstimateLoading] = useState(false);

  const { isMdmsLoading, data: mdmsData } = Digit.Hooks.ws.useMDMS(stateCode, "ws-services-masters", ["disconnectionType"]);
  const { isLoading: wsDocsLoading, data: wsDocs } = Digit.Hooks.ws.WSSearchMdmsTypes.useWSServicesMasters(stateCode, "DisconnectionDocuments");
  const { isLoading: slaLoading, data: slaData } = Digit.Hooks.ws.useDisconnectionWorkflow({ tenantId });
  const isReSubmit = window.location.href.includes("resubmit");
  const {
    isLoading: creatingWaterApplicationLoading,
    isError: createWaterApplicationError,
    data: createWaterResponse,
    error: createWaterError,
    mutate: waterMutation,
  } = Digit.Hooks.ws.useWaterCreateAPI("WATER");

  const {
    isLoading: updatingWaterApplicationLoading,
    isError: updateWaterApplicationError,
    data: updateWaterResponse,
    error: updateWaterError,
    mutate: waterUpdateMutation,
  } = Digit.Hooks.ws.useWSApplicationActions("WATER");

  const {
    isLoading: creatingSewerageApplicationLoading,
    isError: createSewerageApplicationError,
    data: createSewerageResponse,
    error: createSewerageError,
    mutate: sewerageMutation,
  } = Digit.Hooks.ws.useWaterCreateAPI("SEWERAGE");

  const {
    isLoading: updatingSewerageApplicationLoading,
    isError: updateSewerageApplicationError,
    data: updateSewerageResponse,
    error: updateSewerageError,
    mutate: sewerageUpdateMutation,
  } = Digit.Hooks.ws.useWSApplicationActions("SEWERAGE");

  const closeToastOfError = () => {
    setError(null);
  };

  const fetchConnection = async (connNo) => {
    const trimmed = (connNo || "").trim();
    if (!trimmed) {
      setError({ warning: true, message: "PLEASE_ENTER_CONNECTION_NUMBER" });
      setTimeout(() => setError(null), 3000);
      return;
    }
    setIsSearching(true);
    try {
      const searchParams = { connectionNumber: trimmed, searchType: "CONNECTION", isConnectionSearch: true };
      let detectedService = "WATER";
      const getConnections = (response, key) => response?.[key] || response?.data?.[key] || response?.response?.data?.[key] || [];
      let wsRes = await Digit.WSService.search({ tenantId, filters: searchParams, businessService: "WS" }).catch(() => null);
      let conn = getConnections(wsRes, "WaterConnection")[0];
      if (!conn) {
        let swRes = await Digit.WSService.search({ tenantId, filters: searchParams, businessService: "SW" }).catch(() => null);
        conn = getConnections(swRes, "SewerageConnections")[0];
        if (conn) detectedService = "SEWERAGE";
      }
      if (!conn?.connectionNo && !conn?.applicationNo) {
        setIsSearching(false);
        setError({ key: "error", message: "CONNECTION_NOT_FOUND" });
        setTimeout(() => setError(null), 4000);
        return;
      }
      conn.serviceType = detectedService;
      let propertyDetails = null;
      if (conn?.propertyId) {
        const ptRes = await Digit.PTService.search({
          tenantId: conn?.tenantId || tenantId,
          filters: { propertyIds: conn.propertyId },
          auth: true,
        }).catch(() => null);
        propertyDetails = ptRes?.Properties?.[0];
      }
      const fullData = {
        applicationData: conn,
        propertyDetails,
        connectionNo: conn.connectionNo,
        serviceType: detectedService,
      };
      setApplicationData(fullData);
      Digit.SessionStorage.set("WS_DISCONNECTION", fullData);
      setIsSearching(false);
    } catch (e) {
      setIsSearching(false);
      setError({ key: "error", message: e?.message || "Failed to search connection" });
      setTimeout(() => setError(null), 4000);
    }
  };

  useEffect(() => {
    if (!applicationData?.applicationData?.connectionNo && connectionNumberFromQuery) {
      fetchConnection(connectionNumberFromQuery);
    }
  }, [connectionNumberFromQuery]);

  useEffect(() => {
    const oldData = { ...disconnectionData };
    oldData["documents"] = documents;
    setDisconnectionData(oldData);
  }, [documents]);

  useEffect(() => {
    const disconnectionTypes = mdmsData?.["ws-services-masters"]?.disconnectionType || [];
    disconnectionTypes?.forEach((data) => (data.i18nKey = `WS_DISCONNECTIONTYPE_${stringReplaceAll(data?.code?.toUpperCase(), " ", "_")}`));
    setDisconnectionTypeList(disconnectionTypes);
  }, [mdmsData]);

  useEffect(() => {
    Digit.SessionStorage.set("WS_DISCONNECTION", { ...applicationData, WSDisconnectionForm: disconnectionData });
  }, [disconnectionData]);
  const handleSubmit = () => onSelect(config.key, { WSDisConnectionForm: disconnectionData });

  const handleEmployeeSubmit = () => {
    onSelect(config.key, { WSDisConnectionForm: { ...disconnectionData, documents: documents } });
  };

  const onSkip = () => onSelect();

  const filedChange = (val) => {
    const oldData = { ...disconnectionData };
    oldData[val.code] = val;
    setDisconnectionData(oldData);
  };

  const onSubmit = async (data) => {
    const slaDays = slaData?.slaDays && !isNaN(slaData?.slaDays) ? Number(slaData?.slaDays) : 0;
    const appDate = new Date();
    const proposedDate = format(addDays(appDate, slaDays), "yyyy-MM-dd").toString();

    const reasonText = (
      typeof disconnectionData?.reason === "string"
        ? disconnectionData?.reason
        : disconnectionData?.reason?.value || disconnectionData?.reason?.code || ""
    ).trim();

    if (slaDays > 0 && data?.date && convertDateToEpoch(data?.date) < convertDateToEpoch(proposedDate)) {
      setError({ key: "error", message: "PROPOSED_RESTORATION_INVALID_DATE" });
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (!reasonText || !disconnectionData?.date) {
      setError({ warning: true, message: "PLEASE_FILL_MANDATORY_DETAILS" });
      setTimeout(() => setError(null), 3000);
      return;
    }

    const currentAppData = applicationData?.applicationData?.connectionNo ? applicationData : Digit.SessionStorage.get("WS_DISCONNECTION");
    if (!currentAppData?.applicationData?.connectionNo) {
      setError({ key: "error", message: "PLEASE_SEARCH_AND_SELECT_CONNECTION" });
      setTimeout(() => setError(null), 3000);
      return;
    }

    const payload = await createPayloadOfWSReconnection(data, currentAppData, currentAppData?.applicationData?.serviceType);
    if (payload?.WaterConnection?.water) {
      payload.WaterConnection.isdisconnection = false;
      payload.WaterConnection.isDisconnectionTemporary = true;
      payload.WaterConnection["reconnectionReason"] = reasonText;
      payload.WaterConnection.disconnectionReason = "";
      payload["reconnectRequest"] = true;
      payload.disconnectRequest = false;
      if (waterMutation) {
        setIsEnableLoader(true);
        await waterMutation(payload, {
          onError: (error, variables) => {
            setIsEnableLoader(false);
            setError({
              key: "error",
              message: error?.response?.data?.Errors?.[0]?.message
                ? error?.response?.data?.Errors?.[0]?.message
                : error?.message || "Failed to initiate reconnection",
            });
            setTimeout(closeToastOfError, 5000);
          },
          onSuccess: async (createdData, variables) => {
            let response = await updatePayloadOfWSRestoration(createdData?.WaterConnection?.[0], "WATER");
            let waterConnectionUpdate = { WaterConnection: response, disconnectRequest: false, reconnectRequest: true };
            await new Promise((resolve) => setTimeout(resolve, 5000));
            await waterUpdateMutation(waterConnectionUpdate, {
              onError: (error, variables) => {
                setIsEnableLoader(false);
                setError({
                  key: "error",
                  message: error?.response?.data?.Errors?.[0]?.message
                    ? error?.response?.data?.Errors?.[0]?.message
                    : error?.message || "Failed to submit reconnection",
                });
                setTimeout(closeToastOfError, 5000);
              },
              onSuccess: (updatedData, variables) => {
                setIsEnableLoader(false);
                Digit.SessionStorage.set("WS_DISCONNECTION", { ...currentAppData, DisconnectionResponse: updatedData?.WaterConnection?.[0] });
                navigate(`/digit-ui/employee/ws/ws-restoration-response?applicationNumber=${updatedData?.WaterConnection?.[0]?.applicationNo}`);
              },
            });
          },
        });
      }
    } else if (payload?.SewerageConnection?.sewerage) {
      payload.SewerageConnection.isdisconnection = false;
      payload.SewerageConnection.isDisconnectionTemporary = true;
      payload.SewerageConnection["reconnectionReason"] = reasonText;
      payload.SewerageConnection.disconnectionReason = "";
      payload["reconnectRequest"] = true;
      payload.disconnectRequest = false;
      if (sewerageMutation) {
        setIsEnableLoader(true);
        await sewerageMutation(payload, {
          onError: (error, variables) => {
            setIsEnableLoader(false);
            setError({
              key: "error",
              message: error?.response?.data?.Errors?.[0]?.message
                ? error?.response?.data?.Errors?.[0]?.message
                : error?.message || "Failed to initiate reconnection",
            });
            setTimeout(closeToastOfError, 5000);
          },
          onSuccess: async (createdData, variables) => {
            let response = await updatePayloadOfWSRestoration(createdData?.SewerageConnections?.[0], "SEWERAGE");
            let sewerageConnectionUpdate = { SewerageConnection: response, disconnectRequest: false, reconnectRequest: true };
            await new Promise((resolve) => setTimeout(resolve, 5000));
            await sewerageUpdateMutation(sewerageConnectionUpdate, {
              onError: (error, variables) => {
                setIsEnableLoader(false);
                setError({
                  key: "error",
                  message: error?.response?.data?.Errors?.[0]?.message
                    ? error?.response?.data?.Errors?.[0]?.message
                    : error?.message || "Failed to submit reconnection",
                });
                setTimeout(closeToastOfError, 5000);
              },
              onSuccess: (updatedData, variables) => {
                setIsEnableLoader(false);
                Digit.SessionStorage.set("WS_DISCONNECTION", { ...currentAppData, DisconnectionResponse: updatedData?.SewerageConnections?.[0] });
                navigate(`/digit-ui/employee/ws/ws-restoration-response?applicationNumber=${updatedData?.SewerageConnections?.[0]?.applicationNo}`);
              },
            });
          },
        });
      }
    }
  };

  if (isMdmsLoading || wsDocsLoading || isEnableLoader || slaLoading) return <Loader />;

  if (userType === "citizen" && flow !== "reconnection") {
    return (
      <React.Fragment>
        <CitizenInfoLabel
          style={{ margin: "0px", marginBottom: "1.5rem" }}
          textStyle={{ color: "#0B0C0C" }}
          text={t(`WS_DISONNECT_APPL_INFO`)}
          info={t("CS_COMMON_INFO")}
        />
        <div className="employee-form-section-wrapper">
          {userType === "citizen" && <DisconnectTimeline currentStep={1} flow="RESTORATION" />}
          <FormStep config={config} onSelect={handleSubmit} onSkip={onSkip} t={t}>
            <div style={{ padding: "0px 10px 10px 10px" }}>
              <CardHeader>{isReSubmit ? t("RESUBMIT_RESTORATION_FORM") : t("WS_APPLICATION_FORM")}</CardHeader>
              <StatusTable>
                <Row
                  key={t("PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL")}
                  label={`${t("PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL")}`}
                  text={applicationData?.connectionNo}
                  className="border-none"
                />
              </StatusTable>

              <CardLabel className="card-label-smaller" style={{ display: "inline" }}>
                {t("WS_RESTORATION_PROPOSED_DATE") + "*"}
              </CardLabel>
              <div className="field">
                <DatePicker
                  date={disconnectionData?.date}
                  onChange={(date) => {
                    setDisconnectionData({ ...disconnectionData, date: date });
                  }}
                ></DatePicker>
              </div>

              <LabelFieldPair>
                <CardLabel className="card-label-smaller" style={{ display: "inline" }}>
                  {t("WS_DISCONNECTION_REASON") + "*"}
                </CardLabel>
                <TextArea
                  isMandatory={false}
                  optionKey="i18nKey"
                  t={t}
                  name={"reason"}
                  value={disconnectionData.reason?.value || (typeof disconnectionData.reason === "string" ? disconnectionData.reason : "")}
                  onChange={(e) => filedChange({ code: "reason", value: e.target.value })}
                />
              </LabelFieldPair>
              <SubmitBar
                label={t("CS_COMMON_NEXT")}
                onSubmit={() => {
                  const appDate = new Date();
                  const proposedDate = format(addDays(appDate, slaData?.slaDays), "yyyy-MM-dd").toString();
                  navigate(location.pathname.replace("restoration-application", "check"));
                }}
                disabled={
                  disconnectionData?.reason?.value === "" || disconnectionData?.reason === "" || disconnectionData?.date === "" ? true : false
                }
              />
              {error && <Toast error={error?.key === "error" ? true : false} label={t(error?.message)} onClose={() => setError(null)} />}
            </div>
          </FormStep>
        </div>
      </React.Fragment>
    );
  }
  if (flow === "reconnection") {
    const connection =
      applicationData?.applicationData?.connectionNo || applicationData?.applicationData?.applicationNo
        ? applicationData.applicationData
        : routeConnection || {};
    const propertyObj = connection?.property || applicationData?.propertyDetails || {};
    const recordedPlotArea =
      Number(
        propertyObj?.additionalDetails?.plotArea || propertyObj?.landArea || propertyObj?.plotArea || connection?.additionalDetails?.plotArea || 0,
      ) || 0;
    const originalBuildingHeight =
      Number(
        propertyObj?.additionalDetails?.heightOfTheBuilding || propertyObj?.heightOfTheBuilding || connection?.additionalDetails?.buildingHeight || 0,
      ) || 0;
    const totalPlotArea = recordedPlotArea + (isAltered ? Number(additionalPlotArea) || 0 : 0);
    const heightNum = isAltered ? Number(buildingHeight) || originalBuildingHeight : originalBuildingHeight;
    const notes = [
      recordedPlotArea > 0 &&
        (totalPlotArea <= 200
          ? t("WS_RECONNECTION_IFC_NO", "Infrastructure charges do not apply to plots of up to 200 sq. metre.")
          : t("WS_RECONNECTION_IFC_YES", "Infrastructure charges apply to plots larger than 200 sq. metre.")),
      isAltered && heightNum > 15 && t("WS_RECONNECTION_HIGH_RISE", "High-rise rules apply to buildings taller than 15 metre."),
    ].filter(Boolean);
    const estimateRows = estimateData?.Calculation?.[0]?.taxHeadEstimates || [];
    const estimateTotal = estimateRows.reduce((total, item) => total + Number(item?.estimateAmount ?? item?.amount ?? 0), 0);
    const formatAmount = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
    const handleNumericChange = (setter) => (e) => {
      const val = e.target.value;
      if (val === "" || /^\d*\.?\d*$/.test(val)) {
        setter(val);
      }
    };
    const handleOwnershipUpload = async (event) => {
      const file = event?.target?.files?.[0];
      if (!file) return;
      const allowedMimeTypes = ["application/pdf", "image/jpeg", "image/jpg"];
      if (file.size > 5242880 || (file.type && !allowedMimeTypes.includes(file.type))) {
        setError({ key: "error", message: t("WS_RECONNECTION_FILE_ERROR", "Please choose a PDF or JPG file of up to 5 MB") });
        return;
      }
      try {
        const response = await Digit.UploadServices.Filestorage("WS", file, tenantId?.split(".")[0]);
        const fileStoreId = response?.data?.files?.[0]?.fileStoreId;
        if (!fileStoreId) throw new Error("File upload failed");
        setOwnershipDocument({ fileStoreId, fileName: file.name });
      } catch (uploadError) {
        setError({ key: "error", message: "CS_FILE_UPLOAD_ERROR" });
      }
    };
    const handleProceedToDemand = () => {
      if (isAltered) {
        const trimmedAddArea = String(additionalArea ?? "").trim();
        const trimmedAddPlotArea = String(additionalPlotArea ?? "").trim();
        const trimmedHeight = String(buildingHeight ?? "").trim();
        if (trimmedAddArea === "" || isNaN(Number(trimmedAddArea)) || Number(trimmedAddArea) < 0) {
          setError({ key: "error", message: t("WS_RECONNECTION_AREA_ERROR", "Please enter the added built-up area") });
          return;
        }
        if (trimmedAddPlotArea === "" || isNaN(Number(trimmedAddPlotArea)) || Number(trimmedAddPlotArea) < 0) {
          setError({ key: "error", message: t("WS_RECONNECTION_PLOT_ERROR", "Please enter the added plot area, or 0 if it is the same") });
          return;
        }
        if (Number(trimmedAddArea) <= 0 && Number(trimmedAddPlotArea) <= 0) {
          setError({ key: "error", message: t("WS_RECONNECTION_AREA_ZERO", "One of the two added areas must be more than 0") });
          return;
        }
        if (trimmedHeight !== "" && (isNaN(Number(trimmedHeight)) || Number(trimmedHeight) <= 0 || Number(trimmedHeight) > 200)) {
          setError({ key: "error", message: t("WS_RECONNECTION_HEIGHT_ERROR", "Please enter a building height between 1 and 200 metre") });
          return;
        }
        if (!ownershipDocument) {
          setError({ key: "error", message: t("WS_RECONNECTION_PROOF_ERROR", "Please upload the proof of ownership") });
          return;
        }
      }
      const staticFee = { taxHeadCode: "WS_RECONNECTION_FEE", estimateAmount: 250, amount: 250 };
      setEstimateData({ Calculation: [{ taxHeadEstimates: [staticFee], totalAmount: 250 }] });
      setError(null);
      setShowDemandClearance(true);
      Digit.SessionStorage.set("WS_DISCONNECTION", {
        ...applicationData,
        reconnectionValidation: {
          isAltered,
          additionalArea: isAltered ? String(additionalArea).trim() : "",
          additionalPlotArea: isAltered ? String(additionalPlotArea).trim() : "",
          buildingHeight: isAltered ? String(buildingHeight).trim() : "",
          extendedArea: isAltered ? String(additionalArea).trim() : "",
          ownershipProofFileStoreId: isAltered ? ownershipDocument?.fileStoreId : undefined,
        },
      });
    };
    const executeMutation = (mutation, payload) => new Promise((resolve, reject) => mutation(payload, { onSuccess: resolve, onError: reject }));
    const handleSubmitReconnection = async () => {
      setIsEnableLoader(true);
      try {
        const storedApplicationData = Digit.SessionStorage.get("WS_DISCONNECTION") || {};
        const hasConnection = (data) => Boolean(data?.applicationData?.connectionNo || data?.applicationData?.applicationNo);
        const latestApplicationData = hasConnection(storedApplicationData)
          ? storedApplicationData
          : hasConnection(applicationData)
            ? applicationData
            : { ...applicationData, applicationData: routeConnection };
        const submittedConnection = hasConnection(latestApplicationData)
          ? latestApplicationData.applicationData
          : routeConnection?.connectionNo || routeConnection?.applicationNo
            ? routeConnection
            : connection;
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...latestApplicationData, applicationData: submittedConnection });
        if (!submittedConnection?.connectionNo && !submittedConnection?.applicationNo) {
          throw new Error(t("WS_RECONNECTION_SEARCH_AGAIN", "The connection details are missing. Please search for the connection again."));
        }
        const connectionApplicationType = String(submittedConnection?.applicationType || "").toUpperCase();
        const serviceType =
          latestApplicationData?.serviceType ||
          submittedConnection?.serviceType ||
          (submittedConnection?.sewerage === true || submittedConnection?.service === "Sewerage" || connectionApplicationType.includes("SEWERAGE")
            ? "SEWERAGE"
            : "WATER");
        const user = Digit.UserService.getUser()?.info?.type;
        const connectionKey = serviceType === "WATER" ? "WaterConnection" : "SewerageConnection";
        const responseKey = serviceType === "WATER" ? "WaterConnection" : "SewerageConnections";

        // Preserve documents returned by the search API so the create request keeps the complete connection data.
        const existingDocuments = Array.isArray(submittedConnection?.documents) ? submittedConnection.documents : [];
        const reconnectionValidation = latestApplicationData?.reconnectionValidation || {};
        const effectiveIsAltered = reconnectionValidation.isAltered ?? isAltered;
        const ownershipProof =
          effectiveIsAltered && ownershipDocument
            ? [
                {
                  fileStoreId: ownershipDocument.fileStoreId,
                  documentUid: ownershipDocument.fileStoreId,
                  documentType: "PROPERTY_OWNERSHIP_PROOF",
                  status: "ACTIVE",
                  id: null,
                },
              ]
            : [];
        const docs = [...existingDocuments, ...ownershipProof];

        // Build payload directly from `connection` (raw Search API data) so no fields are lost
        const baseAdditionalDetails = {
          ...submittedConnection?.additionalDetails,
          ...reconnectionValidation,
          isAltered: effectiveIsAltered,
        };
        const finalOwnershipProofId = effectiveIsAltered
          ? reconnectionValidation.ownershipProofFileStoreId || ownershipDocument?.fileStoreId
          : undefined;
        if (finalOwnershipProofId) {
          baseAdditionalDetails.ownershipProofFileStoreId = finalOwnershipProofId;
        } else {
          delete baseAdditionalDetails.ownershipProofFileStoreId;
        }
        const finalAdditionalArea = effectiveIsAltered ? String(reconnectionValidation.additionalArea ?? additionalArea ?? "").trim() : "";
        const finalAdditionalPlotArea = effectiveIsAltered
          ? String(reconnectionValidation.additionalPlotArea ?? additionalPlotArea ?? "").trim()
          : "";
        const finalBuildingHeight = effectiveIsAltered ? String(reconnectionValidation.buildingHeight ?? buildingHeight ?? "").trim() : "";
        if (effectiveIsAltered) {
          baseAdditionalDetails.additionalArea = finalAdditionalArea;
          baseAdditionalDetails.additionalPlotArea = finalAdditionalPlotArea;
          if (finalBuildingHeight) {
            baseAdditionalDetails.buildingHeight = finalBuildingHeight;
          } else {
            delete baseAdditionalDetails.buildingHeight;
          }
          baseAdditionalDetails.extendedArea = finalAdditionalArea;
        } else {
          delete baseAdditionalDetails.additionalArea;
          delete baseAdditionalDetails.additionalPlotArea;
          delete baseAdditionalDetails.buildingHeight;
          delete baseAdditionalDetails.extendedArea;
        }

        const createPayload = {
          [connectionKey]: {
            ...submittedConnection,
            property: submittedConnection?.property || latestApplicationData?.propertyDetails,
            propertyId: submittedConnection?.propertyId || latestApplicationData?.propertyDetails?.propertyId,
            applicationType: serviceType === "WATER" ? "WATER_RECONNECTION" : "SEWERAGE_RECONNECTION",
            dateEffectiveFrom: Date.now(),
            isdisconnection: false,
            isDisconnectionTemporary: true,
            reconnectionReason: "RECONNECTION",
            disconnectionReason: "",
            documents: docs,
            water: serviceType === "WATER",
            sewerage: serviceType === "SEWERAGE",
            service: serviceType === "WATER" ? "Water" : "Sewerage",
            additionalDetails: baseAdditionalDetails,
            processInstance: {
              ...connection?.processInstance,
              action: "INITIATE",
              businessService: serviceType === "WATER" ? "WSReconnection" : "SWReconnection",
              moduleName: "ws-services",
            },
            channel: user?.toUpperCase() === "CITIZEN" ? "CITIZEN" : "CFC_COUNTER",
          },
          reconnectRequest: true,
          disconnectRequest: false,
        };

        const createMutation = serviceType === "WATER" ? waterMutation : sewerageMutation;
        const updateMutation = serviceType === "WATER" ? waterUpdateMutation : sewerageUpdateMutation;
        const createResponse = await executeMutation(createMutation, createPayload);
        const createdConnection = createResponse?.[responseKey]?.[0];
        const updateConnection = await updatePayloadOfWSRestoration(createdConnection, serviceType);
        const updatePayload = { [connectionKey]: updateConnection, reconnectRequest: true, disconnectRequest: false };
        await new Promise((resolve) => setTimeout(resolve, 5000));
        const updateResponse = await executeMutation(updateMutation, updatePayload);
        const finalConnection = updateResponse?.[responseKey]?.[0] || createdConnection;
        Digit.SessionStorage.set("WS_DISCONNECTION", { ...applicationData, DisconnectionResponse: finalConnection });
        const responsePath =
          userType === "citizen"
            ? "/digit-ui/citizen/ws/restoration-acknowledge"
            : "/digit-ui/employee/ws/ws-restoration-response?applicationNumber=" + finalConnection?.applicationNo;
        navigate(responsePath);
      } catch (submitError) {
        setIsEnableLoader(false);
        setError({
          key: "error",
          message: submitError?.response?.data?.Errors?.[0]?.message || submitError?.message || t("WS_RECONNECTION_FAILED", "The application could not be submitted. Please try again."),
        });
      }
    };
    const toast = error && <Toast error={error?.key === "error"} label={t(error?.message)} onClose={() => setError(null)} isDleteBtn={true} />;

    if (showDemandClearance) {
      return (
        <React.Fragment>
          <Card>
            <CardHeader>{t("WS_RECONNECTION_FEE_HEADER", "Fee for reconnection")}</CardHeader>
            <StatusTable>
              {estimateRows.map((item) => (
                <Row key={item?.taxHeadCode} label={t(item?.taxHeadCode)} text={formatAmount(item?.estimateAmount ?? item?.amount)} />
              ))}
              <Row label={t("WS_RECONNECTION_FEE_TOTAL", "Total")} text={formatAmount(estimateTotal)} last />
            </StatusTable>
            <CardText>{t("WS_RECONNECTION_FEE_TEXT", "The amount to pay is shown on the bill after you submit.")}</CardText>
          </Card>
          <ActionBar style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <ButtonSelector theme="border" label={t("CS_COMMON_BACK")} onSubmit={() => setShowDemandClearance(false)} />
            <SubmitBar label={t("CS_COMMON_SUBMIT")} onSubmit={handleSubmitReconnection} />
          </ActionBar>
          {toast}
        </React.Fragment>
      );
    }

    const changeOptions = [
      { code: "NO", i18nKey: t("WS_RECONNECTION_PROPERTY_SAME", "No, nothing has changed") },
      { code: "YES", i18nKey: t("WS_RECONNECTION_PROPERTY_CHANGED", "Yes, it has changed") },
    ];
    const handleChangeSelect = (option) => {
      const altered = option.code === "YES";
      setIsAltered(altered);
      if (altered) return;
      setOwnershipDocument(null);
      setAdditionalArea("");
      setAdditionalPlotArea("");
      setBuildingHeight("");
      setDwellingUnits("");
      setExtendedArea("");
    };

    return (
      <React.Fragment>
        <Card>
          <CardHeader>{t("WS_RECONNECTION_FORM_HEADER", "Ask for reconnection")}</CardHeader>
          <StatusTable>
            <Row label={t("PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL")} text={connection?.connectionNo || t("NA")} />
            {recordedPlotArea > 0 && <Row label={t("WS_RECONNECTION_PLOT_AREA", "Plot area on record")} text={`${recordedPlotArea} ${t("WS_RECONNECTION_SQM", "sq. metre")}`} />}
          </StatusTable>

          <CardLabel>
            {t("WS_RECONNECTION_CHANGE_QUESTION", "Has the property changed since the disconnection?")} <span className="astericColor">*</span>
          </CardLabel>
          <CardText>{t("WS_RECONNECTION_CHANGE_HELP", "Tell us about any construction, added area, new floors or a change of use.")}</CardText>
          <RadioButtons
            name="propertyChanged"
            options={changeOptions}
            optionsKey="i18nKey"
            selectedOption={changeOptions[isAltered ? 1 : 0]}
            onSelect={handleChangeSelect}
          />

          {isAltered && (
            <div className="form-grid-3">
              <div>
                <CardLabel>
                  {t("WS_RECONNECTION_ADDED_BUILT_UP", "Added built-up area (sq. metre)")} <span className="astericColor">*</span>
                </CardLabel>
                <TextInput name="additionalArea" inputMode="decimal" value={additionalArea} onChange={handleNumericChange(setAdditionalArea)} placeholder={t("WS_RECONNECTION_ADDED_BUILT_UP_HINT", "For example 50")} />
              </div>
              <div>
                <CardLabel>
                  {t("WS_RECONNECTION_ADDED_PLOT", "Added plot area (sq. metre)")} <span className="astericColor">*</span>
                </CardLabel>
                <TextInput name="additionalPlotArea" inputMode="decimal" value={additionalPlotArea} onChange={handleNumericChange(setAdditionalPlotArea)} placeholder={t("WS_RECONNECTION_ADDED_PLOT_HINT", "Enter 0 if it is the same")} />
              </div>
              <div>
                <CardLabel>{t("WS_RECONNECTION_HEIGHT", "Building height (metre)")}</CardLabel>
                <TextInput name="buildingHeight" inputMode="decimal" value={buildingHeight} onChange={handleNumericChange(setBuildingHeight)} placeholder={t("WS_RECONNECTION_HEIGHT_HINT", "For example 12")} />
              </div>
              <div>
                <CardLabel>
                  {t("WS_RECONNECTION_PROOF", "Proof of ownership (registry or sale deed)")} <span className="astericColor">*</span>
                </CardLabel>
                <UploadFile
                  id="reconnection-ownership-proof"
                  accept=".pdf,.jpg,.jpeg"
                  onUpload={handleOwnershipUpload}
                  onDelete={() => setOwnershipDocument(null)}
                  message={ownershipDocument ? `1 ${t("CS_ACTION_FILEUPLOADED")}` : t("ES_NO_FILE_SELECTED_LABEL")}
                  hintText={t("WS_RECONNECTION_PROOF_HINT", "PDF or JPG, up to 5 MB")}
                  showHintBelow={true}
                />
              </div>
            </div>
          )}

          {notes.map((note) => (
            <CitizenInfoLabel key={note} info={t("WS_DISCONNECTION_LIMIT_HEADER", "Please note")} text={note} />
          ))}
        </Card>
        <ActionBar style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
          <ButtonSelector theme="border" label={t("CS_COMMON_BACK")} onSubmit={() => navigate(-1)} />
          <SubmitBar label={t("CS_COMMON_NEXT")} onSubmit={handleProceedToDemand} disabled={estimateLoading} />
        </ActionBar>
        {toast}
      </React.Fragment>
    );
  }
  return (
    <div style={{ margin: "16px" }}>
      <Header styles={{ fontSize: "32px", marginLeft: "18px" }}>{t("WS_WATER_AND_SEWERAGE_RESTORATION")}</Header>
      <FormStep config={config} onSelect={handleEmployeeSubmit} onSkip={onSkip} t={t}>
        <div style={{ padding: "10px", paddingTop: "20px", marginTop: "10px" }}>
          {!applicationData?.applicationData?.connectionNo ? (
            <div style={{ marginBottom: "20px" }}>
              <CardSectionHeader>{t("WS_SEARCH_CONNECTION_LABEL") || "Search Disconnected Connection"}</CardSectionHeader>
              <LabelFieldPair>
                <CardLabel style={{ fontWeight: "700", marginTop: "10px" }}>{t("WS_CONSUMER_CODE_LABEL") || "Connection / K-Number"}</CardLabel>
                <div className="field" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <TextInput
                    t={t}
                    type={"text"}
                    value={searchConnNo}
                    onChange={(e) => setSearchConnNo(e.target.value)}
                    placeholder={t("ENTER_CONNECTION_NUMBER") || "Enter Connection Number / K-Number"}
                  />
                  <SubmitBar
                    label={isSearching ? t("SEARCHING") || "Searching..." : t("ES_COMMON_SEARCH") || "Search"}
                    onSubmit={() => fetchConnection(searchConnNo)}
                    disabled={isSearching || !searchConnNo?.trim()}
                  />
                </div>
              </LabelFieldPair>
            </div>
          ) : (
            <React.Fragment>
              <CardSectionHeader>{t("CS_TITLE_APPLICATION_DETAILS")}</CardSectionHeader>
              <StatusTable>
                <Row
                  key={t("PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL")}
                  label={`${t("PDF_STATIC_LABEL_CONSUMER_NUMBER_LABEL")}`}
                  text={applicationData?.applicationData?.connectionNo}
                  className="border-none"
                />
                <Row
                  key={t("PDF_STATIC_LABEL_TYPE_OF_SERVICE_LABEL")}
                  label={`${t("PDF_STATIC_LABEL_TYPE_OF_SERVICE_LABEL")}`}
                  text={applicationData?.applicationData?.serviceType}
                  className="border-none"
                />
                {/* <Row key={t("PDF_STATIC_LABEL_PROPERTY_ID_LABEL")} label={`${t("PDF_STATIC_LABEL_PROPERTY_ID_LABEL")}`} text={applicationData?.applicationData?.propertyId} className="border-none" /> */}
              </StatusTable>
            </React.Fragment>
          )}

          <LabelFieldPair>
            <CardLabel style={{ marginTop: "-5px", fontWeight: "700", display: "inline" }} className="card-label-smaller">
              {t("WS_RESTORATION_PROPOSED_DATE") + "*"}
              <div className={`tooltip`} style={{ position: "absolute", marginLeft: "4px" }}>
                <InfoIcon />
                <span
                  className="tooltiptext"
                  style={{
                    whiteSpace: Digit.Utils.browser.isMobile() ? "unset" : "nowrap",
                    fontSize: "medium",
                  }}
                >
                  {t("SHOULD_BE_DATE") + " " + (slaData?.slaDays || 0) + " " + t("DAYS_OF_APPLICATION_DATE")}
                </span>
              </div>
            </CardLabel>
            <div className="field">
              <DatePicker
                date={disconnectionData?.date}
                onChange={(date) => {
                  setDisconnectionData({ ...disconnectionData, date: date });
                }}
              ></DatePicker>
            </div>
          </LabelFieldPair>
          <LabelFieldPair>
            <CardLabel style={{ marginTop: "-5px", fontWeight: "700", display: "inline" }} className="card-label-smaller">
              {t("WS_RESTORATION_REASON") + "*"}
            </CardLabel>
            <div className="field">
              <TextArea
                isMandatory={false}
                optionKey="i18nKey"
                t={t}
                name={"reason"}
                value={disconnectionData.reason?.value || (typeof disconnectionData.reason === "string" ? disconnectionData.reason : "")}
                onChange={(e) => filedChange({ code: "reason", value: e.target.value })}
              />
            </div>
          </LabelFieldPair>
          {error && (
            <Toast error={error?.key === "error" ? true : false} label={t(error?.message)} warning={error?.warning} onClose={() => setError(null)} />
          )}
        </div>
      </FormStep>
      <ActionBar style={{ display: "flex", justifyContent: "flex-end", alignItems: "baseline" }}>
        {
          <SubmitBar
            label={t("ACTION_TEST_SUBMIT")}
            onSubmit={() => onSubmit(disconnectionData)}
            style={{ margin: "10px 10px 0px 0px" }}
            disabled={!applicationData?.applicationData?.connectionNo || isSearching}
          />
        }
      </ActionBar>
    </div>
  );
};

export default WSRestorationForm;
