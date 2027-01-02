import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ChoiceChips, Dropdown, EmptyState, Loader, SubmitBar, TextInput } from "@djb25/digit-ui-react-components";
import WSConnection from "./WSConnection";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";

const TENANT_ID = "dl.djb";
const PAGE_SIZE = 10;
const NO_FILTERS = { service: "ALL", status: null, connectionNo: "" };

const getLastChange = ({ auditDetails, connectionExecutionDate }) =>
  Number(auditDetails?.lastModifiedTime) || Number(auditDetails?.createdTime) || Number(connectionExecutionDate) || 0;

/* The latest change first, then the highest number */
const byLatest = (a, b) =>
  getLastChange(b) - getLastChange(a) ||
  String(b.connectionNo || b.applicationNo || "").localeCompare(String(a.connectionNo || a.applicationNo || ""), undefined, { numeric: true });

const MyConnections = () => {
  const { t } = useTranslation();
  const user = Digit.UserService.getUser()?.info;
  const mobileNumber = user?.userName?.match(/^[0-9]{10}$/) ? user.userName : user?.mobileNumber;
  const [filters, setFilters] = useState(NO_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const connectionFilters = { tenantId: TENANT_ID, mobileNumber, searchType: "CONNECTION" };
  const water = Digit.Hooks.ws.useMyApplicationSearch({ filters: connectionFilters }, { filters: connectionFilters });
  const sewerage = Digit.Hooks.ws.useMyApplicationSearch(
    { filters: connectionFilters, BusinessService: "SW" },
    { filters: connectionFilters },
  );
  const properties = Digit.Hooks.pt.usePropertySearch(
    { tenantId: TENANT_ID, filters: { mobileNumber } },
    { filters: { mobileNumber }, enabled: Boolean(mobileNumber) },
  );

  if (water.isLoading || sewerage.isLoading || properties.isLoading) return <Loader type="list" />;

  /* A failed search comes back without its list, not as an error */
  const hasFailed = !water.data?.WaterConnection && !sewerage.data?.SewerageConnections;

  const connections = [
    ...(water.data?.WaterConnection || []).map((connection) => ({ ...connection, service: "WATER" })),
    ...(sewerage.data?.SewerageConnections || []).map((connection) => ({ ...connection, service: "SEWERAGE" })),
  ]
    .map((connection) => ({
      ...connection,
      property: properties.data?.Properties?.find(({ propertyId }) => propertyId === connection.propertyId),
    }))
    .sort(byLatest);

  const services = ["ALL", "WATER", "SEWERAGE"].map((code) => ({
    code,
    name: code === "ALL" ? t("ES_COMMON_ALL") : t(`WS_MY_CONNECTIONS_${code}`),
    count: code === "ALL" ? connections.length : connections.filter(({ service }) => service === code).length,
  }));
  const statuses = [...new Set(connections.map(({ status }) => status).filter(Boolean))].map((code) => ({ code, i18nKey: code.toUpperCase() }));

  const searchedNumber = filters.connectionNo.trim().toLowerCase();
  const shownConnections = connections.filter(
    ({ connectionNo, service, status }) =>
      (filters.service === "ALL" || service === filters.service) &&
      (!filters.status || status === filters.status.code) &&
      (!searchedNumber || connectionNo?.toLowerCase().includes(searchedNumber)),
  );
  const isFiltered = filters.service !== "ALL" || Boolean(filters.status) || Boolean(searchedNumber);

  const changeFilters = (changes) => {
    setFilters((current) => ({ ...current, ...changes }));
    setVisibleCount(PAGE_SIZE);
  };

  const clearButton = (
    <button type="button" className="record-page__clear" onClick={() => changeFilters(NO_FILTERS)}>
      {t("WS_MY_CONNECTIONS_CLEAR", "Clear filters")}
    </button>
  );

  const renderList = () => {
    if (hasFailed)
      return <EmptyState title={t("WS_MY_CONNECTIONS_ERROR", "Your connections could not be loaded. Please try again.")} />;

    if (!connections.length)
      return (
        <EmptyState
          title={t("WS_NO_APP_FOUND_MSG")}
          text={t("CS_EMPTY_CONNECTIONS_HINT", "Your water and sewerage connections will appear here.")}
        >
          <Link to="/digit-ui/citizen/ws/info">
            <SubmitBar label={t("ACTION_TEST_APPLY_NEW_CONNECTION")} />
          </Link>
        </EmptyState>
      );

    if (!shownConnections.length)
      return (
        <EmptyState title={t("WS_NO_APP_FOUND_MSG")} text={t("CS_EMPTY_SEARCH_HINT", "Check the search details and try again.")}>
          {clearButton}
        </EmptyState>
      );

    return (
      <React.Fragment>
        <div className="record-page__list">
          {shownConnections.slice(0, visibleCount).map((connection) => (
            <WSConnection key={`${connection.service}-${connection.id || connection.applicationNo}`} connection={connection} mobileNumber={mobileNumber} />
          ))}
        </div>
        {shownConnections.length > visibleCount && (
          <button type="button" className="record-page__more" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
            {t("WS_MY_CONNECTIONS_MORE", "Show more")}
          </button>
        )}
      </React.Fragment>
    );
  };

  return (
    <div className="record-page">
      <WSInfoLabel t={t} />
      <section className="record-page__head">
        <div>
          <h1 className="record-page__title">{t("WS_MYCONNECTIONS_HEADER")}</h1>
          <p className="record-page__text">{t("WS_HOME_MY_CONNECTIONS_DESC", "See your connections and their details")}</p>
        </div>

        {connections.length > 0 && (
          <div className="record-page__filters">
            <ChoiceChips
              label={t("WS_MYCONNECTIONS_SERVICE")}
              options={services}
              value={filters.service}
              onChange={(service) => changeFilters({ service })}
            />

            <div className="record-page__search">
              {statuses.length > 1 && (
                <Dropdown
                  t={t}
                  option={statuses}
                  optionKey="i18nKey"
                  selected={filters.status}
                  select={(status) => changeFilters({ status })}
                  placeholder={t("WS_MYCONNECTIONS_STATUS")}
                />
              )}
              <TextInput
                name="connectionNo"
                value={filters.connectionNo}
                onChange={(event) => changeFilters({ connectionNo: event.target.value })}
                placeholder={t("WS_MY_CONNECTIONS_SEARCH", "Search by consumer number")}
              />
              {isFiltered && clearButton}
            </div>
          </div>
        )}
      </section>

      <div aria-live="polite">{renderList()}</div>
    </div>
  );
};

export default MyConnections;
