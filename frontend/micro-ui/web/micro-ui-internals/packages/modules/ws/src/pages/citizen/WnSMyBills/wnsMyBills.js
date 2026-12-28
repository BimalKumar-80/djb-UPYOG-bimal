import React, { useEffect, useMemo, useState } from "react";
import { Table, Loader } from "@djb25/digit-ui-react-components";
import PropTypes from "prop-types";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { stringReplaceAll } from "../../../utils/index";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";

const WNSMyBills = ({ actionButtonLabel, onCountChange }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { tenantId: _tenantId } = Digit.Hooks.useQueryParams();
  const queryTenantId = _tenantId || location?.state?.tenantId;
  let tenantId =
    queryTenantId ||
    Digit.SessionStorage.get("CITIZEN.COMMON.HOME.CITY")?.code ||
    Digit.UserService.getUser()?.info?.permanentCity ||
    Digit.UserService.getUser()?.info?.tenantId ||
    Digit.ULBService.getCurrentTenantId();

  if (!tenantId || tenantId === "dl") {
    tenantId = "dl.djb";
  }

  if (!tenantId && !location?.state?.fromSearchResults) {
    navigate(`/digit-ui/user/login`, { replace: true, state: { from: location.pathname } });
  }

  let filters = {};
  const userInfo = Digit.UserService.getUser()?.info || {};
  const mobileNumber = userInfo?.userName?.match(/^[0-9]{10}$/) ? userInfo?.userName : userInfo?.mobileNumber;

  filters = { ...filters, searchType: "CONNECTION", tenantId };

  const params = { tenantId, mobileNumber, ...filters };
  const Waterresult = Digit.Hooks.ws.useMyBillsWaterSearch(
    { tenantId, filters: { ...params }, BusinessService: "WS", t },
    {
      privacy: Digit.Utils.getPrivacyObject(),
    },
  );
  const Sewarageresult = Digit.Hooks.ws.useMyBillsSewarageSearch(
    { tenantId, filters: { ...params }, BusinessService: "SW", t },
    {
      privacy: Digit.Utils.getPrivacyObject(),
    },
  );

  const [pageOffset, setPageOffset] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const isDataLoading = Waterresult?.isLoading || Sewarageresult?.isLoading || Waterresult == undefined || Sewarageresult == undefined;

  const onSubmit = (data) => {
    navigate(
      `/digit-ui/citizen/payment/my-bills/${data?.ConsumerNumber.split("/")[0]}/${stringReplaceAll(
        data?.ConsumerNumber,
        "/",
        "+",
      )}?workflow=WNS&tenantId=${tenantId}&ConsumerName=${data?.ConsumerName}`,
    );
  };

  let searchResults = (!isDataLoading ? (Waterresult || []).concat(Sewarageresult || []) : []) || [];
  // Keep all valid bill records. Do not filter out bills where AmountDue is "0"
  searchResults = searchResults?.filter((ob) => ob?.ConsumerNumber && ob?.hasBill !== false);

  useEffect(() => {
    if (!isDataLoading && typeof onCountChange === "function") {
      onCountChange(searchResults?.length || 0);
    }
    return () => {
      if (typeof onCountChange === "function") {
        onCountChange(null);
      }
    };
  }, [isDataLoading, searchResults?.length, onCountChange]);

  const GetCell = (value) => <span className="cell-text">{value}</span>;

  const columns = useMemo(
    () => [
      {
        Header: t("WNS_MYCONNECTIONS_CONSUMER_NO"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(row.original?.ConsumerNumber || t("CS_NA")),
      },
      {
        Header: t("WNS_CONSUMER_NAME_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(row.original?.ConsumerName || t("CS_NA")),
      },
      {
        Header: t("WNS_MYCONNECTIONS_SERVICE"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(row.original?.ServiceName || t("CS_NA")),
      },
      {
        Header: t("WNS_BILLING_PERIOD"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(row.original?.BillingPeriod || t("CS_NA")),
      },
      {
        Header: t("WNS_MYCONNECTION_ADDRESS"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(row.original?.Address || t("CS_NA")),
      },
      {
        Header: t("WNS_VIEW_BILL_DUE_DATE_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(row.original?.DueDate || t("CS_NA")),
      },
      {
        Header: t("WNS_COMMON_TABLE_COL_AMT_DUE_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const amount = row.original?.AmountDue;
          return GetCell(amount !== undefined && amount !== null && amount !== "" ? `₹ ${amount}` : t("CS_NA"));
        },
      },
      {
        Header: t("ACTION"),
        disableSortBy: true,
        Cell: ({ row }) => (
          <button
            type="button"
            onClick={() => onSubmit(row.original)}
            style={{
              background: "#0B4B66",
              color: "#FFFFFF",
              border: "none",
              borderRadius: "4px",
              padding: "6px 12px",
              fontSize: "12px",
              fontWeight: "600",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {t(actionButtonLabel || "WS_VIEW_DETAILS_AND_PAY")}
          </button>
        ),
      },
    ],
    [t, actionButtonLabel, tenantId],
  );

  if (isDataLoading) {
    return <Loader />;
  }

  const paginatedData = searchResults.slice(pageOffset, pageOffset + pageSize);

  return (
    <div style={{ marginTop: "16px" }}>
      <WSInfoLabel t={t} />
      <div>
        {searchResults?.length > 0 ? (
          <Table
            t={t}
            data={paginatedData}
            totalRecords={searchResults.length}
            columns={columns}
            onPageSizeChange={(e) => {
              setPageSize(Number(e.target.value));
              setPageOffset(0);
            }}
            currentPage={Math.floor(pageOffset / pageSize)}
            onNextPage={() => setPageOffset(pageOffset + pageSize)}
            onPrevPage={() => setPageOffset(Math.max(0, pageOffset - pageSize))}
            pageSizeLimit={pageSize}
            disableSort={true}
            autoSort={false}
          />
        ) : (
          <p style={{ paddingLeft: "16px" }}>{t("CS_BILLS_TEXT_NO_BILLS_FOUND")}</p>
        )}
      </div>
    </div>
  );
};

WNSMyBills.propTypes = {
  template: PropTypes.any,
  header: PropTypes.string,
  actionButtonLabel: PropTypes.string,
};

WNSMyBills.defaultProps = {
  template: [],
  header: null,
  actionButtonLabel: null,
};

export default WNSMyBills;
