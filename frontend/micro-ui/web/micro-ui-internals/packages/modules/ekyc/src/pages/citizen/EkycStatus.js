import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useHistory } from "react-router-dom";
import {
  Card,
  Loader,
  StatusTable,
  Row,
  SubmitBar,
  ActionBar,
} from "@djb25/digit-ui-react-components";

const EkycStatus = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const history = useHistory();

  const [kNumber, setKNumber] = useState(id || "");
  const [searchQuery, setSearchQuery] = useState(id || "");
  const [errorMsg, setErrorMsg] = useState("");

  const tenantId = Digit.ULBService.getCurrentTenantId();

  const { data, isLoading } = Digit.Hooks.ekyc.useEkycSearchReview(
    {
      kno: searchQuery.trim(),
      fetchType: "REVIEW",
    },
    tenantId,
    {
      enabled: !!searchQuery.trim(),
      retry: false,
      onError: (err) => {
        setErrorMsg(
          err?.message ||
            t("EKYC_STATUS_NOT_FOUND", "eKYC Application not found.")
        );
      },
    }
  );

  const handleSearch = (e) => {
    e.preventDefault();

    const value = kNumber.trim();

    if (!value) {
      setSearchQuery("");
      setErrorMsg(
        t("EKYC_PLEASE_ENTER_KNO", "Please enter a valid K-Number.")
      );
      return;
    }

    setErrorMsg("");
    setSearchQuery(value);
  };

  const handleReset = () => {
    setKNumber("");
    setSearchQuery("");
    setErrorMsg("");
  };

  const newData = data?.applicationReviewInfo?.newData;
  const naText = t("CS_NA", "N/A");

  const details = newData && {
    kno: newData.kno || naText,
    consumerName:
      [newData.firstName, newData.middleName, newData.lastName]
        .filter(Boolean)
        .join(" ") || naText,
    phoneNumber: newData.mobileNo || naText,
    connectionType: newData.connectionCategory || naText,
    status: newData.ekycStatus || naText,
  };

  return (
    <div className="employee-form-section-wrapper">
      <div className="inbox-container" style={{ width: "100%" }}>
        <div className="employee-form-content">
          <form
            className="search-form-wrapper search-complaint-container"
            onSubmit={handleSearch}
          >
            <div className="formcomposer-section-grid">
              <span className="mobile-input">
                <h4 className="h4 flex-roww flex-gap-2">
                  {t("EKYC_K_NUMBER_LABEL", "K. Number")}
                </h4>

                <div className="text-input">
                  <input
                    type="text"
                    className="employee-card-input focus-visible"
                    autoComplete="off"
                    value={kNumber}
                    onChange={(e) => {
                      setKNumber(e.target.value);
                      setErrorMsg("");
                    }}
                  />
                </div>
              </span>
            </div>

            <div className="formcomposer-section-button">
              <div
                className="generic-button clear-search"
                onClick={handleReset}
              >
                <p>{t("CS_COMMON_CLEAR_SEARCH", "CLEAR SEARCH")}</p>
              </div>

              <button className="submit-bar generic-button" type="submit">
                <header>{t("CS_COMMON_SEARCH", "Search")}</header>
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="ekyc-status-error-msg">{errorMsg}</div>
          )}

          {isLoading ? (
            <Loader />
          ) : details ? (
            <Card className="ekyc-status-results-card">
              <div className="ekyc-status-card-header">
                <div>
                  <h3>{t("EKYC_CONNECTION_SUMMARY", "Connection Summary")}</h3>
                  <p>Application details and verification status</p>
                </div>

                <span
                  className={`ekyc-status-badge ${details.status
                    .toLowerCase()
                    .replace(/\s+/g, "_")}`}
                >
                  {details.status}
                </span>
              </div>

              <div className="ekyc-status-table-wrapper">
                <StatusTable>
                  <Row label={t("EKYC_K_NUMBER", "K-Number")} text={details.kno} />
                  <Row
                    label={t("EKYC_CONSUMER_NAME", "Consumer Name")}
                    text={details.consumerName}
                  />
                  <Row
                    label={t("EKYC_MOBILE_NO", "Mobile Number")}
                    text={details.phoneNumber}
                  />
                  <Row
                    label={t("EKYC_CONNECTION_TYPE", "Connection Type")}
                    text={details.connectionType}
                  />
                  <Row
                    label={t("EKYC_STATUS", "Status")}
                    text={details.status}
                  />
                </StatusTable>
              </div>
            </Card>
          ) : (
            searchQuery.trim() &&
            !errorMsg && (
              <div className="employeeCard margin-unset text-align-center">
                {t("CS_NO_APPLICATIONS_FOUND", "No Applications found")}
              </div>
            )
          )}

          {details?.kno && (
            <ActionBar>
              <SubmitBar
                label={t("EKYC_VIEW_APPLICATION", "View Application")}
                onSubmit={() =>
                  history.push(
                    `/digit-ui/citizen/ekyc/review/${details.kno}`
                  )
                }
              />
            </ActionBar>
          )}
        </div>
      </div>
    </div>
  );
};

export default EkycStatus;