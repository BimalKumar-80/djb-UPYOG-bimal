import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChoiceChips, Dropdown, EmptyState, Loader, SubmitBar, TextInput } from "@djb25/digit-ui-react-components";
import WTApplication from "./wt-application";
import { APPLICATION_PATH } from "../../../utils";

const PAGE_SIZE = 10;
const NO_FILTERS = { bookingNo: "", status: null };

const BOOKING_STATUSES = [
  { code: "BOOKING_CREATED", i18nKey: "WT_BOOKING_CREATED" },
  { code: "APPROVED", i18nKey: "WT_BOOKING_APPROVED" },
  { code: "ASSIGN_VENDOR", i18nKey: "WT_ASSIGN_VENDOR" },
  { code: "TANKER_DELIVERED", i18nKey: "WT_TANKER_DELIVERED" },
  { code: "REJECT", i18nKey: "WT_BOOKING_REJECTED" },
];

const TREE_PRUNING_STATUSES = [
  "BOOKING_CREATED",
  "PENDING_FOR_APPROVAL",
  "PAYMENT_PENDING",
  "TEAM_ASSIGNMENT_FOR_VERIFICATION",
  "TEAM_ASSIGNMENT_FOR_EXECUTION",
  "TREE_PRUNING_SERVICE_COMPLETED",
].map((code) => ({ code, i18nKey: `TP_${code}` }));

/**
 * The bookings of the signed-in citizen for one service at a time: water tanker, mobile toilet or tree pruning.
 * The newest booking is first. A search by booking number or status goes to the service, so it covers every booking.
 */
export const WTMyApplications = () => {
  const { t } = useTranslation();
  const tenantId = Digit.ULBService.getCitizenCurrentTenant(true) || Digit.ULBService.getCurrentTenantId();
  const mobileNumber = Digit.UserService.getUser()?.info?.mobileNumber;

  const [service, setService] = useState("watertanker");
  const [typed, setTyped] = useState(NO_FILTERS);
  const [searched, setSearched] = useState(NO_FILTERS);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const filters = {
    limit: String(limit),
    offset: "0",
    sortBy: "createdTime",
    sortOrder: "DESC",
    tenantId,
    MobileNumber: mobileNumber,
    bookingNo: searched.bookingNo.trim() || undefined,
    status: searched.status?.code,
  };

  const searches = {
    watertanker: Digit.Hooks.wt.useTankerSearchAPI({ filters }, { enabled: service === "watertanker" }),
    mobileToilet: Digit.Hooks.wt.useMobileToiletSearchAPI({ filters }, { enabled: service === "mobileToilet" }),
    treePruning: Digit.Hooks.wt.useTreePruningSearchAPI({ filters }, { enabled: service === "treePruning" }),
  };
  const { data, isLoading } = searches[service];
  const answer = data?.waterTankerBookingDetail || data?.mobileToiletBookingDetails || data?.treePruningBookingDetails;
  const bookings = answer || [];
  const isFiltered = Boolean(searched.bookingNo.trim() || searched.status);

  const search = (changes) => {
    const next = { ...typed, ...changes };
    setTyped(next);
    setSearched(next);
    setLimit(PAGE_SIZE);
  };

  const services = [
    { code: "watertanker", name: t("WATER_TANKER") },
    { code: "mobileToilet", name: t("MOBILE_TOILET") },
    { code: "treePruning", name: t("TREE_PRUNING") },
  ];

  const newRequestButton = (
    <Link to={`${APPLICATION_PATH}/citizen/wt/request-service/service-type`}>
      <SubmitBar label={t("NEW_REQUEST")} />
    </Link>
  );

  const clearButton = (
    <button type="button" className="record-page__clear" onClick={() => search(NO_FILTERS)}>
      {t("WT_CLEAR_FILTERS", "Clear filters")}
    </button>
  );

  const renderList = () => {
    if (isLoading) return <Loader type="list" />;

    if (!answer) return <EmptyState title={t("WT_BOOKINGS_ERROR", "Your bookings could not be loaded. Please try again.")} />;

    if (!bookings.length)
      return isFiltered ? (
        <EmptyState title={t("NO_APPLICATION_FOUND_MSG")} text={t("CS_EMPTY_SEARCH_HINT", "Check the search details and try again.")}>
          {clearButton}
        </EmptyState>
      ) : (
        <EmptyState title={t("NO_APPLICATION_FOUND_MSG")} text={t("CS_EMPTY_BOOKINGS_HINT", "Bookings you make will appear here.")}>
          {newRequestButton}
        </EmptyState>
      );

    return (
      <React.Fragment>
        <div className="record-page__list">
          {bookings.map((booking) => (
            <WTApplication key={booking.bookingNo} application={booking} tenantId={tenantId} />
          ))}
        </div>
        {(data.totalCount ?? data.count ?? 0) > bookings.length && (
          <button type="button" className="record-page__more" onClick={() => setLimit(limit + PAGE_SIZE)}>
            {t("WT_SHOW_MORE", "Show more")}
          </button>
        )}
      </React.Fragment>
    );
  };

  return (
    <div className="record-page">
      <section className="record-page__head">
        <div className="record-page__row">
          <div>
            <h1 className="record-page__title">{t("MY_BOOKINGS")}</h1>
            <p className="record-page__text">{t("WT_HOME_STATUS_DESC", "Track the requests you made")}</p>
          </div>
          {bookings.length > 0 && newRequestButton}
        </div>

        <div className="record-page__filters">
          <ChoiceChips
            label={t("SERVICE_TYPE")}
            options={services}
            value={service}
            onChange={(code) => {
              setService(code);
              search(NO_FILTERS);
            }}
          />

          <form
            className="record-page__search"
            onSubmit={(event) => {
              event.preventDefault();
              search({});
            }}
          >
            <Dropdown
              t={t}
              option={service === "treePruning" ? TREE_PRUNING_STATUSES : BOOKING_STATUSES}
              optionKey="i18nKey"
              selected={typed.status}
              select={(status) => search({ status })}
              placeholder={t("PT_COMMON_TABLE_COL_STATUS_LABEL")}
            />
            <TextInput
              name="bookingNo"
              value={typed.bookingNo}
              onChange={(event) => setTyped({ ...typed, bookingNo: event.target.value })}
              placeholder={t("BOOKING_NO")}
            />
            <SubmitBar label={t("ES_COMMON_SEARCH")} submit />
            {isFiltered && clearButton}
          </form>
        </div>
      </section>

      <div aria-live="polite">{renderList()}</div>
    </div>
  );
};
