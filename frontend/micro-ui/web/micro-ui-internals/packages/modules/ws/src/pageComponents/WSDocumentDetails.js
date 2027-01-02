import React, { useEffect, useState } from "react";
import { CardLabel, Dropdown, UploadFile, Toast, Loader, FormStep } from "@djb25/digit-ui-react-components";
import Timeline from "../components/Timeline";

const WSDocumentDetails = ({ t, config, onSelect, userType, formData, setError: setFormError, clearErrors: clearFormErrors, formState }) => {
  const tenantId = Digit.ULBService.getStateId();
  const [documents, setDocuments] = useState(formData?.documents?.documents || []);
  const [error, setError] = useState(null);
  const [enableSubmit, setEnableSubmit] = useState(true);
  const [checkRequiredFields, setCheckRequiredFields] = useState(false);

  const { isLoading: wsDocsLoading, data: wsDocs } = Digit.Hooks.ws.WSSearchMdmsTypes.useWSServicesMasters(tenantId);

  const handleSubmit = () => {
    let document = formData.documents;
    let documentStep;
    documentStep = { ...document, documents: documents };
    onSelect(config.key, documentStep);
  };
  const onSkip = () => onSelect();
  function onAdd() {}

  useEffect(() => {
    let count = 0;
    wsDocs?.Documents?.map((doc) => {
      let isRequired = false;
      const isDocRequired = doc?.code?.toUpperCase().includes("OTHER") ? false : doc.required;
      documents.map((data) => {
        if (isDocRequired && data?.documentType.includes(doc.code)) isRequired = true;
      });
      if (!isRequired && isDocRequired) count = count + 1;
    });
    if ((count == "0" || count == 0) && documents.length > 0) setEnableSubmit(false);
    else setEnableSubmit(true);
  }, [documents, checkRequiredFields]);

  const downloadDocument = async () => {
    const ENVIRONMENT_FILE_STORE_IDS = {
      uat: "261542df-8dae-41e7-aa17-00cd288faf3b",
      dev: "0d394691-45ed-4036-97e8-8de8b0f166b1",
    };
    const hostname = window.location.hostname.toLowerCase();
    const fileStoreId = hostname.includes("uat") ? ENVIRONMENT_FILE_STORE_IDS.uat : ENVIRONMENT_FILE_STORE_IDS.dev;
    const downloaded = await Digit.UploadServices.DownloadFile(fileStoreId, "dl", "NOC for New Delhi Jal Board Connection.pdf");
    if (!downloaded) {
      setError(t("CS_FILE_DOWNLOAD_ERROR") || "PDF download failed");
    }
  };

  const checkIsTenant = (val) => {
    if (!val) return false;
    const code = typeof val === "object" ? val?.code || val?.name || val?.value : val;
    return String(code).toUpperCase() === "TENANT";
  };

  const isTenant =
    checkIsTenant(formData?.ConnectionDetails?.[0]?.applicantType) ||
    checkIsTenant(formData?.ConnectionDetails?.applicantType) ||
    checkIsTenant(formData?.applicationSelection?.applicantType) ||
    checkIsTenant(formData?.applicationSelection?.[0]?.applicantType) ||
    checkIsTenant(formData?.connectionHolders?.[0]?.applicantType) ||
    checkIsTenant(formData?.ConnectionHolderDetails?.[0]?.applicantType) ||
    checkIsTenant(formData?.additionalDetails?.applicantType);

  const nocDownloadSection = isTenant ? (
    <div
      style={{
        marginBottom: "20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#eaf3fa",
        padding: "16px",
        borderRadius: "8px",
        border: "1px solid #1f5fa8",
      }}
    >
      <div style={{ color: "#1f5fa8", fontWeight: "bold" }}>{t("WS_NOC_DOCUMENT_DOWNLOAD_DESC")}</div>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          downloadDocument();
        }}
        style={{
          cursor: "pointer",
          color: "#fff",
          fontWeight: "bold",
          padding: "6px 14px",
          border: "1px solid #1f5fa8",
          borderRadius: "4px",
          backgroundColor: "#1f5fa8",
          whiteSpace: "nowrap",
        }}
      >
        {t("WS_DOWNLOAD_DOCUMENT")}
      </button>
    </div>
  ) : null;

  return (
    <div>
      {userType === "citizen" && <Timeline currentStep={3} />}
      {!wsDocsLoading ? (
        <FormStep t={t} config={config} onSelect={handleSubmit} onSkip={onSkip} isDisabled={enableSubmit} onAdd={onAdd}>
          {nocDownloadSection}
          {wsDocs?.Documents?.map((document, index) => {
            let modifiedDocument = { ...document };
            const isOther = document?.code?.includes("OTHERDOCUMENTS");
            if (modifiedDocument?.code?.toUpperCase().includes("OTHER")) {
              modifiedDocument.required = false;
            }
            if (isOther && modifiedDocument.dropdownData) {
              if (isTenant) {
                modifiedDocument.dropdownData = modifiedDocument.dropdownData.filter((opt) => {
                  const code = opt.code || "";
                  const name = opt.name || "";
                  return code.includes("NOC_FROM_OWNER") || code === "NOC from Owner" || name.includes("NOC from Owner");
                });
                if (modifiedDocument.dropdownData.length === 0) {
                  modifiedDocument.dropdownData = [
                    {
                      code: "OWNER.OTHERDOCUMENTS.NOC_FROM_OWNER",
                      i18nKey: "OWNER_OTHERDOCUMENTS_NOC_FROM_OWNER",
                      name: "NOC from Owner",
                      active: true,
                    },
                  ];
                }
              } else {
                modifiedDocument.dropdownData = modifiedDocument.dropdownData.filter((opt) => {
                  const code = opt.code || "";
                  const name = opt.name || "";
                  return !(code.includes("NOC_FROM_OWNER") || code === "NOC from Owner" || name.includes("NOC from Owner"));
                });
              }
            }

            return (
              <SelectDocument
                key={index}
                document={modifiedDocument}
                t={t}
                error={error}
                setError={setError}
                setDocuments={setDocuments}
                documents={documents}
                setCheckRequiredFields={setCheckRequiredFields}
              />
            );
          })}
          {error && <Toast label={error} onClose={() => setError(null)} error />}
        </FormStep>
      ) : (
        <Loader />
      )}
    </div>
  );
};

function SelectDocument({ t, key, document: doc, setDocuments, error, setError, documents, setCheckRequiredFields }) {
  const filteredDocument = documents?.filter((item) => item?.documentType?.includes(doc?.code))[0];
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const [selectedDocument, setSelectedDocument] = useState(
    filteredDocument
      ? { ...filteredDocument, active: true, code: filteredDocument?.documentType, i18nKey: filteredDocument?.documentType }
      : doc?.dropdownData?.length === 1
        ? doc?.dropdownData[0]
        : {},
  );
  const [file, setFile] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(() => filteredDocument?.fileStoreId || null);

  const handleSelectDocument = (value) => setSelectedDocument(value);

  function selectfile(e) {
    setFile(e.target.files[0]);
  }

  useEffect(() => {
    if (selectedDocument?.code) {
      setDocuments((prev) => {
        const filteredDocumentsByDocumentType = prev?.filter((item) => item?.documentType !== selectedDocument?.code);
        if (uploadedFile?.length === 0 || uploadedFile === null) return filteredDocumentsByDocumentType;
        const filteredDocumentsByFileStoreId = filteredDocumentsByDocumentType?.filter((item) => item?.fileStoreId !== uploadedFile);
        return [
          ...filteredDocumentsByFileStoreId,
          {
            documentType: selectedDocument?.code,
            fileStoreId: uploadedFile,
            documentUid: selectedDocument?.documentUid || null,
            id: selectedDocument?.id || null,
            fileName: file?.name || "",
            status: "ACTIVE",
          },
        ];
      });
    }
  }, [uploadedFile, selectedDocument]);

  useEffect(() => {
    (async () => {
      setError(null);
      if (file) {
        if (file.size >= 5242880) {
          setError(t("CS_MAXIMUM_UPLOAD_SIZE_EXCEEDED"));
        } else {
          try {
            setUploadedFile(null);
            const response = await Digit.UploadServices.Filestorage("WS", file, tenantId?.split(".")[0]);
            if (response?.data?.files?.length > 0) {
              setUploadedFile(response?.data?.files[0]?.fileStoreId);
            } else {
              setError(t("CS_FILE_UPLOAD_ERROR"));
            }
          } catch (err) {
            // console.error("Modal -> err ", err);
            setError(t("CS_FILE_UPLOAD_ERROR"));
          }
        }
      }
    })();
  }, [file]);

  return (
    <div style={{ marginBottom: "24px" }}>
      <CardLabel>{doc?.required ? `${t(doc?.i18nKey)} *` : `${t(doc?.i18nKey)}`}</CardLabel>
      <Dropdown t={t} isMandatory={false} option={doc?.dropdownData} selected={selectedDocument} optionKey="i18nKey" select={handleSelectDocument} />
      <UploadFile
        id={`noc-doc-${key}`}
        extraStyleName={"propertyCreate"}
        accept="image/*, .pdf, .png, .jpeg, .jpg"
        onUpload={selectfile}
        onDelete={() => {
          setUploadedFile(null);
          setCheckRequiredFields(true);
        }}
        message={uploadedFile ? `1 ${t(`CS_ACTION_FILEUPLOADED`)}` : t(`ES_NO_FILE_SELECTED_LABEL`)}
        error={error}
        uploadedFiles={uploadedFile ? [[file?.name || filteredDocument?.documentType || "Document", { fileStoreId: uploadedFile }]] : []}
        removeTargetedFile={() => {
          setUploadedFile(null);
          setCheckRequiredFields(true);
        }}
      />
    </div>
  );
}

export default WSDocumentDetails;
