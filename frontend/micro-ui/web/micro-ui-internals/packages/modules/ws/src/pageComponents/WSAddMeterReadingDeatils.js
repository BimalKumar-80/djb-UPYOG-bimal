import React, { useState } from "react";
import { Table, Loader, SearchField, TextInput, SearchForm, SubmitBar, Dropdown } from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useQuery } from "react-query";

const WSAddMeterReadingDeatils = () => {
  const { t } = useTranslation();
  const tenantId = Digit.ULBService.getCurrentTenantId();

  const allOption = React.useMemo(() => ({ code: "", name: t("ES_COMMON_ALL", "All") }), [t]);
  const categoryOptions = React.useMemo(
    () => [
      { code: "", name: t("ES_COMMON_ALL", "All") },
      { code: "CAT_I", name: "CAT_I" },
      { code: "CAT_II", name: "CAT_II" },
    ],
    [t]
  );

  const [connectionNo, setConnectionNo] = useState("");
  const [meterNumber, setMeterNumber] = useState("");
  const [consumerName, setConsumerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [category, setCategory] = useState(allOption);
  const [filters, setFilters] = useState({
    offset: 0,
    limit: 10,
  });

  const { isLoading, data } = Digit.Hooks.ws.useWSMeterAccountSearch({
    tenantId,
    filters,
  });

  const onSubmit = (e) => {
    if (e) e.preventDefault();
    const newFilters = { offset: 0, limit: filters.limit };
    if (connectionNo?.trim()) newFilters.connectionNo = connectionNo.trim();
    if (meterNumber?.trim()) newFilters.meterNumber = meterNumber.trim();
    if (consumerName?.trim()) newFilters.consumerName = consumerName.trim();
    if (mobileNumber?.trim()) newFilters.mobileNumber = mobileNumber.trim();
    if (category?.code) newFilters.categoryCode = category.code;
    setFilters(newFilters);
  };

  const clearSearch = () => {
    setConnectionNo("");
    setMeterNumber("");
    setConsumerName("");
    setMobileNumber("");
    setCategory(allOption);
    setFilters({ offset: 0, limit: 10 });
  };

  const onPageSizeChange = (e) => {
    setFilters((prev) => ({
      ...prev,
      limit: Number(e.target.value),
      offset: 0,
    }));
  };

  const nextPage = () => {
    setFilters((prev) => ({
      ...prev,
      offset: prev.offset + prev.limit,
    }));
  };

  const previousPage = () => {
    setFilters((prev) => ({
      ...prev,
      offset: Math.max(0, prev.offset - prev.limit),
    }));
  };

  const rows = data?.rows || [];
  const totalRecords = data?.totalCount ?? rows.length;

  const connNosKey = rows
    .map((r) => r?.connectionNo)
    .filter(Boolean)
    .join(",");
  const { isLoading: isBillsLoading, data: billsMap = {} } = useQuery(
    ["WS_METER_ACCOUNT_FETCH_BILLS", tenantId, connNosKey],
    async () => {
      const map = {};
      await Promise.all(
        rows.map(async (r) => {
          const connNo = r?.connectionNo;
          if (!connNo) return;
          const rowTenant = r?.tenantId || tenantId;
          try {
            const res = await Digit.PaymentService.fetchBill(rowTenant, {
              consumerCode: connNo,
              businessService: "WS",
            });
            if (res?.Bill?.length > 0) {
              map[connNo] = res.Bill[0];
            }
          } catch (err) {
            // ignore individual connection bill fetch errors
          }
        })
      );
      return map;
    },
    {
      enabled: rows.length > 0,
    }
  );

  const columns = React.useMemo(
    () => [
      {
        Header: t("WS_CONNECTION_NO_LABEL"),
        accessor: "connectionNo",
        Cell: ({ row }) => {
          const connNo = row.original?.connectionNo;
          if (!connNo) return "NA";
          return (
            <Link
              to={{
                pathname: `/digit-ui/employee/ws/consumption-details`,
                search: `?applicationNo=${encodeURIComponent(connNo)}&tenantId=${encodeURIComponent(
                  tenantId
                )}&service=WATER&from=WS_ADD_METER_READING_DETAILS`,
                state: { accountData: row.original },
              }}
              style={{ color: "#667eea", textDecoration: "none", fontWeight: 500 }}
            >
              {connNo}
            </Link>
          );
        },
      },
      {
        Header: t("WS_CONSUMER_NAME_LABEL"),
        accessor: "consumerName",
        Cell: ({ row }) => row.original?.consumerName || "NA",
      },
      {
        Header: t("WS_MOBILE_NUMBER_LABEL"),
        accessor: "mobileNumber",
        Cell: ({ row }) => row.original?.mobileNumber || "NA",
      },
      {
        Header: t("WS_METER_NUMBER_LABEL"),
        accessor: "meterNumber",
        Cell: ({ row }) => row.original?.meterNumber || "NA",
      },
      {
        Header: t("WS_CATEGORY_LABEL"),
        accessor: "categoryCode",
        Cell: ({ row }) => row.original?.categoryCode || "NA",
      },
      {
        Header: t("WS_ZONE_LOCATION_LABEL"),
        accessor: "zoneLocation",
        Cell: ({ row }) => row.original?.zoneLocation || "NA",
      },
      {
        Header: t("WS_METER_INSTALLATION_DATE_LABEL"),
        accessor: "meterInstallationDate",
        Cell: ({ row }) => (row.original?.meterInstallationDate ? Digit.DateUtils.ConvertTimestampToDate(row.original.meterInstallationDate) : "NA"),
      },
      {
        Header: t("WS_STATUS_LABEL"),
        accessor: "accountStatus",
        Cell: ({ row }) => row.original?.accountStatus || row.original?.status || "NA",
      },
      {
        Header: t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL"),
        accessor: "totalAmount",
        Cell: ({ row }) => {
          if (isBillsLoading) return "...";
          const bill = billsMap?.[row.original?.connectionNo];
          const amt = bill?.totalAmount;
          return amt !== undefined && amt !== null ? `₹ ${amt}` : "₹ 0";
        },
      },
      {
        Header: t("CS_COMMON_ACTIONS"),
        accessor: "action",
        Cell: ({ row }) => {
          const connNo = row.original?.connectionNo;
          const rowTenant = row.original?.tenantId || tenantId;
          const bill = billsMap?.[connNo];
          const dueAmount = Number(bill?.totalAmount || 0);
          if (isBillsLoading) return "...";
          if (!connNo || dueAmount <= 0) {
            return <span style={{ color: "#6b7280" }}>{t("WS_NO_DUES")}</span>;
          }
          return (
            <Link
              to={{
                pathname: `/digit-ui/employee/payment/collect/WS/${encodeURIComponent(connNo)}/${rowTenant}`,
                search: `?tenantId=${encodeURIComponent(rowTenant)}&workflow=WS&ISWSCON`,
              }}
              style={{
                display: "inline-block",
                padding: "6px 14px",
                backgroundColor: "#0b4b6f",
                color: "#ffffff",
                borderRadius: "4px",
                textDecoration: "none",
                fontWeight: 600,
                fontSize: "13px",
                whiteSpace: "nowrap",
              }}
            >
              {t("WS_COMMON_COLLECT_LABEL")}
            </Link>
          );
        },
      },
    ],
    [t, billsMap, isBillsLoading, tenantId]
  );

  return (
    <React.Fragment>
      <SearchForm onSubmit={onSubmit} handleSubmit={(fn) => fn} style={{ display: "block", width: "100%", padding: "0px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
            gap: "16px 24px",
            width: "100%",
          }}
        >
          <SearchField style={{ width: "100%", marginBottom: 0 }}>
            <label>{t("WS_CONNECTION_NO_LABEL")}</label>
            <TextInput
              name="connectionNo"
              value={connectionNo}
              placeholder={t("WS_ENTER_CONNECTION_NUMBER")}
              onChange={(e) => setConnectionNo(e.target.value)}
            />
          </SearchField>

          <SearchField style={{ width: "100%", marginBottom: 0 }}>
            <label>{t("WS_METER_NUMBER_LABEL")}</label>
            <TextInput
              name="meterNumber"
              value={meterNumber}
              placeholder={t("WS_ENTER_METER_NUMBER")}
              onChange={(e) => setMeterNumber(e.target.value)}
            />
          </SearchField>

          <SearchField style={{ width: "100%", marginBottom: 0 }}>
            <label>{t("WS_CONSUMER_NAME_LABEL")}</label>
            <TextInput
              name="consumerName"
              value={consumerName}
              placeholder={t("WS_ENTER_CONSUMER_NAME")}
              onChange={(e) => setConsumerName(e.target.value)}
            />
          </SearchField>

          <SearchField style={{ width: "100%", marginBottom: 0 }}>
            <label>{t("WS_MOBILE_NUMBER_LABEL")}</label>
            <TextInput
              name="mobileNumber"
              value={mobileNumber}
              placeholder={t("WS_ENTER_MOBILE_NUMBER")}
              onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
            />
          </SearchField>

          <SearchField style={{ width: "100%", marginBottom: 0 }}>
            <label>{t("WS_CATEGORY_LABEL")}</label>
            <Dropdown
              t={t}
              option={categoryOptions}
              optionKey="name"
              selected={category}
              select={(val) => setCategory(val)}
              placeholder={t("ES_COMMON_ALL")}
            />
          </SearchField>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "12px",
            marginTop: "20px",
            width: "100%",
            flexWrap: "wrap",
          }}
        >
          <SubmitBar label={t("ES_COMMON_SEARCH")} submit={true} className="submit-bar generic-button" />
          <button type="button" className="clear-search generic-button" onClick={clearSearch}>
            {t("ES_COMMON_CLEAR_SEARCH")}
          </button>
        </div>
      </SearchForm>

      {isLoading ? (
        <Loader />
      ) : (
        <Table
          t={t}
          data={rows}
          totalRecords={totalRecords}
          isLoading={isLoading}
          isPaginationRequired={true}
          manualPagination={true}
          currentPage={Math.floor(filters.offset / filters.limit)}
          pageSizeLimit={filters.limit}
          onNextPage={nextPage}
          onPrevPage={previousPage}
          onPageSizeChange={onPageSizeChange}
          csvExportData={rows}
          columns={columns}
        />
      )}
    </React.Fragment>
  );
};

export default WSAddMeterReadingDeatils;
