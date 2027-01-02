import React, { useState, useEffect } from "react";
import { ActionBar, Card, CardHeader, CardText, CitizenInfoLabel, LinkButton, SubmitBar, TextInput, Toast, UploadFile } from "@djb25/digit-ui-react-components";

const PhotoField = ({ t, id, title, hint, fileStoreId, onUpload, onDelete, onView }) => (
  <div className="meter-closing__field">
    <h3>{title} <span className="astericColor">*</span></h3>
    <p>{hint}</p>
    <UploadFile
      id={id}
      accept=".jpg,.png,.jpeg"
      onUpload={onUpload}
      onDelete={onDelete}
      message={fileStoreId ? `1 ${t("CS_ACTION_FILEUPLOADED")}` : t("ES_NO_FILE_SELECTED_LABEL")}
      showHintBelow={false}
    />
    {fileStoreId && <LinkButton label={t("WS_DISCONNECTION_VIEW_PHOTO", "View photo")} onClick={() => onView(fileStoreId)} />}
  </div>
);

const FitterSandbox = ({ t, action, applicationData, submitAction, closeModal }) => {
  const [beforeImage, setBeforeImage] = useState(null);
  const [afterImage, setAfterImage] = useState(null);
  const [meterReading, setMeterReading] = useState("");
  const [gpsLocation, setGpsLocation] = useState("");
  const [timestamp, setTimestamp] = useState("");
  const [error, setError] = useState(null);

  const handleUpload = async (e, setFileId) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const response = await Digit.UploadServices.Filestorage("WS", file, Digit.ULBService.getCurrentTenantId());
      if (response?.data?.files?.length > 0) {
        setFileId(response.data.files[0].fileStoreId);
      }
    } catch (err) {
      setError(t("CS_FILE_UPLOAD_ERROR"));
    }
  };

  useEffect(() => {
    // Fetch GPS
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setGpsLocation(`${position.coords.latitude.toFixed(4)}° N, ${position.coords.longitude.toFixed(4)}° E`);
        },
        (error) => {
          setGpsLocation("Location access denied");
        },
      );
    } else {
      setGpsLocation("Geolocation not supported");
    }

    // Set timestamp
    const now = new Date();
    setTimestamp(`${now.toLocaleDateString("en-US")}, ${now.toLocaleTimeString("en-US")}`);
  }, []);

  const handleSubmit = () => {
    if (!beforeImage || !afterImage || !meterReading) {
      setError(t("WS_DISCONNECTION_CLOSING_REQUIRED", "Please add both photos and the final meter reading"));
      return;
    }

    const payload = { ...applicationData };

    // Create documents array
    const docArray = [
      {
        documentType: "BEFORE_PHOTOGRAPH",
        fileStoreId: beforeImage,
        id: null,
        documentUid: beforeImage,
        documentNumber: null,
        auditDetails: null,
        status: "ACTIVE",
        isVerified: false,
      },
      {
        documentType: "AFTER_PHOTOGRAPH",
        fileStoreId: afterImage,
        id: null,
        documentUid: afterImage,
        documentNumber: null,
        auditDetails: null,
        status: "ACTIVE",
        isVerified: false,
      },
    ];

    const currentDate = Date.now();
    const actionToExecute = action?.action || (typeof action === "string" ? action : "EXECUTE_DISCONNECTION");

    payload.connectionExecutionDate = currentDate;
    payload.disconnectionExecutionDate = currentDate;
    payload.action = actionToExecute;
    payload.wfDocuments = docArray;

    // Append to existing documents array
    payload.documents = [...(payload.documents || []), ...docArray];

    payload.additionalDetails = {
      ...payload.additionalDetails,
      finalMeterReading: meterReading,
      disconnectionExecutionDate: currentDate,
      disconnectionGpsLocation: gpsLocation,
      disconnectionTimestamp: timestamp,
    };

    if (Array.isArray(payload.disConnectionDetails) && payload.disConnectionDetails.length > 0) {
      payload.disConnectionDetails[0].disconnectionExecutionDate = currentDate;
    }

    payload.processInstance = {
      ...payload.processInstance,
      action: actionToExecute,
      comment: `Meter Reading: ${meterReading} m3`,
      documents: docArray,
    };

    // Ensure we trigger disconnectRequest
    const isWater =
      payload?.serviceType?.toUpperCase() === "WATER" || payload?.service?.toUpperCase() === "WATER" || payload?.applicationType?.includes("WATER");
    if (isWater) {
      submitAction({ WaterConnection: payload, disconnectRequest: true });
    } else {
      submitAction({ SewerageConnection: payload, disconnectRequest: true });
    }
  };

  const handleView = async (fileStoreId) => {
    if (!fileStoreId) return;
    try {
      const response = await Digit.UploadServices.Filefetch([fileStoreId], Digit.ULBService.getCurrentTenantId());
      const url = response?.data?.fileStoreIds?.[0]?.url;
      if (url) {
        const differentFormats = url?.split(",") || [];
        let fileURL = "";
        differentFormats.map((link) => {
          if (!link.includes("large") && !link.includes("medium") && !link.includes("small")) {
            fileURL = link;
          }
        });
        window.open(fileURL || differentFormats[0], "_blank");
      }
    } catch (err) {
      console.error("Error fetching file URL:", err);
    }
  };

  return (
    <React.Fragment>
      <Card>
        <CardHeader>{t("WS_DISCONNECTION_CLOSING_HEADER", "Confirm the disconnection")}</CardHeader>
        <CardText>{t("WS_DISCONNECTION_CLOSING_TEXT", "Add a photo from before and after the work, and the last reading of the meter.")}</CardText>

        <div className="meter-closing">
          <PhotoField
            t={t}
            id="before-photo"
            title={t("WS_DISCONNECTION_BEFORE_PHOTO", "Photo before")}
            hint={t("WS_DISCONNECTION_BEFORE_PHOTO_HINT", "The meter and pipe before disconnection")}
            fileStoreId={beforeImage}
            onUpload={(e) => handleUpload(e, setBeforeImage)}
            onDelete={() => setBeforeImage(null)}
            onView={handleView}
          />

          <div className="meter-closing__field">
            <h3>{t("WS_DISCONNECTION_FINAL_READING", "Final meter reading")} (m³) <span className="astericColor">*</span></h3>
            <p>{t("WS_DISCONNECTION_FINAL_READING_HINT", "The number shown on the meter now")}</p>
            <TextInput
              name="finalMeterReading"
              value={meterReading}
              onChange={(e) => setMeterReading(e.target.value)}
              placeholder={t("WS_DISCONNECTION_FINAL_READING_EXAMPLE", "For example 1402.5")}
            />
          </div>

          <PhotoField
            t={t}
            id="after-photo"
            title={t("WS_DISCONNECTION_AFTER_PHOTO", "Photo after")}
            hint={t("WS_DISCONNECTION_AFTER_PHOTO_HINT", "The pipe closed with a cap")}
            fileStoreId={afterImage}
            onUpload={(e) => handleUpload(e, setAfterImage)}
            onDelete={() => setAfterImage(null)}
            onView={handleView}
          />
        </div>

        <CitizenInfoLabel
          info={t("WS_DISCONNECTION_LIMIT_HEADER", "Please note")}
          text={t("WS_DISCONNECTION_CLOSING_NOTE", "If the final reading does not match, Delhi Jal Board will take the final decision.")}
        />

        <p className="meter-closing__stamp">
          {t("WS_DISCONNECTION_LOCATION", "Location")}: {gpsLocation || t("WS_DISCONNECTION_LOCATION_WAIT", "Finding your location...")}
          <br />
          {t("WS_APPT_TIME", "Time")}: {timestamp}
        </p>
      </Card>

      <ActionBar>
        <SubmitBar label={t("CS_COMMON_SUBMIT")} onSubmit={handleSubmit} />
      </ActionBar>

      {error && <Toast error={true} label={error} onClose={() => setError(null)} />}
    </React.Fragment>
  );
};

export default FitterSandbox;
