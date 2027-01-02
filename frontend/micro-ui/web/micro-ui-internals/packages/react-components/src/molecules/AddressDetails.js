import React, { useState, useEffect, useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import TextInput from "../atoms/TextInput";
import Dropdown from "../atoms/Dropdown";
import UploadFile from "../atoms/UploadFile";
import Toast from "../atoms/Toast";
import FormStep from "./FormStep";
import { useLocation } from "react-router-dom";
import CardLabelError from "../atoms/CardLabelError";
import Modal from "../hoc/Modal";
import LabelFieldPair from "../atoms/LabelFieldPair";
import CardLabel from "../atoms/CardLabel";
import { InfoBannerIcon } from "../atoms/svgindex";
import FieldLabelWithTooltip from "../atoms/FieldLabelWithTooltip";

const allOptions = [
  { name: "Correspondence", code: "CORRESPONDENCE", i18nKey: "COMMON_ADDRESS_TYPE_CORRESPONDENCE" },
  { name: "Permanent", code: "PERMANENT", i18nKey: "COMMON_ADDRESS_TYPE_PERMANENT" },
  { name: "Other", code: "OTHER", i18nKey: "COMMON_ADDRESS_TYPE_OTHER" },
];

/* The fields a person can change, as one text, to compare two copies of an address */
const ADDRESS_FIELDS = [
  "pincode",
  "city",
  "locality",
  "houseNo",
  "landmark",
  "addressLine1",
  "addressLine2",
  "streetName",
  "addressType",
  "latitude",
  "longitude",
  "assembly",
  "zone",
  "block",
  "zro",
  "subLocality",
  "wardRemark",
  "actualAssembly",
  "actualZone",
  "actualWard",
  "colonyMcdCategory",
  "doorImageId",
];
const addressText = (address) => JSON.stringify(ADDRESS_FIELDS.map((field) => address?.[field] ?? null));

const AddressDetails = ({ t, config, onSelect, formData, isEdit, userDetails, disable, ...props }) => {
  const {
    showZRO: configShowZRO,
    mappedZROLocation: configMappedZROLocation,
    hideNextButton: configHideNextButton,
    showNoOfFloors: configShowNoOfFloors,
    showAddressType: configShowAddressType,
    hideAddressType: configHideAddressType,
  } = config || {};
  const showZRO = props.showZRO !== undefined ? props.showZRO : configShowZRO;
  const mappedZROLocation = props.mappedZROLocation !== undefined ? props.mappedZROLocation : configMappedZROLocation;
  const hideNextButton = props.hideNextButton !== undefined ? props.hideNextButton : configHideNextButton;
  const showNoOfFloors = props.showNoOfFloors !== undefined ? props.showNoOfFloors : configShowNoOfFloors;
  const hideAddressType = props.hideAddressType !== undefined ? props.hideAddressType : configHideAddressType;
  const showAddressType = hideAddressType
    ? false
    : props.showAddressType !== undefined
    ? props.showAddressType
    : configShowAddressType !== undefined
    ? configShowAddressType
    : true;

  const tenantId = Digit.ULBService.getCurrentTenantId();
  const { data: zroLocationsData } = Digit.Hooks.ws.useWSConfigMDMS.ZROLocation(tenantId, { enabled: !!showZRO && !mappedZROLocation });
  const { data: ptServicesMastersData } = Digit.Hooks.pt?.usePropertyMDMS?.(tenantId, "PropertyTax", ["NoOfFloors"]) || {};

  const floorOptions = useMemo(() => {
    let options = [];
    if (props.floorOptions) {
      options = props.floorOptions;
    } else {
      const fromMdms = ptServicesMastersData?.PropertyTax?.NoOfFloors;
      if (Array.isArray(fromMdms) && fromMdms.length > 0) {
        options = fromMdms
          .filter((item) => item.active !== false)
          .map((item) => ({
            code: item.code,
            name: item.name,
          }));
      }
    }
    return [...options].sort((a, b) => {
      const labelA = a?.code || a?.name || "";
      const labelB = b?.code || b?.name || "";
      return String(labelA).localeCompare(String(labelB), undefined, { numeric: true, sensitivity: "base" });
    });
  }, [props.floorOptions, ptServicesMastersData]);

  const _mappedZROLocation = useMemo(() => {
    const list = mappedZROLocation || zroLocationsData || [];
    return [...list]
      .map((item) => ({
        ...item,
        i18nKey: item?.i18nKey || item?.name || item?.code,
      }))
      .sort((a, b) => {
        const labelA = t ? t(a?.i18nKey || a?.name || a?.code || "") : a?.name || a?.code || "";
        const labelB = t ? t(b?.i18nKey || b?.name || b?.code || "") : b?.name || b?.code || "";
        return String(labelA).localeCompare(String(labelB), undefined, { numeric: true, sensitivity: "base" });
      });
  }, [mappedZROLocation, zroLocationsData, t]);

  const { data: allCities } = Digit.Hooks.useTenants();
  const convertToObject = (value) => {
    if (!value) return null;
    if (typeof value === "object") return value;
    return { i18nKey: value, code: value, value: value };
  };
  const [pincode, setPincode] = useState(
    (formData?.pincode || formData?.address?.pincode || formData?.infodetails?.existingDataSet?.address?.pincode)?.toString().split(".")[0] || ""
  );
  const [city, setCity] = useState(
    convertToObject(formData?.city) || formData?.address?.city || formData?.infodetails?.existingDataSet?.address?.cityValue || ""
  );
  const [locality, setLocality] = useState(
    convertToObject(formData?.locality) || formData?.address?.locality || formData?.infodetails?.existingDataSet?.address?.locality || ""
  );
  const [houseNo, setHouseNo] = useState(
    formData?.houseNo || formData?.address?.houseNo || formData?.infodetails?.existingDataSet?.address?.houseNo || ""
  );
  const [streetName, setstreetName] = useState(
    formData?.streetName || formData?.address?.streetName || formData?.infodetails?.existingDataSet?.address?.streetName || ""
  );
  const [landmark, setLandmark] = useState(
    formData?.landmark || formData?.address?.landmark || formData?.infodetails?.existingDataSet?.address?.landmark || ""
  );
  const [addressLine1, setAddressLine1] = useState(
    formData?.addressLine1 ||
    formData?.subLocality ||
    formData?.address?.addressLine1 ||
    formData?.address?.subLocality ||
    formData?.infodetails?.existingDataSet?.address?.addressline1 ||
    ""
  );
  const [addressLine2, setAddressLine2] = useState(
    formData?.addressLine2 || formData?.address?.addressLine2 || formData?.infodetails?.existingDataSet?.address?.addressline2 || ""
  );
  const [doorImage, setDoorImage] = useState(formData?.doorImage || null);
  const [doorImageId, setDoorImageId] = useState(formData?.doorImageId || null);
  const [toast, setToast] = useState(null);
  const [addressType, setAddressType] = useState(
    convertToObject(formData?.addressType) || formData?.address?.addressType || formData?.infodetails?.existingDataSet?.address?.addressType
      ? allOptions.find(
        (a) =>
          a.code ===
          (formData?.addressType?.code ||
            formData?.addressType ||
            formData?.address?.addressType ||
            formData?.infodetails?.existingDataSet?.address?.addressType)
      ) ||
      convertToObject(formData?.addressType) ||
      formData?.address?.addressType ||
      formData?.infodetails?.existingDataSet?.address?.addressType
      : allOptions.find((a) => a.code === "PERMANENT")
  );
  const [showPincodeSuggestions, setShowPincodeSuggestions] = useState(false);
  const [latitude, setLatitude] = useState(
    formData?.latitude || formData?.address?.latitude || formData?.infodetails?.existingDataSet?.address?.latitude || ""
  );
  const [longitude, setLongitude] = useState(
    formData?.longitude || formData?.address?.longitude || formData?.infodetails?.existingDataSet?.address?.longitude || ""
  );
  const [zone, setZone] = useState(formData?.zone || formData?.address?.zone || "");
  const [block, setBlock] = useState(formData?.block || formData?.address?.block || "");
  const [assembly, setAssembly] = useState(formData?.assembly || formData?.address?.assembly || "");
  const [zro, setZro] = useState(formData?.zro || formData?.address?.zro || formData?.infodetails?.existingDataSet?.address?.zro || "");
  const [selectedAddress, setSelectedAddress] = useState("");
  /* An address the user service could not decrypt comes as "key|text" and must not be offered */
  const savedAddresses = (userDetails?.addresses || []).filter(({ address }) => address && !/^\d+\|[A-Za-z0-9+/=]+$/.test(address));
  const [subLocality, setSubLocality] = useState(
    formData?.subLocality || formData?.address?.subLocality || formData?.infodetails?.existingDataSet?.address?.subLocality || ""
  );
  const [wardRemark, setWardRemark] = useState(
    formData?.wardRemark || formData?.address?.wardRemark || formData?.infodetails?.existingDataSet?.address?.wardRemark || ""
  );
  const [actualAssembly, setActualAssembly] = useState(
    formData?.actualAssembly || formData?.address?.actualAssembly || formData?.infodetails?.existingDataSet?.address?.actualAssembly || ""
  );
  const [colonyMcdCategory, setColonyMcdCategory] = useState(
    formData?.colonyMcdCategory || formData?.address?.colonyMcdCategory || formData?.infodetails?.existingDataSet?.address?.colonyMcdCategory || ""
  );
  const [actualZone, setActualZone] = useState(
    formData?.actualZone || formData?.address?.actualZone || formData?.infodetails?.existingDataSet?.address?.actualZone || ""
  );
  const [actualWard, setActualWard] = useState(
    formData?.actualWard || formData?.address?.actualWard || formData?.infodetails?.existingDataSet?.address?.actualWard || ""
  );
  const [tempAssembly, setTempAssembly] = useState("");
  const [tempZone, setTempZone] = useState("");
  const [tempWard, setTempWard] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [noOfFloors, setNoOfFloors] = useState(
    formData?.numberOfFloors || formData?.noOfFloors || formData?.address?.numberOfFloors || formData?.address?.noOfFloors || ""
  );
  const [totalNoOfFloors, setTotalNoOfFloors] = useState(
    formData?.totalNoOfFloors || formData?.totalFloors || formData?.address?.totalNoOfFloors || formData?.address?.totalFloors || ""
  );

  useEffect(() => {
    const val = formData?.numberOfFloors || formData?.noOfFloors || formData?.address?.numberOfFloors || formData?.address?.noOfFloors;
    if (val !== undefined && val !== null && val !== "") {
      setNoOfFloors((prev) => (JSON.stringify(prev) === JSON.stringify(val) ? prev : val));
    }
  }, [formData?.numberOfFloors, formData?.noOfFloors, formData?.address?.numberOfFloors, formData?.address?.noOfFloors]);

  useEffect(() => {
    const val = formData?.totalNoOfFloors || formData?.totalFloors || formData?.address?.totalNoOfFloors || formData?.address?.totalFloors;
    if (val !== undefined && val !== null && val !== "") {
      setTotalNoOfFloors((prev) => (String(prev || "") === String(val || "") ? prev : val));
    }
  }, [formData?.totalNoOfFloors, formData?.totalFloors, formData?.address?.totalNoOfFloors, formData?.address?.totalFloors]);

  const selectedFloor = useMemo(() => {
    if (!noOfFloors) return null;
    if (typeof noOfFloors === "object" && noOfFloors.name) return noOfFloors;
    const codeToMatch = typeof noOfFloors === "object" ? noOfFloors.code : noOfFloors;
    return (
      floorOptions.find(
        (f) =>
          String(f.code).toUpperCase() === String(codeToMatch).toUpperCase() ||
          String(f.code).toUpperCase() === `${String(codeToMatch).toUpperCase()}_FLOOR` ||
          String(f.name).toUpperCase() === String(codeToMatch).toUpperCase()
      ) || (typeof noOfFloors === "object" ? noOfFloors : { code: noOfFloors, name: noOfFloors })
    );
  }, [noOfFloors, floorOptions]);

  const {
    control,
    formState: { errors },
  } = useForm();

  useEffect(() => {
    if (allCities?.length > 0 && !city) {
      const delhi = allCities.find(
        (c) => c.name?.toLowerCase() === "delhi" || c.code?.toLowerCase().includes("delhi") || c.i18nKey?.toLowerCase().includes("delhi")
      );
      if (delhi) setCity(delhi);
    }
  }, [allCities, city]);

  const resolveNestedValue = (value, path) =>
    path.split(".").reduce((accumulator, currentKey) => {
      if (accumulator === null || accumulator === undefined) return undefined;
      return accumulator[currentKey];
    }, value);

  const getFieldError = (fieldName) => resolveNestedValue(errors, fieldName);
  const location = useLocation();

  const isEkyc = window.location.pathname.includes("/ekyc");
  const queryParams = new URLSearchParams(location.search);
  const urlKno = queryParams.get("kno");
  const searchKno = isEkyc
    ? urlKno || location?.state?.kNumber || location?.state?.kno || formData?.kNumber || formData?.kno || sessionStorage.getItem("EKYC_K_NUMBER")
    : null;

  const { data: searchData } = Digit.Hooks.ekyc.useSearchConnection(
    { tenantId, details: { kno: searchKno, fetchType: "ADDRESS" } },
    { enabled: !!searchKno && isEkyc, cacheTime: 0 }
  );

  const availableAddressTypeOptions = useMemo(() => {
    const usedAddressTypes = location.state?.usedAddressTypes || [];
    if (usedAddressTypes.length === 3) {
      // If all are available → show only "Other"
      return allOptions.filter((opt) => opt.code === "OTHER");
    }
    // Otherwise, show whatever is not used
    return allOptions.filter((opt) => !usedAddressTypes.includes(opt.code));
  }, [location.state?.usedAddressTypes]);
  const locationTenantId = "dl.djb";
  const { data: egovLocationData } = Digit.Hooks.useCommonMDMS(locationTenantId, "egov-location", ["TenantBoundary"]);

  const boundaryData = useMemo(() => {
    const tenantBoundary = egovLocationData?.["egov-location"]?.TenantBoundary || [];
    const revenueData = tenantBoundary.find((item) => item?.hierarchyType?.code === "REVENUE");
    const boundary = revenueData?.boundary || [];
    return Array.isArray(boundary) ? boundary : [boundary];
  }, [egovLocationData]);

  const { assemblyOptions, zoneOptions, wardOptions, assemblyToZones, assemblyToWards } = useMemo(() => {
    const assemblies = new Map();
    const zones = new Map();
    const wards = new Map();
    const asmToZones = {};
    const asmToWards = {};

    const boundaries = Array.isArray(boundaryData) ? boundaryData : boundaryData ? [boundaryData] : [];

    const traverse = (node, currentAssembly = null) => {
      if (!node) return;
      let newAssembly = currentAssembly;

      if (node.label === "Assembly Constituency" || node.label === "ASSEMBLY_CONSTITUENCY") {
        const code = node.localname || node.name || node.code;
        const name = node.localname || node.name || code;
        if (code) assemblies.set(code, { code, i18nKey: code, name: name });
        newAssembly = code;
        if (code && !asmToZones[code]) asmToZones[code] = new Set();
        if (code && !asmToWards[code]) asmToWards[code] = new Set();
      }

      if (node.label === "Zone" || node.label === "ZONE") {
        const code = node.localname || node.name || node.code;
        const name = node.localname || node.name || code;
        if (code) zones.set(code, { code, i18nKey: code, name: name });
        if (code && newAssembly && asmToZones[newAssembly]) {
          asmToZones[newAssembly].add(code);
        }
      }
      if (node.label === "Ward" || node.label === "WARD" || node.label === "Block" || node.label === "BLOCK") {
        const code = node.localname || node.name || node.code;
        const name = node.localname || node.name || code;
        if (code) wards.set(code, { code, i18nKey: code, name: name });
        if (code && newAssembly && asmToWards[newAssembly]) {
          asmToWards[newAssembly].add(code);
        }
      }

      if (node.children && node.children.length > 0) {
        node.children.forEach((child) => traverse(child, newAssembly));
      }
    };

    boundaries.forEach((root) => traverse(root, null));

    Object.keys(asmToZones).forEach((k) => (asmToZones[k] = Array.from(asmToZones[k])));
    Object.keys(asmToWards).forEach((k) => (asmToWards[k] = Array.from(asmToWards[k])));

    return {
      assemblyOptions: Array.from(assemblies.values()).sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true, sensitivity: "base" })),
      zoneOptions: Array.from(zones.values()).sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true, sensitivity: "base" })),
      wardOptions: Array.from(wards.values()).sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true, sensitivity: "base" })),
      assemblyToZones: asmToZones,
      assemblyToWards: asmToWards,
    };
  }, [boundaryData]);

  const structuredLocalityData = useMemo(() => {
    let localities = [];
    const boundaries = Array.isArray(boundaryData) ? boundaryData : boundaryData ? [boundaryData] : [];

    const extractLocalities = (node, zone = null, ward = null, assembly = null) => {
      if (!node) return;

      let currentZone = zone;
      let currentWard = ward;
      let currentAssembly = assembly;

      if (node.label === "Zone" || node.label === "ZONE") {
        currentZone = node.localname || node.name || node.code;
      }
      if (node.label === "Ward" || node.label === "WARD" || node.label === "Block" || node.label === "BLOCK") {
        currentWard = node.localname || node.name || node.code;
      }
      if (node.label === "Assembly Constituency" || node.label === "ASSEMBLY_CONSTITUENCY") {
        currentAssembly = node.localname || node.name || node.code;
      }

      // Specifically target nodes that are officially labeled as Locality
      if (node.label === "Locality" || node.label === "LOCALITY") {
        localities.push({
          ...node,
          name: node.localname || node.name || node.code,
          i18nKey: node.i18nKey || `${locationTenantId.replace(".", "_")}_REVENUE_${node.code}`.toUpperCase(),
          zone: currentZone,
          ward: currentWard,
          assembly: currentAssembly,
          colonyMcdCategory: node.colonyMcdCategory || node.category || "",
        });
      }
      // Always traverse down in case there are nested boundaries underneath
      if (node.children && node.children.length > 0) {
        node.children.forEach((child) => extractLocalities(child, currentZone, currentWard, currentAssembly));
      }
    };

    boundaries.forEach((rootNode) => extractLocalities(rootNode));

    return localities;
  }, [boundaryData, locationTenantId]);

  const mcdCategoryOptions = useMemo(() => {
    if (!structuredLocalityData || structuredLocalityData.length === 0) return [];
    const categories = new Set();
    structuredLocalityData.forEach((loc) => {
      const cat = loc.colonyMcdCategory || loc.category;
      if (cat) categories.add(cat);
    });
    ["A", "B", "C", "D", "E", "F", "G", "H"].forEach((cat) => categories.add(cat));
    return Array.from(categories)
      .sort()
      .map((cat) => ({
        code: cat,
        name: cat,
        i18nKey: cat,
      }));
  }, [structuredLocalityData]);

  const fetchedPincodes = useMemo(() => {
    const pinSet = new Set();

    structuredLocalityData.forEach((loc) => {
      if (loc.pincode) {
        const pins = Array.isArray(loc.pincode) ? loc.pincode : [loc.pincode];
        pins.forEach((p) => {
          if (p) {
            const sanitizedPin = p.toString().split(".")[0];
            pinSet.add(sanitizedPin);
          }
        });
      }
    });

    if (pinSet.size === 0 && city?.pincode) {
      const pins = Array.isArray(city.pincode) ? city.pincode : [city.pincode];
      pins.forEach((p) => pinSet.add(p.toString()));
    }

    return Array.from(pinSet)
      .sort()
      .map((pin) => ({
        code: pin,
        name: pin,
        i18nKey: pin,
      }));
  }, [structuredLocalityData, city]);

  const filteredLocalities = useMemo(() => {
    let list = structuredLocalityData || [];
    // If pincode is not provided, show all localities
    if (pincode) {
      // Check if the entered pincode exists in our data
      const pincodeExists = structuredLocalityData.some((loc) => {
        if (!loc.pincode) return false;
        const pins = Array.isArray(loc.pincode) ? loc.pincode : [loc.pincode];
        return pins.some((p) => p.toString() === pincode);
      });

      // If pincode exists in data, filter localities. If not (manual entry), show all localities.
      if (pincodeExists) {
        list = structuredLocalityData.filter((loc) => {
          if (!loc.pincode) return false;
          const pins = Array.isArray(loc.pincode) ? loc.pincode : [loc.pincode];
          return pins.some((p) => p.toString() === pincode);
        });
      }
    }

    return [...list].sort((a, b) => {
      const labelA = t ? t(a?.i18nKey || a?.name || a?.code || "") : a?.name || a?.code || "";
      const labelB = t ? t(b?.i18nKey || b?.name || b?.code || "") : b?.name || b?.code || "";
      if (!labelA && labelB) return 1;
      if (labelA && !labelB) return -1;
      return String(labelA).localeCompare(String(labelB), undefined, { numeric: true, sensitivity: "base" });
    });
  }, [structuredLocalityData, pincode, t]);

  useEffect(() => {
    handleGetLocation();
  }, []);

  const extractApplicationData = (searchData) => {
    if (!searchData) return null;
    const reviewWrapper = searchData?.applicationReviewInfo || searchData?.applicationReview || searchData;
    const applicationData = (Array.isArray(reviewWrapper) ? reviewWrapper[0] : reviewWrapper) || {};
    return applicationData?.newData || applicationData;
  };

  useEffect(() => {
    if (isEkyc && searchData) {
      const appData = extractApplicationData(searchData);
      const rawData = appData || formData?.connectionDetails;
      const apiAddress =
        rawData?.addressDetails || rawData?.address || rawData?.propertyInfo?.address || rawData?.connectionDetails?.address || rawData || {};

      if (apiAddress && Object.keys(apiAddress).length > 0) {
        const pin = apiAddress.pinCode || apiAddress.pincode;
        if (!pincode && pin) setPincode(pin.toString().split(".")[0]);

        const house = apiAddress.flatHouseNumber || apiAddress.houseNo;
        if (!houseNo && house) setHouseNo(house);

        if (!streetName && apiAddress.streetName) setstreetName(apiAddress.streetName);

        const addr1 = apiAddress.subLocality || apiAddress.addressLine1;
        if (!addressLine1 && addr1) setAddressLine1(addr1);

        const addr2 = apiAddress.landmark || apiAddress.addressLine2;
        if (!addressLine2 && addr2) setAddressLine2(addr2);

        if (!landmark && apiAddress.landmark) setLandmark(apiAddress.landmark);

        if (!city && apiAddress.city) {
          const cityObj = allCities?.find((c) => c.code === apiAddress.city || c.name === apiAddress.city) || convertToObject(apiAddress.city);
          if (cityObj) setCity(cityObj);
        }
        if (!locality && apiAddress.locality && structuredLocalityData?.length > 0) {
          const locObj =
            structuredLocalityData.find(
              (l) => l.code === apiAddress.locality || l.name === apiAddress.locality || l.i18nKey === apiAddress.locality
            ) || convertToObject(apiAddress.locality);
          if (locObj) setLocality(locObj);
        }
        if (!zone && apiAddress.zone) setZone(apiAddress.zone);
        if (!block && (apiAddress.block || apiAddress.ward)) setBlock(apiAddress.block || apiAddress.ward);
        if (!assembly && apiAddress.assembly) setAssembly(apiAddress.assembly);
        if (!zro && apiAddress.zro) setZro(apiAddress.zro);

        const lat = apiAddress.latitude;
        if (!latitude && lat) setLatitude(lat);

        const lng = apiAddress.longitude;
        if (!longitude && lng) setLongitude(lng);

        if (!subLocality && apiAddress.subLocality) setSubLocality(apiAddress.subLocality);
        if (!wardRemark && apiAddress.wardRemark) setWardRemark(apiAddress.wardRemark);

        if (!doorImageId && apiAddress.doorPhotoFilestoreId) {
          setDoorImageId(apiAddress.doorPhotoFilestoreId);
          setDoorImage(apiAddress.doorPhotoFilestoreId); // or a generic string, since API only returns ID
        }
      }
    }
  }, [searchData, isEkyc, allCities, structuredLocalityData]);

  const uploadFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const res = await Digit.UploadServices.Filestorage("EKYC", file);
      const id = res?.data?.files?.[0]?.fileStoreId;
      if (id) {
        setDoorImage(file.name);
        setDoorImageId(id);
      }
    } catch (err) {
      setToast({ type: "error", message: "Upload failed" });
    }
  };

  /* Values this form has sent to its parent and has not seen come back yet */
  const sentAddresses = React.useRef([]);
  const lastReadAddress = React.useRef(null);

  useEffect(() => {
    if (formData?.address) {
      const addressData = formData.address;

      if (addressData !== lastReadAddress.current) {
        lastReadAddress.current = addressData;
        const sent = sentAddresses.current.findIndex((value) => value === addressText(addressData));
        /* Our own value coming back: reading it again would undo what was typed since */
        if (sent >= 0) {
          sentAddresses.current = sentAddresses.current.slice(sent + 1);
          return;
        }
        sentAddresses.current = [];
      }

      const cityObj =
        allCities?.find((c) => c.code === addressData.cityCode || c.code === addressData.city || c.name === addressData.city) || addressData.city;
      if (cityObj && JSON.stringify(cityObj) !== JSON.stringify(city)) setCity(cityObj);

      setPincode(addressData.pincode?.toString().split(".")[0] || "");
      setHouseNo(addressData.houseNo || "");
      setstreetName(addressData.streetName || "");
      setLandmark(addressData.landmark || "");
      setAddressLine1(addressData.addressLine1 || addressData.subLocality || "");
      setAddressLine2(addressData.addressLine2 || "");
      setLatitude(addressData.latitude || "");
      setLongitude(addressData.longitude || "");
      setZro(addressData.zro || "");
      if (addressData.doorImageId) {
        if (addressData.doorImage !== doorImage) setDoorImage(addressData.doorImage);
        if (addressData.doorImageId !== doorImageId) setDoorImageId(addressData.doorImageId);
      }

      const localityObj = structuredLocalityData.find(
        (l) => l.code === addressData.localityCode || l.code === addressData.locality || l.i18nKey === addressData.locality
      );
      const targetLocality = localityObj || addressData.locality || null;
      if (JSON.stringify(targetLocality) !== JSON.stringify(locality)) setLocality(targetLocality);

      // Derive Zone/Block/Assembly from Locality if missing
      setZone(addressData.zone || localityObj?.zone || "");
      setBlock(addressData.block || localityObj?.ward || "");
      setAssembly(addressData.assembly || localityObj?.assembly || "");

      const typeObj = allOptions.find((a) => a.code === addressData.addressType);
      if (typeObj && JSON.stringify(typeObj) !== JSON.stringify(addressType)) setAddressType(typeObj);
    }
  }, [formData?.address, allCities, structuredLocalityData, _mappedZROLocation]);

  const goNext = async () => {
    let ownerAddress = formData.address;
    let addressStep = {
      ...ownerAddress,
      pincode,
      city,
      locality,
      houseNo,
      landmark,
      addressLine1,
      addressLine2,
      streetName,
      addressType,
      latitude,
      longitude,
      geoLocation:
        latitude || longitude
          ? {
              latitude: typeof latitude === "number" ? latitude : parseFloat(latitude) || latitude,
              longitude: typeof longitude === "number" ? longitude : parseFloat(longitude) || longitude,
            }
          : undefined,
      assembly,
      zone,
      block,
      zro,
      subLocality,
      wardRemark,
      actualAssembly,
      actualZone,
      actualWard,
      colonyMcdCategory,
      ...(showNoOfFloors ? { noOfFloors, numberOfFloors: noOfFloors, totalNoOfFloors, totalFloors: totalNoOfFloors } : {}),
      ...(config?.doorImage ? { doorImage, doorImageId } : {}),
    };

    if (window.location.pathname.includes("/ekyc")) {
      try {
        await Digit.CustomService.getResponse({
          url: "/ekyc-service/user/application/_update",
          params: { tenantId },
          data: {
            RequestInfo: {},
            updateType: "ADDRESS",
            kno: searchKno,
            ...addressStep,
          },
        });
        setToast({ type: "success", message: "Address updated successfully!" });
      } catch (err) {
        setToast({ type: "error", message: "Failed to update address" });
      }
    }

    if (config?.key) {
      /* The saved copy can still carry the mark of a background update, which would stop the form here */
      onSelect(config.key, { ...formData[config.key], ...addressStep, silent: false }, false);
    } else if (config === undefined) {
      onSelect(addressStep);
    }
  };
  /* If `config` is undefined and all required address fields are filled, it creates an `addressStep` object
    containing the address details and calls the `onSelect` function with it.
   **/
    const lastSentValue = React.useRef(null);
  useEffect(() => {
    const isEkyc = config?.doorImage;
    const addressStep = {
      pincode,
      city,
      locality,
      houseNo,
      landmark,
      addressLine1,
      addressLine2,
      streetName,
      addressType,
      latitude,
      longitude,
      geoLocation:
        latitude || longitude
          ? {
              latitude: typeof latitude === "number" ? latitude : parseFloat(latitude) || latitude,
              longitude: typeof longitude === "number" ? longitude : parseFloat(longitude) || longitude,
            }
          : undefined,
      assembly,
      zone,
      block,
      zro,
      subLocality,
      wardRemark,
      actualAssembly,
      actualZone,
      actualWard,
      colonyMcdCategory,
      ...(showNoOfFloors ? { noOfFloors, numberOfFloors: noOfFloors, totalNoOfFloors, totalFloors: totalNoOfFloors } : {}),
      ...(isEkyc ? { doorImage, doorImageId } : {}),
    };

    if (config?.key) {
      let isDifferent = true;
      try {
        isDifferent = JSON.stringify(lastSentValue.current) !== JSON.stringify(addressStep);
      } catch (e) {
        isDifferent = Object.keys(addressStep).some((k) => lastSentValue.current?.[k] !== addressStep[k]);
      }
      if (isDifferent) {
        lastSentValue.current = addressStep;
        sentAddresses.current = [...sentAddresses.current, addressText(addressStep)];
        onSelect(config.key, { ...addressStep, silent: true }, false, null, false, true);
      }
    } else if (config === undefined) {
      const mandatoryFields = isEkyc
        ? houseNo && locality && pincode && streetName && latitude && longitude && doorImageId
        : houseNo && city && locality && pincode && streetName && addressLine2 && latitude && longitude;

      if (mandatoryFields) {
        onSelect(addressStep);
      }
    }
  }, [
    pincode,
    city,
    locality,
    houseNo,
    landmark,
    addressLine1,
    addressLine2,
    streetName,
    addressType,
    latitude,
    longitude,
    zone,
    block,
    assembly,
    zro,
    doorImageId,
    subLocality,
    wardRemark,
    actualAssembly,
    actualZone,
    actualWard,
    colonyMcdCategory,
    noOfFloors,
    totalNoOfFloors,
    showNoOfFloors,
    config?.key,
    onSelect,
  ]);

  useEffect(() => {
    if (selectedAddress && Object.keys(selectedAddress).length) {
      setPincode(selectedAddress.pinCode?.toString().split(".")[0]);
      setCity(allCities?.find((ele) => ele.name === selectedAddress.city));
      setLocality(structuredLocalityData?.find((ele) => ele.i18nKey === selectedAddress.locality));
      setHouseNo(selectedAddress.houseNumber);
      setstreetName(selectedAddress.streetName);
      setLandmark(selectedAddress.landmark);
      setAddressLine1(selectedAddress.address);
      setAddressLine2(selectedAddress.address2);
      setLatitude(selectedAddress.latitude);
      setLongitude(selectedAddress.longitude);
      setAssembly(selectedAddress.assembly);
      setZone(selectedAddress.zone);
      setBlock(selectedAddress.block);
      setAddressType(allOptions?.find((ele) => ele.code === selectedAddress.addressType));
      setZro(selectedAddress.zro);
      setSubLocality(selectedAddress.subLocality);
      setWardRemark(selectedAddress.wardRemark);
      setActualAssembly(selectedAddress.actualAssembly);
      setActualZone(selectedAddress.actualZone);
      setActualWard(selectedAddress.actualWard);
      setColonyMcdCategory(selectedAddress.colonyMcdCategory);
      if (selectedAddress.noOfFloors) setNoOfFloors(selectedAddress.noOfFloors);
      if (selectedAddress.totalNoOfFloors || selectedAddress.totalFloors)
        setTotalNoOfFloors(selectedAddress.totalNoOfFloors || selectedAddress.totalFloors);
      if (config?.doorImage) {
        setDoorImage(selectedAddress.doorImage);
        setDoorImageId(selectedAddress.doorImageId);
      }
    }
  }, [selectedAddress]);

  const lastErrorState = React.useRef(null);
  useEffect(() => {
    const hasErrors = Object.keys(errors).length > 0;
    if (lastErrorState.current !== hasErrors) {
      lastErrorState.current = hasErrors;
      if (hasErrors && props.setError && config?.key) {
        props.setError(config.key, { type: "custom", message: "Validation failed" });
      } else if (props.clearErrors && config?.key) {
        props.clearErrors(config.key);
      }
    }
  }, [errors, config?.key, props.setError, props.clearErrors]);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      // alert("Geolocation not supported");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        setLatitude(lat);
        setLongitude(lng);
      },
      (error) => {
        console.error(error);
        // alert("Unable to fetch location");
      }
    );
  };

  useEffect(() => {
    if (pincode && pincode.length === 6) {
      const matchingLoc = structuredLocalityData?.find((loc) => {
        if (!loc?.pincode) return false;
        const pins = Array.isArray(loc.pincode) ? loc.pincode : [loc.pincode];
        return pins.some((p) => p && p.toString() === pincode);
      });
      if (matchingLoc && (matchingLoc.colonyMcdCategory || matchingLoc.category)) {
        const nextCat = matchingLoc.colonyMcdCategory || matchingLoc.category;
        setColonyMcdCategory((prev) => (prev === nextCat ? prev : nextCat));
      } else if (!locality) {
        setColonyMcdCategory((prev) => (prev === "" ? prev : ""));
      }
    } else if (!locality) {
      setColonyMcdCategory((prev) => (prev === "" ? prev : ""));
    }
  }, [pincode, structuredLocalityData]);

  const clearAddressFieldsOnPincodeChange = () => {
    setLocality(null);
    setSubLocality("");
    setColonyMcdCategory("");
    setstreetName("");
    setHouseNo("");
    setNoOfFloors("");
    setTotalNoOfFloors("");
    setAddressLine1("");
    setAddressLine2("");
    setLandmark("");
    setLatitude("");
    setLongitude("");
    setAssembly("");
    setZone("");
    setBlock("");
    setZro("");
    setWardRemark("");
    setActualAssembly("");
    setActualZone("");
    setActualWard("");
  };

  return (
    <React.Fragment>
      <FormStep
        config={hideNextButton ? { ...config, texts: { ...config?.texts, submitBarLabel: null } } : config}
        onSelect={goNext}
        t={t}
        isDisabled={
          config?.doorImage
            ? !houseNo || !locality || !pincode || !addressLine1 || !streetName || !doorImageId
            : !houseNo || !city || !locality || !pincode || !addressLine1 || !streetName || !addressLine2 || (showZRO && !zro)
        }
        className="no-box-shadow flex-box flex-box-col flex-gap-3 p-top-0"
      >
        {savedAddresses.length > 0 && (
          <LabelFieldPair style={{ gridColumn: "span 2" }}>
            <CardLabel>{t("FORM_SELECT_ADDRESS_FROM_LIST")}</CardLabel>
            <Dropdown
              className="form-field"
              selected={selectedAddress}
              select={setSelectedAddress}
              disable={isEdit}
              option={savedAddresses}
              optionKey="address"
              optionCardStyles={{ overflowY: "auto", maxHeight: "300px" }}
              t={t}
              style={{ width: "100%" }}
              placeholder={t("COMMON_SELECT_SAVED_ADDRESS", "Select a saved address")}
            />
          </LabelFieldPair>
        )}

        {showZRO && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("WS_ZRO_LOCATION")}
              isMandatory={true}
              infoText={t("WS_ZRO_LOCATION_INFO_MSG")}
            />
            <div className="field">
              <Controller
                control={control}
                name={"zro"}
                defaultValue={zro}
                rules={{ required: t("REQUIRED_FIELD") }}
                render={(props) => (
                  <Dropdown
                    className="form-field"
                    selected={zro}
                    disable={disable}
                    option={_mappedZROLocation}
                    errorStyle={!!getFieldError("zro")}
                    select={setZro}
                    optionKey="i18nKey"
                    t={t}
                    placeholder={t("COMMON_SELECT_ZRO", "Select ZRO location")}
                  />
                )}
              />
              {getFieldError("zro") && <CardLabelError>{getFieldError("zro")?.message}</CardLabelError>}
            </div>
          </LabelFieldPair>
        )}
        {showAddressType && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("COMMON_ADDRESS_TYPE")}
              isMandatory={true}
              infoText={t("WS_ADDRESS_TYPE_INFO_MSG")}
            />
            <Dropdown
              className="form-field"
              selected={addressType}
              select={setAddressType}
              disable={disable || isEdit}
              option={availableAddressTypeOptions}
              optionCardStyles={{ overflowY: "auto", maxHeight: "300px" }}
              optionKey="i18nKey"
              t={t}
              style={{ width: "100%" }}
              placeholder={t("COMMON_SELECT_ADDRESS_TYPE", "Select address type")}
            />
          </LabelFieldPair>
        )}
        {!config?.doorImage && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("CORE_COMMON_PROFILE_CITY")}
              isMandatory={true}
              infoText={t("WS_CITY_INFO_MSG")}
            />
            <Controller
              control={control}
              name={"city"}
              defaultValue={city}
              rules={{ required: t("CORE_COMMON_REQUIRED_ERRMSG") }}
              render={(props) => (
                <Dropdown
                  className="form-field"
                  selected={city}
                  select={setCity}
                  option={allCities}
                  disable={true}
                  optionCardStyles={{ overflowY: "auto", maxHeight: "300px" }}
                  optionKey="i18nKey"
                  t={t}
                  style={{ width: "100%" }}
                  placeholder={t("COMMON_SELECT", "Select")}
                />
              )}
            />
          </LabelFieldPair>
        )}
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("PINCODE")}
            isMandatory={true}
            infoText={t("WS_PINCODE_INFO_MSG")}
          />
          <div className="form-field" style={{ position: "relative", width: "100%" }}>
            <TextInput
              value={pincode}
              onChange={(e) => {
                const newPin = e.target.value.replace(/\D/g, "").slice(0, 6);
                if (newPin !== pincode) {
                  clearAddressFieldsOnPincodeChange();
                }
                setPincode(newPin);
                setShowPincodeSuggestions(true);
              }}
              onFocus={() => setShowPincodeSuggestions(true)}
              onBlur={() => {
                // Small delay to allow click on suggestion list items
                setTimeout(() => setShowPincodeSuggestions(false), 200);
              }}
              style={{ width: "100%" }}
              placeholder={t("COMMON_ENTER_PINCODE", "Enter pincode")}
              maxlength={6}
              disabled={disable}
            />
            {showPincodeSuggestions && fetchedPincodes?.length > 0 && (
              <div
                className="options-card"
                style={{
                  position: "absolute",
                  zIndex: 100,
                  width: "100%",
                  top: "100%",
                  maxHeight: "200px",
                  overflowY: "auto",
                  backgroundColor: "white",
                  boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
                }}
              >
                {fetchedPincodes
                  .filter((p) => !pincode || p.code.toLowerCase().includes(pincode.toLowerCase()))
                  .map((p, index) => (
                    <div
                      key={index}
                      className="cp profile-dropdown--item"
                      style={{ padding: "10px", borderBottom: "1px solid #eee", cursor: "pointer" }}
                      onClick={() => {
                        if (p.code !== pincode) {
                          clearAddressFieldsOnPincodeChange();
                        }
                        setPincode(p.code);
                        setShowPincodeSuggestions(false);
                      }}
                    >
                      {p.code}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </LabelFieldPair>
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("LOCALITY")}
            isMandatory={true}
            infoText={t("WS_LOCALITY_INFO_MSG")}
          />
          <Controller
            control={control}
            name={"locality"}
            defaultValue={locality}
            rules={{ required: t("CORE_COMMON_REQUIRED_ERRMSG") }}
            render={(props) => (
              <Dropdown
                className="form-field"
                selected={locality}
                disable={disable}
                select={(val) => {
                  setLocality(val);
                  if (val?.latitude) setLatitude(val.latitude);
                  if (val?.longitude) setLongitude(val.longitude);
                  if (val?.localname) setAddressLine1(val.localname);
                  if (val?.assembly) setAssembly(val.assembly);
                  if (val?.zone) setZone(val.zone);
                  if (val?.ward) {
                    setBlock(val.ward);
                  }
                  if (val?.subAreaName) setSubLocality(val.subAreaName);
                  if (val?.colonyMcdCategory || val?.category) setColonyMcdCategory(val.colonyMcdCategory || val.category);
                }}
                option={filteredLocalities}
                optionCardStyles={{ overflowY: "auto", maxHeight: "300px" }}
                optionKey="i18nKey"
                t={t}
                style={{ width: "100%" }}
                placeholder={t("COMMON_SELECT", "Select")}
              />
            )}
          />
        </LabelFieldPair>

        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("COMMON_SUB_LOCALITY", "Sub-locality")}
            infoText={t("WS_SUBLOCALITY_INFO_MSG")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            optionKey="i18nKey"
            name="subLocality"
            value={subLocality}
            style={{ width: "100%" }}
            placeholder={t("COMMON_ENTER_SUB_LOCALITY", "Enter sub-locality")}
            onChange={(e) => {
              setSubLocality(e.target.value);
            }}
            disabled={disable}
            ValidationRequired={true}
            validation={{
              isRequired: true,
              pattern: "^[a-zA-Z0-9 ,\\-]+$",
              type: "text",
              // title: t("SUB_LOCALITY_ERROR_MESSAGE"),
            }}
          />
        </LabelFieldPair>
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("COMMON_COLONY_MCD_CATEGORY")}
            isMandatory={true}
            infoText={t("WS_COLONY_CATEGORY_INFO_MSG")}
          />
          <Dropdown
            className="form-field"
            t={t}
            option={mcdCategoryOptions}
            selected={mcdCategoryOptions?.find((opt) => opt.code === colonyMcdCategory) || null}
            select={(val) => setColonyMcdCategory(val.code)}
            optionKey="name"
            disable={disable}
            placeholder={t("COMMON_SELECT_COLONY_CATEGORY", "Select colony category")}
          />
        </LabelFieldPair>
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("STREET_NAME")}
            infoText={t("WS_STREET_NAME_INFO_MSG")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            optionKey="i18nKey"
            name="streetName"
            value={streetName}
            style={{ width: "100%" }}
            placeholder={t("COMMON_ENTER_STREET", "Enter street name")}
            onChange={(e) => {
              setstreetName(e.target.value);
            }}
            disabled={disable}
            ValidationRequired={true}
            validation={{
              pattern: "^[a-zA-Z0-9 ,\\-]+$",
              type: "text",
              // title: t("STREET_NAME_ERROR_MESSAGE"),
            }}
          />
        </LabelFieldPair>
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("HOUSE_NO")}
            isMandatory={true}
            infoText={t("WS_HOUSE_NO_INFO_MSG")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            optionKey="i18nKey"
            name="houseNo"
            value={houseNo}
            style={{ width: "100%" }}
            placeholder={t("COMMON_ENTER_HOUSE_NO", "For example D-7/200")}
            onChange={(e) => {
              setHouseNo(e.target.value);
            }}
            disabled={disable}
            ValidationRequired={true}
            validation={{
              isRequired: false,
              pattern: "^[a-zA-Z0-9 ,\\-/]+$",
              type: "text",
              // title: t("HOUSE_NO_ERROR_MESSAGE"),
            }}
          />
        </LabelFieldPair>
        {showNoOfFloors && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("WS_NUMBER_OF_FLOORS")}
              isMandatory={true}
              infoText={t("WS_RESIDING_FLOOR_INFO_MSG")}
            />
            <div className="form-field" style={{ width: "100%" }}>
              <Dropdown
                option={floorOptions}
                optionKey="code"
                selected={selectedFloor}
                select={(val) => setNoOfFloors(val)}
                t={t}
                disable={disable}
                placeholder={t("WS_NUMBER_OF_FLOORS")}
              />
            </div>
          </LabelFieldPair>
        )}
        {showNoOfFloors && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("WS_TOTAL_NUMBER_OF_FLOORS_IN_THE_BUILDING", "Total Number of floor in the Building")}
              isMandatory={true}
              infoText={t("WS_TOTAL_FLOORS_INFO_MSG")}
            />
            <TextInput
              t={t}
              type={"text"}
              isMandatory={false}
              name="totalNoOfFloors"
              value={totalNoOfFloors}
              style={{ width: "100%" }}
              placeholder={t("COMMON_ENTER_TOTAL_FLOORS", "Enter the number of floors")}
              onChange={(e) => {
                const val = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                setTotalNoOfFloors(val);
              }}
              disabled={disable}
              ValidationRequired={true}
              validation={{
                isRequired: false,
                pattern: "^[0-9]+$",
                type: "text",
                // title: t("WS_TOTAL_FLOORS_ERROR_MESSAGE") || "Please enter valid number of floors",
              }}
              maxlength={2}
              maxLength={2}
            />
          </LabelFieldPair>
        )}
        {/* <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t(config?.doorImage ? "EKYC_SUB_LOCALITY" : "ADDRESS_LINE1")}
            isMandatory={true}
            infoText={t("WS_ADDRESS_LINE1_INFO_MSG", config?.doorImage ? "Enter Sub-locality" : "Enter Address Line 1")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            optionKey="i18nKey"
            name="addressLine1"
            value={addressLine1}
            style={{ width: "100%" }}
            placeholder={config?.doorImage ? t("COMMON_ENTER_SUB_LOCALITY", "Enter sub-locality") : t("COMMON_ENTER_ADDRESS", "Enter address")}
            onChange={(e) => {
              setAddressLine1(e.target.value);
            }}
            disabled={disable}
            ValidationRequired={false}
          />
        </LabelFieldPair> */}
        {!config?.doorImage && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("ADDRESS_LINE2")}
              infoText={t("WS_ADDRESS_LINE2_INFO_MSG")}
            />
            <TextInput
              t={t}
              type={"text"}
              isMandatory={false}
              optionKey="i18nKey"
              name="addressLine2"
              value={addressLine2}
              style={{ width: "100%" }}
              placeholder={t("COMMON_ENTER_ADDRESS", "Enter address")}
              onChange={(e) => {
                setAddressLine2(e.target.value);
              }}
              disabled={disable}
              ValidationRequired={false}
            />
          </LabelFieldPair>
        )}
        {config?.doorImage && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("EKYC_DOOR_IMAGE")}
              isMandatory={true}
              infoText={t("WS_DOOR_IMAGE_INFO_MSG")}
            />
            <UploadFile
              onUpload={uploadFile}
              onDelete={() => {
                setDoorImage(null);
                setDoorImageId(null);
              }}
              id={"doorImage"}
              message={doorImage ? `1 ${t("COMMON_FILE_ADDED")}` : t("CS_COMMON_NO_FILE_SELECTED")}
              accept="image/*"
              buttonProps={{ label: t("CS_COMMON_CHOOSE_FILE") }}
            />
          </LabelFieldPair>
        )}
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("LANDMARK")}
            isMandatory={true}
            infoText={t("WS_LANDMARK_INFO_MSG")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            optionKey="i18nKey"
            name="landmark"
            value={landmark}
            style={{ width: "100%" }}
            placeholder={t("COMMON_ENTER_LANDMARK", "Enter landmark")}
            onChange={(e) => {
              setLandmark(e.target.value);
            }}
            disabled={disable}
            ValidationRequired={true}
            validation={{
              isRequired: false,
              pattern: "^[a-zA-Z0-9 ,\\.\\-\\/]+$",
              type: "text",
              // title: t("LANDMARK_ERROR_MESSAGE"),
            }}
          />
        </LabelFieldPair>
        {!props?.isVendor && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("LATITUDE_GEOTAG")}
              infoText={t("WS_LATITUDE_INFO_MSG")}
            />
            <TextInput
              t={t}
              type="text"
              isMandatory={false}
              name="latitude"
              value={latitude}
              onChange={(e) => {
                setLatitude(e.target.value);
              }}
              disabled={disable}
              style={{ width: "100%" }}
              placeholder={t("COMMON_ENTER_LATITUDE", "For example 28.6139")}
              ValidationRequired={true}
              validation={{
                required: false,
                pattern: "^-?[0-9]+(?:\\.[0-9]+)?$",
                type: "number",
                // title: t("SV_ADDRESS_PINCODE_INVALID"),
              }}
              step="any"
              className="form-field"
            />
          </LabelFieldPair>
        )}

        {!props?.isVendor && (
          <LabelFieldPair>
            <FieldLabelWithTooltip
              label={t("LONGITUDE_GEOTAG")}
              infoText={t("WS_LONGITUDE_INFO_MSG")}
            />
            <TextInput
              t={t}
              type="text"
              isMandatory={false}
              name="longitude"
              value={longitude}
              onChange={(e) => {
                setLongitude(e.target.value);
              }}
              disabled={disable}
              style={{ width: "100%" }}
              placeholder={t("COMMON_ENTER_LONGITUDE", "For example 77.2090")}
              ValidationRequired={true}
              validation={{
                required: false,
                pattern: "^-?[0-9]+(?:\\.[0-9]+)?$",
                type: "number",
                // title: t("SV_ADDRESS_PINCODE_INVALID"),
              }}
              step="any"
              className="form-field"
            />
          </LabelFieldPair>
        )}
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("COMMON_ASSEMBLY")}
            infoText={t("WS_ASSEMBLY_INFO_MSG")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            name="assembly"
            value={assembly}
            style={{ width: "100%" }}
            placeholder={t("COMMON_ENTER_ASSEMBLY", "Enter assembly")}
            onChange={(e) => setAssembly(e.target.value)}
            disabled={true}
          />
        </LabelFieldPair>
        {/* <LabelFieldPair>
              <CardLabel>
                {`${t("WARD")}`} <span className="check-page-link-button">*</span>
              </CardLabel>
              <TextInput
                t={t}
                type={"text"}
                isMandatory={false}
                name="ward"
                value={ward}
                style={{ width: "100%" }}
                placeholder={t("COMMON_ENTER_WARD", "Enter ward")}
                onChange={(e) => setWard(e.target.value)}
              />
            </LabelFieldPair> */}
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("COMMON_WARD")}
            infoText={t("WS_WARD_INFO_MSG")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            name="block"
            value={block}
            style={{ width: "100%" }}
            placeholder={t("COMMON_ENTER_WARD", "Enter ward")}
            onChange={(e) => setBlock(e.target.value)}
            disabled={true}
          />
        </LabelFieldPair>
        <LabelFieldPair>
          <FieldLabelWithTooltip
            label={t("COMMON_ZONE")}
            infoText={t("WS_ZONE_INFO_MSG")}
          />
          <TextInput
            t={t}
            type={"text"}
            isMandatory={false}
            name="zone"
            value={zone}
            style={{ width: "100%" }}
            placeholder={t("COMMON_ENTER_ZONE", "Enter zone")}
            onChange={(e) => setZone(e.target.value)}
            disabled={true}
          />
        </LabelFieldPair>
        {props?.showMapActualLocation && (
          <React.Fragment>
            <div>
              {!disable && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      setTempAssembly(actualAssembly);
                      setTempZone(actualZone);
                      setTempWard(actualWard);
                      setShowModal(true);
                    }}
                    style={{
                      color: "#000000",
                      textDecoration: "underline",
                      cursor: "pointer",
                      fontWeight: "600",
                    }}
                  >
                    {
                      t("WS_MAP_ACTUAL_LOCATION_INFO_MSG") && t("WS_MAP_ACTUAL_LOCATION_INFO_MSG") !== "WS_MAP_ACTUAL_LOCATION_INFO_MSG"
                        ? t("WS_MAP_ACTUAL_LOCATION_INFO_MSG")
                        : "Click to update actual Assembly, Ward, and Zone if they differ from the auto-filled location."
                    }
                  </a>
                  {/* <FieldLabelWithTooltip
                    label=""
                    style={{ margin: 0, width: "auto", gap: 0 }}
                    infoText={
                      t("WS_MAP_ACTUAL_LOCATION_INFO_MSG") && t("WS_MAP_ACTUAL_LOCATION_INFO_MSG") !== "WS_MAP_ACTUAL_LOCATION_INFO_MSG"
                        ? t("WS_MAP_ACTUAL_LOCATION_INFO_MSG")
                        : "Click to update actual Assembly, Ward, and Zone if they differ from the auto-filled location."
                    }
                  /> */}
                </div>
              )}
              {Boolean(
                (actualAssembly || actualZone || actualWard) &&
                !(
                  (!actualAssembly || actualAssembly === assembly) &&
                  (!actualZone || actualZone === zone) &&
                  (!actualWard || actualWard === block || actualWard === ward)
                )
              ) && (
                <div style={{ marginTop: "16px", padding: "16px", border: "1px solid #E3E3E3", backgroundColor: "#FAFAFA", borderRadius: "4px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", rowGap: "16px", columnGap: "32px" }}>
                    {actualAssembly && (
                      <div style={{ display: "flex" }}>
                        <span style={{ minWidth: "150px", color: "#505A5F", fontWeight: "400" }}>{t("COMMON_CURRENT_ASSEMBLY")}</span>
                        <span style={{ fontWeight: "500", color: "#0B0C0C", wordBreak: "break-word" }}>{actualAssembly}</span>
                      </div>
                    )}
                    {actualWard && (
                      <div style={{ display: "flex" }}>
                        <span style={{ minWidth: "150px", color: "#505A5F", fontWeight: "400" }}>{t("COMMON_CURRENT_WARD")}</span>
                        <span style={{ fontWeight: "500", color: "#0B0C0C", wordBreak: "break-word" }}>{actualWard}</span>
                      </div>
                    )}
                    {actualZone && (
                      <div style={{ display: "flex" }}>
                        <span style={{ minWidth: "150px", color: "#505A5F", fontWeight: "400" }}>{t("COMMON_CURRENT_ZONE")}</span>
                        <span style={{ fontWeight: "500", color: "#0B0C0C", wordBreak: "break-word" }}>
                          {t(zoneOptions.find((z) => z.code === actualZone)?.name || actualZone)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </React.Fragment>
        )}
      </FormStep>
      {showModal && (
        <Modal
          headerBarMain={t("MAP ACTUAL LOCATION") || "View Modal"}
          headerBarEnd={
            <div onClick={() => setShowModal(false)} style={{ cursor: "pointer", fontWeight: "bold", padding: "0 10px" }}>
              X
            </div>
          }
          actionCancelLabel={t("CANCEL")}
          actionClearLabel={t("CLEAR")}
          actionClearOnSubmit={(e) => {
            e?.preventDefault();
            setTempAssembly("");
            setTempZone("");
            setTempWard("");
          }}
          actionCancelOnSubmit={(e) => {
            e?.preventDefault();
            setShowModal(false);
          }}
          actionSaveLabel={t("SAVE")}
          actionSaveOnSubmit={(e) => {
            e?.preventDefault();
            setActualAssembly(tempAssembly);
            setActualZone(tempZone);
            setActualWard(tempWard);
            setShowModal(false);
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <LabelFieldPair>
              <FieldLabelWithTooltip
                label={t("COMMON_CURRENT_ASSEMBLY")}
                infoText={t("WS_ASSEMBLY_INFO_MSG")}
                placement="bottom"
              />
              <Dropdown
                className="form-field"
                selected={
                  assemblyOptions.find((a) => a.code === tempAssembly) ||
                  (tempAssembly ? { code: tempAssembly, i18nKey: tempAssembly, name: tempAssembly } : null)
                }
                disable={disable}
                select={(val) => {
                  setTempAssembly(val?.code || "");
                  setTempZone("");
                  setTempWard("");
                }}
                option={assemblyOptions}
                optionCardStyles={{ overflowY: "auto", maxHeight: "300px" }}
                optionKey="i18nKey"
                t={t}
                placeholder={t("COMMON_SELECT_ASSEMBLY", "Select assembly")}
              />
            </LabelFieldPair>

            <LabelFieldPair>
              <FieldLabelWithTooltip
                label={t("COMMON_CURRENT_ZONE")}
                infoText={t("WS_ZONE_INFO_MSG")}
                placement="bottom"
              />
              <Dropdown
                className="form-field"
                selected={zoneOptions.find((z) => z.code === tempZone) || (tempZone ? { code: tempZone, i18nKey: tempZone, name: tempZone } : null)}
                disable={disable || !tempAssembly}
                select={(val) => setTempZone(val?.code || "")}
                option={
                  tempAssembly && assemblyToZones[tempAssembly] ? zoneOptions.filter((z) => assemblyToZones[tempAssembly].includes(z.code)) : []
                }
                optionCardStyles={{ overflowY: "auto", maxHeight: "300px" }}
                optionKey="name"
                t={t}
                placeholder={t("COMMON_SELECT_ZONE", "Select zone")}
              />
            </LabelFieldPair>

            <LabelFieldPair>
              <FieldLabelWithTooltip
                label={t("COMMON_CURRENT_WARD")}
                infoText={t("WS_WARD_INFO_MSG")}
                placement="bottom"
              />
              <Dropdown
                className="form-field"
                selected={wardOptions.find((w) => w.code === tempWard) || (tempWard ? { code: tempWard, i18nKey: tempWard, name: tempWard } : null)}
                disable={disable || !tempAssembly}
                select={(val) => setTempWard(val?.code || "")}
                option={
                  tempAssembly && assemblyToWards[tempAssembly] ? wardOptions.filter((w) => assemblyToWards[tempAssembly].includes(w.code)) : []
                }
                optionCardStyles={{ overflowY: "auto", maxHeight: "300px" }}
                optionKey="i18nKey"
                t={t}
                placeholder={t("COMMON_SELECT_WARD", "Select ward")}
              />
            </LabelFieldPair>
          </div>
        </Modal>
      )}
      {toast && <Toast label={t(toast.message)} error={toast.type === "error"} onClose={() => setToast(null)} />}
    </React.Fragment>
  );
};

export default AddressDetails;