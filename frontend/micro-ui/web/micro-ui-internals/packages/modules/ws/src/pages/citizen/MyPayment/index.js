import { Loader, Table } from "@djb25/digit-ui-react-components";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import WSInfoLabel from "../../../pageComponents/WSInfoLabel";
import { convertEpochToDate, DownloadReceipt } from "../../../utils/index";

const WSMyPayments = ({ onCountChange }) => {
  const { t } = useTranslation();
  const user = Digit.UserService.getUser();
  const tenantId = "dl.djb";
  let filter = window.location.href.split("/").pop();
  let t1;
  let off;
  if (!isNaN(parseInt(filter))) {
    off = filter;
    t1 = parseInt(filter) + 50;
  } else {
    t1 = 4;
  }

  const userMobileNumber = user?.info?.userName?.match(/^[0-9]{10}$/) ? user?.info?.userName : user?.info?.mobileNumber;

  let filter1 = !isNaN(parseInt(filter))
    ? { tenantId: tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION" }
    : { tenantId: tenantId, mobileNumber: userMobileNumber, searchType: "CONNECTION" };

  const { isLoading, isError, error, data } = Digit.Hooks.ws.useMyApplicationSearch({ filters: filter1 }, { filters: filter1 });

  const {
    isLoading: isSWLoading,
    isError: isSWError,
    error: SWerror,
    data: SWdata,
  } = Digit.Hooks.ws.useMyApplicationSearch({ filters: filter1, BusinessService: "SW" }, { filters: filter1 });
  let totalApaplications = data?.WaterConnection?.concat(SWdata?.SewerageConnections);

  let connectionNoWS = data && data?.WaterConnection?.length > 0 ? data?.WaterConnection?.map((ob) => ob.connectionNo).join(",") : null;
  let connectionNoSW = SWdata && SWdata?.SewerageConnections?.length > 0 ? SWdata?.SewerageConnections?.map((ob) => ob.connectionNo).join(",") : null;
  let propertyIdWS = data && data?.WaterConnection?.length > 0 ? data?.WaterConnection?.map((ob) => ob.propertyId).join(",") : null;
  let propertyIdSW = SWdata && SWdata?.SewerageConnections?.length > 0 ? SWdata?.SewerageConnections?.map((ob) => ob.propertyId).join(",") : null;
  let totalPropertyIds = propertyIdWS ? propertyIdWS?.concat(",", propertyIdSW) : propertyIdSW?.concat(",", propertyIdWS);
  const { data: wspayments, isLoading: iswsLoading } = Digit.Hooks.ws.useMypaymentWS(
    { tenantId: tenantId, filters: { consumerCodes: connectionNoWS }, BusinessService: "WS" },
    { enabled: connectionNoWS !== null ? true : false },
  );
  const { data: swpayments, isLoading: isswLoading } = Digit.Hooks.ws.useMypaymentWS(
    { tenantId: tenantId, filters: { consumerCodes: connectionNoSW }, BusinessService: "SW" },
    { enabled: connectionNoSW !== null ? true : false },
  );
  const { data: properties, isLoading: isPropertyLoading } = Digit.Hooks.ws.useWaterPropertySearch(
    { tenantId: tenantId, filters: { mobileNumber: userMobileNumber } },
    { enabled: userMobileNumber ? true : false },
  );

  const [pageOffset, setPageOffset] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const isDataLoading = isLoading || iswsLoading || isswLoading || isSWLoading || isPropertyLoading;

  const wspayment = (wspayments && wspayments?.Payments) || [];
  const swpayment = (swpayments && swpayments?.Payments) || [];

  let applicationsList = wspayment.concat(swpayment);
  applicationsList = applicationsList?.map((ob) => ({
    ...ob,
    details: totalApaplications?.filter((app) => app?.connectionNo === ob?.paymentDetails?.[0]?.bill?.consumerCode)?.[0],
  }));
  applicationsList = applicationsList?.map((ob) => ({
    ...ob,
    property: properties?.Properties?.filter((prop) => prop?.propertyId === ob?.details?.propertyId)?.[0],
  }));

  useEffect(() => {
    if (!isDataLoading && typeof onCountChange === "function") {
      onCountChange(applicationsList?.length || 0);
    }
    return () => {
      if (typeof onCountChange === "function") {
        onCountChange(null);
      }
    };
  }, [isDataLoading, applicationsList?.length, onCountChange]);

  const GetCell = (value) => <span className="cell-text">{value}</span>;

  const columns = useMemo(
    () => [
      {
        Header: t("WS_CONSUMER_CODE"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(t(row.original?.paymentDetails?.[0]?.bill?.consumerCode) || t("CS_NA")),
      },
      {
        Header: t("WS_CONSUMER_NAME"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const application = row.original;
          const name =
            application?.property?.connectionHolders?.map((owner) => owner?.name).join(", ") ||
            application?.property?.owners?.map((owner) => owner?.name).join(", ") ||
            application?.payerName ||
            t("CS_NA");
          return GetCell(name);
        },
      },
      {
        Header: t("WS_SERVICE_NAME_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(t(`WS_SERVICE_TYPE_${row.original?.paymentDetails?.[0]?.businessService}`)),
      },
      {
        Header: t("WS_RECEIPT_NO_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(t(row.original?.paymentDetails?.[0]?.receiptNumber) || t("CS_NA")),
      },
      {
        Header: t("WS_RECEIPT_DATE_LABEL"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(convertEpochToDate(row.original?.paymentDetails?.[0]?.receiptDate) || t("CS_NA")),
      },
      {
        Header: t("CS_PAYMENT_AMOUNT_DUE_WITHOUT_SYMBOL"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const amount = row.original?.paymentDetails?.[0]?.totalAmountPaid;
          return GetCell(amount !== undefined && amount !== null ? `₹ ${amount}` : t("CS_NA"));
        },
      },
      {
        Header: t("WS_PAYMENT_STATUS"),
        disableSortBy: true,
        Cell: ({ row }) => GetCell(t(row.original?.paymentStatus) || t("CS_NA")),
      },
      {
        Header: t("WS_DOWNLOAD_RECEIPT"),
        disableSortBy: true,
        Cell: ({ row }) => {
          const application = row.original;
          return (
            <button
              type="button"
              onClick={() =>
                DownloadReceipt(
                  application,
                  application?.paymentDetails?.[0]?.bill?.consumerCode,
                  application?.tenantId,
                  application?.paymentDetails?.[0]?.bill?.consumerCode?.includes("SW") ? "SW" : "WS",
                )
              }
              style={{
                background: "#0b2e5b",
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
              {t("WS_DOWNLOAD_RECEIPT")}
            </button>
          );
        },
      },
    ],
    [t],
  );

  if (isDataLoading) {
    return <Loader />;
  }

  const paginatedData = applicationsList.slice(pageOffset, pageOffset + pageSize);

  return (
    <React.Fragment>
      <WSInfoLabel t={t} />
      <div>
        {applicationsList?.length > 0 ? (
          <Table
            t={t}
            data={paginatedData}
            totalRecords={applicationsList.length}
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
          <p style={{ marginLeft: "16px", marginTop: "16px" }}>{t("PT_NO_APPLICATION_FOUND_MSG")}</p>
        )}
      </div>
    </React.Fragment>
  );
};

export default WSMyPayments;
