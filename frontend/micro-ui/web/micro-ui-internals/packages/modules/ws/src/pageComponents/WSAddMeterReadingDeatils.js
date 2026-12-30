import React, { useState, useMemo } from "react";
import { Table, Loader, SearchField, TextInput, SearchForm, SubmitBar, Dropdown, Modal, DatePicker, Toast, CloseSvg, UploadFile } from "@djb25/digit-ui-react-components";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";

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
    [t],
  );

  const [connectionNo, setConnectionNo] = useState("");
  const [oldConnectionNo, setOldConnectionNo] = useState("");
  const [meterNumber, setMeterNumber] = useState("");
  const [consumerName, setConsumerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [meterReaderKey, setMeterReaderKey] = useState("");
  const [category, setCategory] = useState(allOption);
  const [filters, setFilters] = useState({
    offset: 0,
    limit: 10,
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [toast, setToast] = useState(null);
  const initialAccountForm = {
    connectionNo: "",
    oldConnectionNo: "",
    consumerName: "",
    consumerAddress: "",
    categoryCode: null,
    mobileNumber: "",
    emailId: "",
    meterNumber: "",
    meterModel: null,
    meterReaderKey: "",
    zoneLocation: "",
    meterInstallationDate: "",
    meterStatus: { code: "Working", name: "Working" },
    readingQualityCode: { code: "OK", name: "OK" },
    initialReading: "",
    readingDate: "",
    billRound: "",
    consumerStatus: "",
    reqNo: "",
    editReason: "",
    fileDetails: null,
  };
  const [accountForm, setAccountForm] = useState(initialAccountForm);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  const stateId = Digit.ULBService.getStateId() || tenantId;
  const { data: mdmsMeterMakeData } = Digit.Hooks.ws.useMDMS(stateId, "ws-services-calculation", ["MeterMake"]);
  const { data: meterStatusData } = Digit.Hooks.ws.useGetMeterStatusList(stateId);
  const { data: qualityCodeData } = Digit.Hooks.ws.useDjbReadingQualityCodeList(stateId);

  const modalCategoryOptions = useMemo(
    () => [
      { code: "CAT_I", name: "CAT_I" },
      { code: "CAT_II", name: "CAT_II" },
    ],
    [],
  );

  const meterModelOptions = useMemo(() => {
    const rawList = mdmsMeterMakeData?.["ws-services-calculation"]?.MeterMake;
    if (Array.isArray(rawList) && rawList.length > 0) {
      return rawList
        .filter((item) => item?.active === true || String(item?.active).toLowerCase() === "true")
        .map((item) => ({
          name: item.name || item.code,
          code: item.code || item.name,
        }));
    }
    return [
      { code: "ARAD", name: "ARAD" },
      { code: "KONARK", name: "KONARK" },
      { code: "KRANTI-KBMG+", name: "KRANTI-KBMG+" },
    ];
  }, [mdmsMeterMakeData]);

  const meterStatusOptions = useMemo(() => {
    const raw = meterStatusData?.["ws-services-masters"]?.meterStatus;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((item) => ({
        code: typeof item === "string" ? item : item.code || item.name,
        name: typeof item === "string" ? item : item.name || item.code,
      }));
    }
    return [
      { code: "Working", name: "Working" },
      { code: "Non-Working", name: "Non-Working" },
    ];
  }, [meterStatusData]);

  const readingQualityOptions = useMemo(() => {
    const raw = qualityCodeData?.["ws-services-masters"]?.DJBReadingQualityCode;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((item) => ({
        code: typeof item === "string" ? item : item.code || item.name,
        name: typeof item === "string" ? item : item.name || item.code,
      }));
    }
    return [
      { code: "OK", name: "OK" },
      { code: "LOCKED", name: "LOCKED" },
      { code: "DEFECTIVE", name: "DEFECTIVE" },
    ];
  }, [qualityCodeData]);

  const formatDDMMYYYY = (epoch) => {
    if (!epoch) return "";
    const d = new Date(epoch);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const { mutate: createMeterAccount, isPending: isCreating } = useMutation({
    mutationFn: async ({ meterAccountPayload, meterReadingPayload }) => {
      await Digit.WSService.registerMeterAccount(meterAccountPayload);
      return await Digit.WSService.meterConnectioncreate(meterReadingPayload, "WS");
    },
    onSuccess: () => {
      setShowAddModal(false);
      setAccountForm(initialAccountForm);
      setToast({ error: false, label: t("WS_METER_ACCOUNT_CREATED_SUCCESS") });
      setTimeout(() => setToast(null), 4000);
      refetch();
    },
    onError: (err) => {
      const msg = err?.response?.data?.Errors?.[0]?.message || err?.message || "Failed to register meter account";
      setToast({ error: true, label: msg });
      setTimeout(() => setToast(null), 4000);
    },
  });

  const toEpoch = (dateStr) => {
    if (!dateStr) return null;
    if (typeof dateStr === "number") return dateStr;
    const str = String(dateStr).trim();
    const ymd = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime();
    const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
    const parsed = new Date(str).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  };

  const handleCreateMeterAccount = () => {
    if (
      !accountForm.connectionNo?.trim() ||
      !accountForm.consumerName?.trim() ||
      !accountForm.consumerAddress?.trim() ||
      !accountForm.categoryCode?.code ||
      !accountForm.mobileNumber?.trim() ||
      !accountForm.emailId?.trim() ||
      !accountForm.meterNumber?.trim() ||
      !(accountForm.meterModel?.code || accountForm.meterModel?.name) ||
      !accountForm.meterReaderKey?.trim() ||
      !accountForm.zoneLocation?.trim() ||
      !accountForm.meterInstallationDate ||
      !(accountForm.meterStatus?.code || accountForm.meterStatus?.name) ||
      !(accountForm.readingQualityCode?.code || accountForm.readingQualityCode?.name) ||
      accountForm.initialReading === "" ||
      !accountForm.readingDate ||
      !accountForm.billRound?.trim() ||
      !accountForm.consumerStatus?.trim() ||
      !accountForm.reqNo?.trim() ||
      !accountForm.fileDetails?.fileStoreId
    ) {
      setToast({ error: true, label: t("ES_COMMON_PLEASE_FILL_ALL_MANDATORY_FIELDS") });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    if (!/^\d{10}$/.test(accountForm.connectionNo.trim())) {
      setToast({ error: true, label: "Connection Number must be 10 digits" });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    if (accountForm.oldConnectionNo?.trim() && !/^\d{10}$/.test(accountForm.oldConnectionNo.trim())) {
      setToast({ error: true, label: "Old Connection Number must be 10 digits" });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    if (!/^\d{10}$/.test(accountForm.mobileNumber.trim())) {
      setToast({ error: true, label: t("ERR_DEFAULT_INPUT_FIELD_MSG") });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    if (Number(accountForm.initialReading) < 0 || Number.isNaN(Number(accountForm.initialReading))) {
      setToast({ error: true, label: "Initial Meter Reading cannot be negative" });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    const installEpoch = toEpoch(accountForm.meterInstallationDate);
    const readingEpoch = toEpoch(accountForm.readingDate);
    const readingDateFormatted = formatDDMMYYYY(readingEpoch);
    const initialReadingNum = Number(accountForm.initialReading);
    const connNo = accountForm.connectionNo.trim();
    createMeterAccount({
      meterAccountPayload: {
        meterAccount: {
          tenantId,
          connectionNo: connNo,
          ...(accountForm.oldConnectionNo?.trim() ? { oldConnectionNo: accountForm.oldConnectionNo.trim() } : {}),
          consumerName: accountForm.consumerName.trim(),
          consumerAddress: accountForm.consumerAddress.trim(),
          categoryCode: accountForm.categoryCode.code,
          mobileNumber: accountForm.mobileNumber.trim(),
          consumerEmail: accountForm.emailId.trim(),
          meterNumber: accountForm.meterNumber.trim(),
          meterModel: accountForm.meterModel?.code || accountForm.meterModel?.name,
          meterInstallationDate: installEpoch,
          accountActivationDate: installEpoch,
          zoneLocation: accountForm.zoneLocation.trim(),
          meterReaderKey: accountForm.meterReaderKey.trim(),
          accountStatus: "ACTIVE",
        },
      },
      meterReadingPayload: {
        meterReadings: {
          tenantId,
          connectionNo: connNo,
          billingPeriod: `${readingDateFormatted} - ${readingDateFormatted}`,
          meterStatus: accountForm.meterStatus?.code || accountForm.meterStatus?.name,
          readingQualityCode: accountForm.readingQualityCode?.code || accountForm.readingQualityCode?.name,
          lastReading: initialReadingNum,
          lastReadingDate: readingEpoch,
          currentReading: initialReadingNum,
          currentReadingDate: readingEpoch,
          generateDemand: false,
          billRound: accountForm.billRound.trim(),
          consumerStatus: accountForm.consumerStatus.trim(),
          reqNo: accountForm.reqNo.trim(),
          editReason: accountForm.editReason?.trim() ? accountForm.editReason.trim() : null,
          fileDetails: {
            ...accountForm.fileDetails,
            kno: connNo,
            billRound: accountForm.billRound.trim(),
          },
        },
      },
    });
  };

  const handleMeterDocUpload = async (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    setIsUploadingDoc(true);
    try {
      const uploadTenant = tenantId?.split(".")[0] || stateId;
      const response = await Digit.UploadServices.Filestorage("WS", file, uploadTenant);
      const fileStoreId = response?.data?.files?.[0]?.fileStoreId;
      if (!fileStoreId) {
        throw new Error("File upload failed");
      }
      const nowEpoch = String(Date.now());
      const ext = file.name?.includes(".") ? file.name.split(".").pop().toLowerCase() : "";
      setAccountForm((prev) => ({
        ...prev,
        fileDetails: {
          fileStoreId,
          createDate: nowEpoch,
          ext,
          lastAccessedDate: nowEpoch,
          lastModifiedDate: String(file.lastModified || Date.now()),
          msg: "Meter reading image uploaded successfully",
          name: file.name,
          size: file.size,
          status: "ACTIVE",
          skipInternalApi: false,
          kno: prev.connectionNo?.trim() || "",
          billRound: prev.billRound?.trim() || "",
        },
      }));
    } catch (err) {
      setToast({ error: true, label: err?.response?.data?.Errors?.[0]?.message || err?.message || "Failed to upload document" });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const { isLoading, data, refetch } = Digit.Hooks.ws.useWSMeterAccountSearch({
    tenantId,
    filters,
  });

  const onSubmit = (e) => {
    if (e) e.preventDefault();
    const newFilters = { offset: 0, limit: filters.limit };
    if (connectionNo?.trim()) newFilters.connectionNo = connectionNo.trim();
    if (oldConnectionNo?.trim()) newFilters.oldConnectionNo = oldConnectionNo.trim();
    if (meterNumber?.trim()) newFilters.meterNumber = meterNumber.trim();
    if (consumerName?.trim()) newFilters.consumerName = consumerName.trim();
    if (mobileNumber?.trim()) newFilters.mobileNumber = mobileNumber.trim();
    if (meterReaderKey?.trim()) newFilters.meterReaderKey = meterReaderKey.trim();
    if (category?.code) newFilters.categoryCode = category.code;
    if (JSON.stringify(newFilters) === JSON.stringify(filters)) {
      refetch();
    } else {
      setFilters(newFilters);
    }
  };

  const clearSearch = () => {
    setConnectionNo("");
    setOldConnectionNo("");
    setMeterNumber("");
    setConsumerName("");
    setMobileNumber("");
    setMeterReaderKey("");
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

  // const connNosKey = rows
  //   .map((r) => r?.connectionNo)
  //   .filter(Boolean)
  //   .join(",");
  // const { isLoading: isBillsLoading, data: billsMap = {} } = useQuery({
  //   queryKey: ["WS_METER_ACCOUNT_FETCH_BILLS", tenantId, connNosKey],
  //   queryFn: async () => {
  //     const map = {};
  //     await Promise.all(
  //       rows.map(async (r) => {
  //         const connNo = r?.connectionNo;
  //         if (!connNo) return;
  //         const rowTenant = r?.tenantId || tenantId;
  //         try {
  //           const res = await Digit.PaymentService.fetchBill(rowTenant, {
  //             consumerCode: connNo,
  //             businessService: "WS",
  //           });
  //           if (res?.Bill?.length > 0) {
  //             map[connNo] = res.Bill[0];
  //           }
  //         } catch (err) {
  //           // ignore individual connection bill fetch errors
  //         }
  //       }),
  //     );
  //     return map;
  //   },
  //   enabled: rows.length > 0,
  // });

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
                  tenantId,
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
        Header: "Old Connection Number",
        accessor: "oldConnectionNo",
        Cell: ({ row }) => row.original?.oldConnectionNo || "NA",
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
        Header: "MRD Key",
        accessor: "meterReaderKey",
        Cell: ({ row }) => row.original?.meterReaderKey || "NA",
      },
      // {
      //   Header: t("WS_COMMON_TABLE_COL_AMT_DUE_LABEL"),
      //   accessor: "totalAmount",
      //   Cell: ({ row }) => {
      //     if (isBillsLoading) return "...";
      //     const bill = billsMap?.[row.original?.connectionNo];
      //     const amt = bill?.totalAmount;
      //     return amt !== undefined && amt !== null ? `₹ ${amt}` : "₹ 0";
      //   },
      // },
      // {
      //   Header: t("CS_COMMON_ACTIONS"),
      //   accessor: "action",
      //   Cell: ({ row }) => {
      //     const connNo = row.original?.connectionNo;
      //     const rowTenant = row.original?.tenantId || tenantId;
      //     const bill = billsMap?.[connNo];
      //     const dueAmount = Number(bill?.totalAmount || 0);
      //     if (isBillsLoading) return "...";
      //     if (!connNo || dueAmount <= 0) {
      //       return <span style={{ color: "#6b7280" }}>{t("WS_NO_DUES")}</span>;
      //     }
      //     return (
      //       <Link
      //         to={{
      //           pathname: `/digit-ui/employee/payment/collect/WS/${encodeURIComponent(connNo)}/${rowTenant}`,
      //           search: `?tenantId=${encodeURIComponent(rowTenant)}&workflow=WS&ISWSCON`,
      //         }}
      //         style={{
      //           display: "inline-block",
      //           padding: "6px 14px",
      //           backgroundColor: "#0b4b6f",
      //           color: "#ffffff",
      //           borderRadius: "4px",
      //           textDecoration: "none",
      //           fontWeight: 600,
      //           fontSize: "13px",
      //           whiteSpace: "nowrap",
      //         }}
      //       >
      //         {t("WS_COMMON_COLLECT_LABEL")}
      //       </Link>
      //     );
      //   },
      // },
    ],
    [t, tenantId],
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
            <label>Old Connection Number</label>
            <TextInput
              name="oldConnectionNo"
              value={oldConnectionNo}
              placeholder="Enter Old Connection Number"
              onChange={(e) => setOldConnectionNo(e.target.value)}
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

          <SearchField style={{ width: "100%", marginBottom: 0 }}>
            <label>MRD Key</label>
            <TextInput
              name="meterReaderKey"
              value={meterReaderKey}
              placeholder="Enter MRD Key"
              onChange={(e) => setMeterReaderKey(e.target.value)}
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
          <button
            type="button"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              whiteSpace: "nowrap",
              backgroundColor: "#0b4b6f",
              color: "#fff",
              border: "none",
              padding: "0 22px",
              height: "40px",
              borderRadius: "20px",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
            onClick={() => {
              setAccountForm(initialAccountForm);
              setShowAddModal(true);
            }}
          >
            + Add Meter Account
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

      {showAddModal && (
        <Modal
          headerBarMain={<span style={{ fontSize: "20px", fontWeight: 700, color: "#0b4b6f" }}>{t("WS_ADD_METER_ACCOUNT")}</span>}
          headerBarEnd={
            <span style={{ cursor: "pointer" }} onClick={() => setShowAddModal(false)}>
              <CloseSvg />
            </span>
          }
          actionCancelLabel={t("CS_COMMON_CANCEL")}
          actionCancelOnSubmit={() => setShowAddModal(false)}
          actionSaveLabel={isCreating ? t("CS_COMMON_SAVING") : t("WS_REGISTER_METER_ACCOUNT")}
          actionSaveOnSubmit={handleCreateMeterAccount}
          isDisabled={isCreating || isUploadingDoc}
          popupStyles={{ width: "860px", maxWidth: "95vw" }}
          popupModuleMianStyles={{ maxHeight: "75vh", overflowY: "auto", padding: "16px 24px" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Section 1: Meter Account Details (Registration) */}
            <div style={{ border: "1px solid #d1d5db", borderRadius: "8px", padding: "16px", backgroundColor: "#fff" }}>
              <div style={{ fontSize: "16px", fontWeight: 700, color: "#0b4b6f", marginBottom: "14px", borderBottom: "1px solid #e5e7eb", paddingBottom: "8px" }}>
                1. {t("WS_METER_ACCOUNT_DETAILS_REGISTRATION")}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "14px 18px" }}>
                <div>
                  <label>
                    {t("WS_CONNECTION_NO_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.connectionNo}
                    maxLength={10}
                    placeholder="1234567890"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, connectionNo: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                  />
                </div>
                <div>
                  <label>
                    Old Connection Number
                  </label>
                  <TextInput
                    value={accountForm.oldConnectionNo}
                    maxLength={10}
                    placeholder="2139934573"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, oldConnectionNo: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_CONSUMER_NAME_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.consumerName}
                    placeholder={t("WS_ENTER_CONSUMER_NAME")}
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, consumerName: e.target.value }))}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_CONSUMER_ADDRESS_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={accountForm.consumerAddress}
                    placeholder={t("WS_ENTER_CONSUMER_ADDRESS")}
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, consumerAddress: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "14px", outline: "none", boxShadow: "none" }}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_CATEGORY_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <Dropdown
                    t={t}
                    option={modalCategoryOptions}
                    optionKey="name"
                    selected={accountForm.categoryCode}
                    select={(val) => setAccountForm((prev) => ({ ...prev, categoryCode: val }))}
                    placeholder={t("CS_COMMON_SELECT")}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_MOBILE_NUMBER_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.mobileNumber}
                    placeholder={t("WS_ENTER_MOBILE_NUMBER")}
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, mobileNumber: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_EMAIL_ID_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.emailId}
                    placeholder="example@domain.com"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, emailId: e.target.value }))}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_METER_NUMBER_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.meterNumber}
                    placeholder={t("WS_ENTER_METER_NUMBER")}
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, meterNumber: e.target.value }))}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_METER_MODEL_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <Dropdown
                    t={t}
                    option={meterModelOptions}
                    optionKey="name"
                    selected={accountForm.meterModel}
                    select={(val) => setAccountForm((prev) => ({ ...prev, meterModel: val }))}
                    placeholder={t("WS_SELECT_METER_MODEL")}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_METER_READER_KEY_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.meterReaderKey}
                    placeholder="MR-TEST-001"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, meterReaderKey: e.target.value }))}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_ZONE_LOCATION_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.zoneLocation}
                    placeholder={t("WS_ENTER_ZONE_LOCATION")}
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, zoneLocation: e.target.value }))}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_METER_INSTALLATION_DATE_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <DatePicker
                    date={accountForm.meterInstallationDate}
                    onChange={(date) => setAccountForm((prev) => ({ ...prev, meterInstallationDate: date, readingDate: date }))}
                  />
                </div>
                <div style={{ display: "flex", alignItems: "center", padding: "10px 12px", backgroundColor: "#EEF4FB", borderRadius: "6px", color: "#0B4B6F", fontSize: "13px" }}>
                  Account Activation Date will be same as Meter Installation Date.
                </div>
              </div>
            </div>

            {/* Section 2: Initial Reading Details */}
            <div style={{ border: "1px solid #d1d5db", borderRadius: "8px", padding: "16px", backgroundColor: "#fff" }}>
              <div style={{ fontSize: "16px", fontWeight: 700, color: "#0b4b6f", marginBottom: "14px", borderBottom: "1px solid #e5e7eb", paddingBottom: "8px" }}>
                2. {t("WS_INITIAL_READING_DETAILS")}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px 18px" }}>
                <div>
                  <label>
                    {t("WS_CONSUMPTION_DETAILS_METER_STATUS_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <Dropdown
                    t={t}
                    disable={true}
                    option={meterStatusOptions}
                    optionKey="name"
                    selected={accountForm.meterStatus}
                    select={(val) => setAccountForm((prev) => ({ ...prev, meterStatus: val }))}
                    placeholder={t("CS_COMMON_SELECT")}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_READING_QUALITY_CODE")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <Dropdown
                    t={t}
                    disable={true}
                    option={readingQualityOptions}
                    optionKey="name"
                    selected={accountForm.readingQualityCode}
                    select={(val) => setAccountForm((prev) => ({ ...prev, readingQualityCode: val }))}
                    placeholder={t("CS_COMMON_SELECT")}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_INIT_METER_READING")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    type="number"
                    min={0}
                    value={accountForm.initialReading}
                    placeholder="1000"
                    onKeyDown={(e) => {
                      if (e.key === "-" || e.key === "e" || e.key === "E" || e.key === "+") {
                        e.preventDefault();
                      }
                    }}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9.]/g, "");
                      setAccountForm((prev) => ({ ...prev, initialReading: val }));
                    }}
                  />
                </div>
                <div>
                  <label>
                    {t("WS_READING_DATE_LABEL")} <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <DatePicker
                    date={accountForm.readingDate}
                    disabled={true}
                    onChange={(date) => setAccountForm((prev) => ({ ...prev, readingDate: date }))}
                  />
                </div>
                <div>
                  <label>
                    Bill Round <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.billRound}
                    placeholder="2026-03"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, billRound: e.target.value }))}
                  />
                </div>
                <div>
                  <label>
                    Consumer Status <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.consumerStatus}
                    placeholder="60"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, consumerStatus: e.target.value.replace(/\D/g, "") }))}
                  />
                </div>
                <div>
                  <label>
                    Req No <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <TextInput
                    value={accountForm.reqNo}
                    placeholder="1"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, reqNo: e.target.value.replace(/\D/g, "") }))}
                  />
                </div>
                <div>
                  <label>
                    Edit Reason
                  </label>
                  <TextInput
                    value={accountForm.editReason}
                    placeholder="Enter Edit Reason (Optional)"
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, editReason: e.target.value }))}
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label>
                    Upload Document <span style={{ color: "#d4351c" }}>*</span>
                  </label>
                  <UploadFile
                    id="meter-reading-doc-upload"
                    extraStyleName="propertyCreate"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onUpload={handleMeterDocUpload}
                    onDelete={() => setAccountForm((prev) => ({ ...prev, fileDetails: null }))}
                    message={
                      isUploadingDoc
                        ? "Uploading..."
                        : accountForm.fileDetails?.fileStoreId
                        ? `1 ${t("CS_ACTION_FILEUPLOADED")} (${accountForm.fileDetails.name})`
                        : t("CS_ACTION_NO_FILEUPLOADED")
                    }
                  />
                </div>
              </div>
              <div style={{ marginTop: "12px", padding: "10px 12px", backgroundColor: "#EEF4FB", borderRadius: "6px", color: "#0B4B6F", fontSize: "13px" }}>
                <strong>Initial Reading:</strong> This is the opening/previous reading for the selected billing cycle. It will be used to calculate the first consumption.
              </div>
            </div>
          </div>
        </Modal>
      )}

      {toast && <Toast error={toast.error} label={toast.label} onClose={() => setToast(null)} />}
    </React.Fragment>
  );
};

export default WSAddMeterReadingDeatils;
