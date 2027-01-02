import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CardLabel, Dropdown, Header, Loader, SubmitBar, TextInput } from "@djb25/digit-ui-react-components";
import BillCard from "./BillCard";

const PAGE_SIZE = 10;
const EMPTY_FORM = { service: null, billNo: "", consumerCode: "" };

const Message = ({ title, text }) => (
  <div className="bill-search__message" role="status">
    <p className="bill-search__message-title">{title}</p>
    {text && <p>{text}</p>}
  </div>
);

/* One form for the whole search. The mobile number is always the one of the signed-in citizen */
const SearchBill = () => {
  const { t } = useTranslation();
  const user = Digit.UserService.getUser()?.info;
  /* Bills belong to a city, never to the state itself */
  const cities = (Digit.Hooks.useTenantsBills() || []).filter(({ code }) => code !== Digit.ULBService.getStateId());
  const [form, setForm] = useState(EMPTY_FORM);
  const [city, setCity] = useState(null);
  const [filters, setFilters] = useState(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  /* With a single city there is nothing to choose */
  const selectedCity = city || (cities.length === 1 ? cities[0] : null);

  const { isLoading: servicesLoading, data: mdms } = Digit.Hooks.useCommonMDMS(user?.tenantId, "BillingService", "BillsGenieKey");
  const services = useMemo(
    () =>
      (mdms?.BillingService?.BusinessService || [])
        .filter(({ billGineiURL, isActive }) => billGineiURL && isActive !== false)
        .map(({ code, billGineiURL }) => ({
          code,
          url: billGineiURL,
          name: Digit.Utils.locale.getTransformedLocale(`BILLINGSERVICE_BUSINESSSERVICE_${code}`),
        })),
    [mdms],
  );

  const { isLoading, error, data, revalidate } = Digit.Hooks.useBillSearch({ filters: filters || {} });
  const bills = data?.Bills || [];

  const setField = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  const onSearch = (event) => {
    event.preventDefault();
    const next = {
      tenantId: selectedCity.code,
      businesService: form.service.code,
      url: form.service.url,
      mobileNumber: user?.mobileNumber,
      ...(form.billNo.trim() && { billNo: form.billNo.trim() }),
      ...(form.consumerCode.trim() && { consumerCode: form.consumerCode.trim() }),
    };
    setVisibleCount(PAGE_SIZE);
    if (JSON.stringify(next) === JSON.stringify(filters)) revalidate();
    else setFilters(next);
  };

  const onReset = () => {
    setForm(EMPTY_FORM);
    setCity(null);
    setFilters(null);
  };

  const renderResult = () => {
    if (!filters) return null;
    if (isLoading) return <Loader />;
    if (error) return <Message title={t("ABG_CITIZEN_SEARCH_ERROR", "Bills could not be loaded. Please try again.")} />;
    if (!bills.length)
      return (
        <Message
          title={t("ABG_CITIZEN_NO_BILLS", "No bills found")}
          text={t("ABG_CITIZEN_NO_BILLS_HINT", "Check the service, bill number and consumer ID, then search again.")}
        />
      );
    return (
      <React.Fragment>
        <h2 className="bill-search__count">{t("ABG_CITIZEN_BILLS_FOUND", { defaultValue: "Bills found: {TOTAL}", TOTAL: bills.length })}</h2>
        <div className="bill-search__list">
          {bills.slice(0, visibleCount).map((bill) => (
            <BillCard key={bill.id || bill.billNumber} bill={bill} />
          ))}
        </div>
        {bills.length > visibleCount && (
          <button type="button" className="bill-search__more" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
            {t("ABG_CITIZEN_SHOW_MORE", "Show more")}
          </button>
        )}
      </React.Fragment>
    );
  };

  if (servicesLoading) return <Loader />;

  return (
    <div className="bill-search">
      <form className="bill-search__form" onSubmit={onSearch}>
        <Header>{t("ABG_SEARCH_BILL_COMMON_HEADER")}</Header>
        <p className="bill-search__hint">
          {t("ABG_CITIZEN_SEARCH_HINT", "Choose a service to see your bills. Bill number and consumer ID are optional.")}
        </p>
        <div className="bill-search__fields">
          {cities.length > 1 && (
            <div>
              <CardLabel>{`${t("LABEL_FOR_ULB")} *`}</CardLabel>
              <Dropdown t={t} option={cities} optionKey="i18nKey" selected={selectedCity} select={setCity} />
            </div>
          )}
          <div>
            <CardLabel>{`${t("ABG_SERVICE_CATEGORY_LABEL")} *`}</CardLabel>
            <Dropdown
              t={t}
              option={services}
              optionKey="name"
              selected={form.service}
              select={(service) => setField("service", service)}
              placeholder={t("ABG_CITIZEN_SELECT_SERVICE", "Select a service")}
            />
          </div>
          <div>
            <CardLabel>{t("ABG_BILL_NUMBER_LABEL")}</CardLabel>
            <TextInput name="billNo" value={form.billNo} onChange={(e) => setField("billNo", e.target.value)} />
          </div>
          <div>
            <CardLabel>{t("ABG_CONSUMER_ID_LABEL")}</CardLabel>
            <TextInput name="consumerCode" value={form.consumerCode} onChange={(e) => setField("consumerCode", e.target.value)} />
          </div>
        </div>
        <div className="bill-search__footer">
          <p className="bill-search__note">
            {t("ABG_CITIZEN_SEARCH_MOBILE_NOTE", {
              defaultValue: "Only bills linked to your mobile number {MOBILE} are shown.",
              MOBILE: user?.mobileNumber,
            })}
          </p>
          <div className="bill-search__actions">
            <button type="button" className="bill-search__reset" onClick={onReset}>
              {t("ABG_RESET_BUTTON")}
            </button>
            <SubmitBar label={t("ABG_SEARCH_BUTTON")} submit disabled={!form.service || !selectedCity} />
          </div>
        </div>
      </form>
      <div className="bill-search__result" aria-live="polite">
        {renderResult()}
      </div>
    </div>
  );
};

export default SearchBill;
