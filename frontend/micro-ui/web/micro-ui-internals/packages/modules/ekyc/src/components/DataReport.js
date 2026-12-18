  import React, { useEffect, useMemo, useState } from "react";
  import { useTranslation } from "react-i18next";
  import {
    Table,
    Toast,
    FaChartBar,
    MdDownloadIcon,
    LuCalendarIcon
  } from "@djb25/digit-ui-react-components";
  import { downloadEkycReportWithData } from "../utils/ekycExcelData";
  import EkycFilterModal from "./EkycFilterModal";

  const MAX_DATE_RANGE = 15;

  // Get initial date range: last 15 calendar days including today
  const getInitialDateRange = () => {
    const today = new Date();
    const startDate = new Date(today);

    startDate.setDate(today.getDate() - 14);

    startDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    return {
      startDate,
      endDate: today,
    };
  };

  // Convert date into epoch milliseconds
  const getEpochDate = (date, endOfDay = false) => {
    if (!date) return undefined;

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return undefined;

    if (endOfDay) {
      parsedDate.setHours(23, 59, 59, 999);
    } else {
      parsedDate.setHours(0, 0, 0, 0);
    }

    return parsedDate.getTime();
  };

  // Validate maximum 15 calendar days
  const isValidDateRange = (startDate, endDate) => {
    if (!startDate || !endDate) return false;

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime())
    ) {
      return false;
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    if (start > end) return false;

    const differenceInDays =
      Math.floor(
        (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
      ) + 1;

    return differenceInDays <= MAX_DATE_RANGE;
  };

  const DataReport = () => {
    const { t } = useTranslation();
    const tenantId = Digit.ULBService.getCurrentTenantId();
    const [zones, setZones] = useState([]);

    const [toast, setToast] = useState({
      show: false,
      label: "",
      error: false,
    });

    const [showFilterModal, setShowFilterModal] = useState(false);
    const [ekycStatus, setEkycStatus] = useState("SUBMITTED");

    const [customDate, setCustomDate] = useState(getInitialDateRange);

    const [ekycDownloadLoading, setEkycDownloadLoading] = useState(false);

    const user = Digit.UserService.getUser();
  
    const isEmployee = user?.info?.type?.toUpperCase() === "EMPLOYEE" || window.location.pathname.includes("/employee");
    
    const fieldNames = {
      kno: "EKYC_KNO",
      fullName: "EKYC_FULL_NAME",
      gender: "EKYC_GENDER",
      mobileNo: "EKYC_MOBILE_NO",
      whatsappNo: "EKYC_WHATSAPP_NO",
      caNumber: "EKYC_CA_NUMBER",
      consumerType: "EKYC_CONSUMER_TYPE",
      occupantType: "EKYC_OCCUPANT_TYPE",
      knoCategory: "EKYC_KNO_CATEGORY",
      informantName: "EKYC_INFORMANT_NAME",
      informantRelation: "EKYC_INFORMANT_RELATION",
      email: "EKYC_EMAIL",
      pinCode: "EKYC_PIN_CODE",
      fullAddress: "EKYC_FULL_ADDRESS",
      flatHouseNumber: "EKYC_FLAT_HOUSE_NUMBER",
      subLocality: "EKYC_SUB_LOCALITY",
      ward: "EKYC_WARD",
      assembly: "EKYC_ASSEMBLY",
      locality: "EKYC_LOCALITY",
      zoneName: "EKYC_ZONE_NAME",
      streetName: "EKYC_STREET_NAME",
      landmark: "EKYC_LANDMARK",
      latitude: "EKYC_LATITUDE",
      longitude: "EKYC_LONGITUDE",
      floorNo: "EKYC_FLOOR_NO",
      numberOfDwellingUnits: "EKYC_NUMBER_OF_DWELLING_UNITS",
      meterStatus: "EKYC_METER_STATUS",
      accessToMeter: "EKYC_ACCESS_TO_METER",
      sewerConnection: "EKYC_SEWER_CONNECTION",
      septicTank: "EKYC_SEPTIC_TANK",
      noOfFloor: "EKYC_NO_OF_FLOOR",
      noOfPerson: "EKYC_NO_OF_PERSON",
      ekycStatus: "EKYC_EKYC_STATUS",
      ekycSubmittedTime: "EKYC_EKYC_SUBMITTED_TIME",
      meterMake: "EKYC_METER_MAKE",
      meterNumber: "EKYC_METER_NUMBER",
      workingStatus: "EKYC_WORKING_STATUS",
      waterConnectionYears: "EKYC_WATER_CONNECTION_YEARS",
      meterLocation: "EKYC_METER_LOCATION",
      sewerConnectionYears: "EKYC_SEWER_CONNECTION_YEARS",
      meterLatitude: "EKYC_METER_LATITUDE",
      meterLongitude: "EKYC_METER_LONGITUDE",
      meterLocationAddress: "EKYC_METER_LOCATION_ADDRESS",
      proofOfIdentityType: "EKYC_PROOF_OF_IDENTITY_TYPE",
      pidNumber: "EKYC_PID_NUMBER",
      ...(isEmployee && {
        vendorName: "EKYC_AGENCY_NAME",
      }),
      supervisorName: "EKYC_SUPERVISOR_NAME",
      modifiedByName: "EKYC_SURVEYOR_NAME",
    };

    const { data: zroData } = Digit.Hooks.useCommonMDMS("dl", "common-masters", ["ZroOfficeList"]);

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

    // Generate localized table columns
    const columns = useMemo(
      () =>
        Object.entries(fieldNames).map(([field, localizationKey]) => ({
          Header: t(localizationKey),
          accessor: field,
        })),
      [t]
    );

    const { startDate, endDate } = customDate;

    // Validate selected date range
    const hasValidDateRange = isValidDateRange(startDate, endDate);

    // Convert dates into epoch milliseconds
    const fromDate = getEpochDate(startDate);
    const toDate = getEpochDate(endDate, true);

    // Fetch eKYC report records
    const { data: filterOptionsData, isLoading, isFetching, isError } = Digit.Hooks.ekyc.useEkycApplicationList(
      {
        qcReport: true,
        ekycStatus,
        fromDate,
        toDate,
      },
      {
        tenantId,
        offset: 0,
        limit: 1000,
      },
      {
        enabled: hasValidDateRange,
        staleTime: Infinity,
      }
    );

    // Prepare API response for the table
    const tableData = useMemo(() => {
      const consumerList = filterOptionsData?.consumerList || [];

      return consumerList.map((record) => {
        const zone = zones.find((item) => item.code === record.zoneCode);

        const formattedRecord = Object.fromEntries(
          Object.entries(record).map(([key, value]) => {
            let formattedValue = value;

            if (typeof value === "boolean") {
              formattedValue = value ? "Yes" : "No";
            } else if (typeof value === "string" && ["true", "false"].includes(value.toLowerCase())) {
              formattedValue = value.toLowerCase() === "true" ? "Yes" : "No";
            }

            return [key, formattedValue !== null && formattedValue !== undefined ? t(String(formattedValue)) : formattedValue];
          })
        );

        return {
          ...formattedRecord,

          zoneName: zone?.name ? t(zone.name) : record.zoneCode || "",

          fullName: [record.firstName, record.middleName, record.lastName]
            .filter((name) => typeof name === "string" && name.trim())
            .map((name) => name.trim())
            .join(" "),

          ekycSubmittedTime: record.ekycSubmittedTime ? new Date(record.ekycSubmittedTime).toLocaleString("en-IN") : "",
        };
      });
    }, [filterOptionsData, zones, t]);

    const showToast = ({ label, error = false }) => {
      setToast({
        show: true,
        label,
        error,
      });
    };

    const hideToast = () => {
      setToast({
        show: false,
        label: "",
        error: false,
      });
    };

    // Apply filters and download Excel report
    // const handleApplyFilters = async () => {
    //   const downloadFromDate = getEpochDate(customDate?.startDate);
    //   const downloadToDate = getEpochDate(customDate?.endDate, true);

    //   if (downloadFromDate == null || downloadToDate == null) {
    //     showToast({
    //       label: t("PLEASE_SELECT_DATE_RANGE") || "Please select a valid date range.",
    //       error: true,
    //     });
    //     return;
    //   }

    //   if (!isValidDateRange(customDate.startDate, customDate.endDate)) {
    //     showToast({
    //       label: t("EKYC_MAX_DATE_RANGE_15_DAYS") || "Date range cannot exceed 15 days.",
    //       error: true,
    //     });
    //     return;
    //   }

    //   setShowFilterModal(false);

    //   downloadEkycReportWithData({
    //     data: { consumerList: tableData },
    //     fieldNames: Object.keys(fieldNames),
    //     fileName: `eKYC_${ekycStatus}_Report`,
    //     t,
    //     setLoading: setEkycDownloadLoading,
    //     showToast,
    //   });
    // };
    const canDownloadReport = Digit.UserService.getType()==="employee";

    const handleApplyFilters = async (selectedDate, selectedStatus) => {
      if (!isValidDateRange(selectedDate.startDate, selectedDate.endDate)) {
        showToast({
          label: t("EKYC_MAX_DATE_RANGE_15_DAYS") || "Date range cannot exceed 15 days.",
          error: true,
        });
        return;
      }

      // Update filters and trigger API refetch
      setCustomDate(selectedDate);
      setEkycStatus(selectedStatus);

      setShowFilterModal(false);

      // Download only for the permitted role
      if (!canDownloadReport) return;

      downloadEkycReportWithData({
        data: { consumerList: tableData },
        fieldNames: Object.keys(fieldNames),
        fileName: `eKYC_${selectedStatus}_Report`,
        t,
        setLoading: setEkycDownloadLoading,
        showToast,
      });
    };


    return (
      <div className="ekyc-employee-container dashboard-data">
        <div className="status-panel">
          <div className="status-cards-header">
            <div className="status-card-title">
              <FaChartBar
                size={32}
                color="#fff"
                backgroundColor="#065297"
                style={{
                  paddingInline: "4px",
                  borderRadius: "4px",
                }}
              />

              <h1 className="status-cards-h1">{t("EKYC_DATA_REPORT") || "eKYC Data Report"}</h1>
            </div>

            <div className="report-download relative">
              <button
                className={`download-btn relative ${ekycDownloadLoading ? "disabled" : ""}`}
                disabled={ekycDownloadLoading}
                onClick={() => setShowFilterModal(true)}
              >
                {canDownloadReport?<MdDownloadIcon />:<LuCalendarIcon />}

                {ekycDownloadLoading
                  ? t("DOWNLOADING") || "Downloading"
                  : canDownloadReport
                  ? t("DOWNLOAD_REPORT") || "Download Report"
                  : t("SET_DATE_RANGE") || "Set Date Range"}
              </button>
            </div>
          </div>

          {/* Error state */}
          {isError && <div className="table-error">{t("EKYC_DATA_FETCH_FAILED") || "Failed to fetch eKYC records. Please try again."}</div>}

          {/* eKYC Data Table - Always show columns */}
          <Table
            t={t}
            data={tableData}
            columns={columns}
            totalRecords={filterOptionsData?.totalCount || 0}
            currentPage={0}
            pageSizeLimit={10}
            manualPagination={false}
            isPaginationRequired={true}
            disableSort={false}
            autoSort={false}
            isLoading={isLoading || isFetching}
            showCSVExport={true}
            csvExportFileName="ekyc-data-report"
            csvExportButtonLabel="Export CSV"
            isTableScrollable={true}
          />
        </div>

        {/* Download Filter Modal */}
        {showFilterModal && (
          <EkycFilterModal
            t={t}
            onClose={() => setShowFilterModal(false)}
            onApply={handleApplyFilters}
            customDate={customDate}
            setCustomDate={setCustomDate}
            ekycStatus={ekycStatus}
            setEkycStatus={setEkycStatus}
            canDownloadReport={canDownloadReport}
            showToast={showToast}
            statusOptions={[
              { label: "Submitted", value: "SUBMITTED" },
              { label: "Approved", value: "APPROVED" },
              { label: "Rejected", value: "REJECTED" },
            ]}
          />
        )}

        {/* Toast Notifications */}
        {toast.show && <Toast label={toast.label} error={toast.error} isDleteBtn duration={5000} onClose={hideToast} />}
      </div>
    );
  };

  export default DataReport;