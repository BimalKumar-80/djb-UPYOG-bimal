const excludedKeys = ["firstName", "middleName", "lastName", "zoneCode"];

const formatValue = (value, t) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "object") {
    return "";
  }

  if (typeof value === "string") {
    const cleanValue = value.replace(/<br\s*\/?>/gi, "").trim();

    if (!cleanValue) {
      return "";
    }

    if (cleanValue.toLowerCase() === "true") {
      return t("CS_YES");
    }

    if (cleanValue.toLowerCase() === "false") {
      return t("CS_NO");
    }

    return cleanValue;
  }

  return value;
};

export const getEkycExcelData = (consumerList = [], t = (key) => key) => {
  return consumerList.map((item) => {
    const row = {};

    const consumerName = [item.firstName, item.middleName, item.lastName]
      .map((name) => (typeof name === "string" ? name.replace(/<br\s*\/?>/gi, "").trim() : ""))
      .filter(Boolean)
      .join(" ");

    if (consumerName) {
      row[t("CONSUMER_NAME") || "Consumer Name"] = consumerName;
    }

    Object.entries(item).forEach(([key, value]) => {
        if (excludedKeys.includes(key)) {
            return;
        }
        
        row[t(key.toUpperCase()) || key] = formatValue(value, t);
    });
    
    return row;
  });
};

export const downloadEkycReport = async ({ tenantId, ekycStatus, fromDate, toDate, vendorId, supervisorId, surveyorId, fileName, t, setLoading, showToast, qcReport= false }) => {
  setLoading(true);

  try {
    const response = await Digit.EkycService.application_list({
      tenantId,
      offset: 0,
      reportDownload: true,
      ekycStatus,
      qcReport,
      ...(fromDate && { fromDate }),
      ...(toDate && { toDate }),
      ...(vendorId && { vendorId }),
      ...(surveyorId && { surveyorId }),
      ...(supervisorId && { supervisorId }),
    });

    const consumerList = response?.consumerList || [];

    if (consumerList.length === 0) {
      showToast({
        label: t("NO_DATA_FOUND") || "No data found for download.",
        error: true,
      });

      return;
    }

    ["assignedTime", "submittedAt", "lastVisitTime"].forEach((key) => {
      consumerList.forEach((item) => {
        if (item[key]) item[key] = new Date(item[key]).toLocaleDateString("en-GB");
      });
    });

    const excelData = getEkycExcelData(consumerList, t);

    Digit.Download.Excel(excelData, fileName);

    showToast({
      label: t("EKYC_DOWNLOAD_SUCCESS") || "eKYC data downloaded successfully.",
      error: false,
    });
  } catch (error) {
    console.error("Failed to download eKYC data:", error);

    showToast({
      label: t("EKYC_DOWNLOAD_FAILED") || "Failed to download eKYC data. Please try again.",
      error: true,
    });
  } finally {
    setLoading(false);
  }
};

export const downloadEkycReportWithData = ({ data, fieldNames, fileName, t, setLoading, showToast }) => {
  setLoading(true);

  try {
    const consumerList = data?.consumerList || [];

    if (!consumerList.length) {
      showToast({
        label: t("NO_DATA_FOUND") || "No data found for download.",
        error: true,
      });
      return;
    }

    const excelData = consumerList.map((record) => {
      const row = {};

      fieldNames.forEach((field) => {
        if (field === "fullName") {
          row[t("Full_Name")] = [record.firstName, record.middleName, record.lastName]
            .filter((name) => typeof name === "string" && name.trim())
            .map((name) => name.trim())
            .join(" ");
        } else if (field === "ekycSubmittedTime") {
          row[t(field)] = record.ekycSubmittedTime ? new Date(record.ekycSubmittedTime).toLocaleString("en-IN") : "";
        } else {
          row[t(field)] = record[field] ?? "";
        }
      });

      return row;
    });

    Digit.Download.Excel(excelData, fileName);

    showToast({
      label: t("EKYC_DOWNLOAD_SUCCESS") || "eKYC data downloaded successfully.",
      error: false,
    });
  } catch (error) {
    console.error("Failed to download eKYC data:", error);

    showToast({
      label: t("EKYC_DOWNLOAD_FAILED") || "Failed to download eKYC data. Please try again.",
      error: true,
    });
  } finally {
    setLoading(false);
  }
};