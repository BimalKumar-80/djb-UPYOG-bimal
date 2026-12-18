import React, { useState } from "react";
import { DateRange, Modal, CloseSvg } from "@djb25/digit-ui-react-components";
import { differenceInCalendarDays, startOfDay } from "date-fns";

const MAX_DATE_RANGE = 15;

const EkycFilterModal = ({
  t,
  onApply,
  onClose,
  customDate,
  setCustomDate,
  ekycStatus,
  setEkycStatus,
  statusOptions,
  canDownloadReport,
  showToast,
}) => {
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [dateError, setDateError] = useState("");
  const [dateRangeKey, setDateRangeKey] = useState(0);

  const ekycStatusOptions = [
    { label: "All", value: "ALL" },
    { label: "Submitted", value: "SUBMITTED" },
    // { label: "Approved", value: "APPROVED" },
    { label: "In Progress", value: "IN_PROGRESS" },
    // { label: "Rejected", value: "REJECTED" },
    { label: "Revisit", value: "REVISIT" },
  ];

  const displayStatusOptions = statusOptions ?? ekycStatusOptions;

  // Validate selected date range (inclusive)
  const isValidDateRange = (range) => {
    const { startDate, endDate } = range || {};

    if (!startDate || !endDate) return false;

    const start = startOfDay(new Date(startDate));
    const end = startOfDay(new Date(endDate));

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start > end
    ) {
      return false;
    }

    const difference = differenceInCalendarDays(end, start) + 1;

    return difference <= MAX_DATE_RANGE;
  };

  // Handle date selection
  const handleDateChange = (data) => {
    const selectedRange = data?.range;

    if (!selectedRange) return;

    if (!isValidDateRange(selectedRange)) {
      showToast({
        label: t("EKYC_MAX_DATE_RANGE_15_DAYS") || "Date range cannot exceed 15 days.",
        error: true,
      });

      setDateRangeKey((prev) => prev + 1);
      return;
    }

    setDateError("");
    setCustomDate(selectedRange);
  };

  // Show Download button only for a valid date range
  const isDownloadAllowed = isValidDateRange(customDate);

  // Handle download
  const handleApply = () => {
    if (!isValidDateRange(customDate)) {
      showToast({
        label: t("PLEASE_SELECT_DATE_RANGE") || "Please select a valid date range.",
        error: true,
      });
      return;
    }

    onApply(customDate, ekycStatus);
  };

  return (
    <div className={`ekyc-report-filter ${isDatePickerOpen ? "ekyc-report-filter-date-open" : ""}`}>
      <Modal
        headerBarMain="Download eKYC Report"
        headerBarEnd={
          <button type="button" onClick={onClose} aria-label="Close" className="ekyc-filter-modal-close">
            <CloseSvg height="24" width="24" />
          </button>
        }
        actionSaveLabel={isDownloadAllowed ? (canDownloadReport ? t("DOWNLOAD_REPORT") || "Download Report" : t("APPLY") || "Apply") : ""}
        actionSaveOnSubmit={handleApply}
        actionCancelLabel="Cancel"
        actionCancelOnSubmit={onClose}
        width="fitContent"
      >
        <div className="ekyc-filter-modal">
          {/* eKYC Status */}
          <section className="ekyc-filter-modal-section">
            <div className="ekyc-filter-modal-section-header">
              <span className="ekyc-filter-modal-label">eKYC Status</span>

              <span className="ekyc-filter-modal-hint">Select one</span>
            </div>

            <div className="ekyc-filter-modal-options">
              {displayStatusOptions.map((option) => {
                const selected = ekycStatus === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setEkycStatus(option.value)}
                    className={selected ? "ekyc-filter-modal-option ekyc-filter-modal-option-selected" : "ekyc-filter-modal-option"}
                    aria-pressed={selected}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Divider */}
          <div className="ekyc-filter-modal-divider" />

          {/* Date Range */}
          <section className="ekyc-filter-modal-section">
            <div className="ekyc-filter-modal-section-header">
              <span className="ekyc-filter-modal-label">Date Range</span>

              {MAX_DATE_RANGE && <span className="ekyc-filter-modal-hint">Maximum {MAX_DATE_RANGE} days</span>}
            </div>

            <DateRange key={dateRangeKey} values={customDate} t={t} hideLabel onFilterChange={handleDateChange} onOpenChange={setIsDatePickerOpen} />

            {/* Date Validation */}
            {dateError && <div className="ekyc-date-error">{dateError}</div>}
          </section>
        </div>
      </Modal>
    </div>
  );
};

export default EkycFilterModal;