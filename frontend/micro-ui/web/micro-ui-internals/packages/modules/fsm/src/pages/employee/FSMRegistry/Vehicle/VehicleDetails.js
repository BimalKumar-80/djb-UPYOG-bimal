import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  Card,
  StatusTable,
  Row,
  SubmitBar,
  Loader,
  CardSectionHeader,
  ActionBar,
  Menu,
  Toast,
  EditIcon,
  DeleteIcon,
  Modal,
  CardText,
  Dropdown,
  AddIcon,
} from "@djb25/digit-ui-react-components";

import { useQueryClient } from "@tanstack/react-query";

import { useNavigate, useParams } from "react-router-dom";
import ConfirmationBox from "../../../../components/Confirmation";

const Heading = (props) => {
  return <h1 className="heading-m">{props.label}</h1>;
};

const Close = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF">
    <path d="M0 0h24v24H0V0z" fill="none" />
    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
  </svg>
);

const CloseBtn = (props) => {
  return (
    <div className="icon-bg-secondary" onClick={props.onClick}>
      <Close />
    </div>
  );
};

const VehicleDetails = (props) => {
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const registryRoute = `${props.parentRoute || "/digit-ui/employee/fsm"}/registry`;
  const queryClient = useQueryClient();
  const { id: vehicleNumber } = useParams();

  const [displayMenu, setDisplayMenu] = useState(false);
  const [selectedAction, setSelectedAction] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showToast, setShowToast] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [selectedOption, setSelectedOption] = useState({});
  const [vehicleId, setVehicleId] = useState(null);

  const {
    data: vehicleData,
    isLoading: isLoading,
    isSuccess: isVehicleSuccess,
    error: vehicleError,
    refetch,
  } = Digit.Hooks.fsm.useVehicleDetails(tenantId, { registrationNumber: vehicleNumber }, { staleTime: Infinity });

  useEffect(() => {
    if (!isLoading && vehicleData) {
      setVehicleId(vehicleData?.[0]?.vehicleData?.id);
    }
  }, [vehicleData, isLoading]);

  const {
    data: vendorData,
    isLoading: isVendorDataLoading,
    isSuccess: isVendorDataSuccess,
    error: vendorDataError,
  } = Digit.Hooks.fsm.useDsoSearch(tenantId, { sortBy: "name", sortOrder: "ASC", status: "ACTIVE" }, {});

  const {
    isLoading: isUpdateLoading,
    isError: vehicleUpdatError,
    data: updateResponse,
    error: updateError,
    mutate,
  } = Digit.Hooks.fsm.useUpdateVehicle(tenantId);

  const {
    isLoading: isVendorUpdateLoading,
    isError: isVendorUpdateError,
    data: vendorUpdateResponse,
    error: vendorUpdateError,
    mutate: mutateVendor,
  } = Digit.Hooks.fsm.useVendorUpdate(tenantId);

  function onActionSelect(action) {
    setSelectedAction(action);
    setDisplayMenu(false);
  }

  useEffect(() => {
    if (vendorData) {
      let vendors = vendorData.map((data) => data.dsoDetails);
      setVendors(vendors);
    }
  }, [vendorData]);

  useEffect(() => {
    refetch();
  }, []);

  useEffect(() => {
    switch (selectedAction) {
      case "DELETE":
      case "ADD_VENDOR":
      case "EDIT_VENDOR":
      case "DELETE_VENDOR":
        return setShowModal(true);
      case "EDIT":
        return navigate(`${registryRoute}/modify-vehicle/${vehicleNumber}`);
      case "HOME":
        return navigate(`${registryRoute}?selectedTabs=VEHICLE`);
      default:
        break;
    }
  }, [selectedAction, navigate, registryRoute, vehicleNumber]);

  const closeToast = () => {
    setShowToast(null);
  };

  const handleModalAction = () => {
    switch (selectedAction) {
      case "DELETE":
        return handleDelete();
      case "DELETE_VENDOR":
        return handleDeleteVendor();
      case "ADD_VENDOR":
        return handleAddVendor();
      case "EDIT_VENDOR":
        return handleEditVendor();
      default:
        break;
    }
  };

  const handleDelete = () => {
    let vehicleDetails = vehicleData?.[0]?.vehicleData;
    const formData = {
      vehicle: {
        ...vehicleDetails,
        status: "INACTIVE",
      },
    };

    mutate(formData, {
      onError: (error, variables) => {
        setShowToast({ key: "error", action: error?.message || error });
        setTimeout(closeToast, 5000);
      },
      onSuccess: (data, variables) => {
        setShowToast({ key: "success", action: "DELETE_VEHICLE" });
        queryClient.invalidateQueries({ queryKey: ["FSM_VEICLES_SEARCH"] });
        setTimeout(() => {
          closeToast();
          navigate(registryRoute);
        }, 5000);
      },
    });
    setShowModal(false);
  };

  const handleDeleteVendor = () => {
    let formData = {};
    let dsoDetails = vehicleData?.[0]?.vendorDetails?.vendor?.[0];
    let getVehicleVendorDetails = dsoDetails?.vehicles;

    getVehicleVendorDetails = getVehicleVendorDetails.map((data) => {
      if (data.id === vehicleId) {
        data.vendorVehicleStatus = "INACTIVE";
      }
      return data;
    });

    formData = {
      vendor: {
        ...dsoDetails,
        vehicles: getVehicleVendorDetails,
      },
    };

    mutateVendor(formData, {
      onError: (error, variables) => {
        setShowToast({ key: "error", action: error?.message || error });
        setTimeout(closeToast, 5000);
      },
      onSuccess: (data, variables) => {
        setShowToast({ key: "success", action: "DELETE_VENDOR" });
        queryClient.invalidateQueries({ queryKey: ["FSM_VENDOR_SEARCH"] });
        refetch();
        setTimeout(closeToast, 5000);
      },
    });
    setShowModal(false);
  };

  const handleAddVendor = () => {
    let dsoDetails = selectedOption;
    let vehicleDetails = vehicleData?.[0]?.vehicleData;
    vehicleDetails.vendorVehicleStatus = "ACTIVE";

    const formData = {
      vendor: {
        ...dsoDetails,
        vehicles: dsoDetails.vehicles ? [...dsoDetails.vehicles, vehicleDetails] : [vehicleDetails],
      },
    };

    mutateVendor(formData, {
      onError: (error, variables) => {
        setShowToast({ key: "error", action: error?.message || error });
        setTimeout(closeToast, 5000);
      },
      onSuccess: (data, variables) => {
        setShowToast({ key: "success", action: "ADD_VENDOR" });
        refetch();
        queryClient.invalidateQueries({ queryKey: ["DSO_SEARCH"] });
        setTimeout(closeToast, 5000);
      },
    });
    setShowModal(false);
    setSelectedAction(null);
  };

  const handleEditVendor = () => {
    let dsoDetails = selectedOption;
    let vehicleDetails = vehicleData?.[0]?.vehicleData;
    vehicleDetails.vendorVehicleStatus = "ACTIVE";

    const formData = {
      vendor: {
        ...dsoDetails,
        vehicles: dsoDetails.vehicles ? [...dsoDetails.vehicles, vehicleDetails] : [vehicleDetails],
      },
    };

    mutateVendor(formData, {
      onError: (error, variables) => {
        setShowToast({ key: "error", action: error?.message || error });
        setTimeout(closeToast, 5000);
      },
      onSuccess: (data, variables) => {
        setShowToast({ key: "success", action: "EDIT_VENDOR" });
        refetch();
        queryClient.invalidateQueries({ queryKey: ["DSO_SEARCH"] });
        setTimeout(closeToast, 5000);
      },
    });
    setShowModal(false);
    setSelectedAction(null);
  };

  const closeModal = () => {
    setSelectedAction(null);
    setSelectedOption({});
    setShowModal(false);
  };

  const modalHeading = () => {
    switch (selectedAction) {
      case "DELETE":
      case "DELETE_VENDOR":
        return "ES_FSM_REGISTRY_DELETE_POPUP_HEADER";
      case "ADD_VENDOR":
        return "ES_FSM_REGISTRY_ADD_VENDOR_POPUP_HEADER";
      case "EDIT_VENDOR":
        return "ES_FSM_REGISTRY_ADD_VENDOR_POPUP_HEADER";
      default:
        break;
    }
  };

  const renderModalContent = () => {
    if (selectedAction === "DELETE" || selectedAction === "DELETE_VENDOR") {
      return <ConfirmationBox t={t} title={"ES_FSM_REGISTRY_DELETE_TEXT"} />;
    }
    if (selectedAction === "ADD_VENDOR" || selectedAction === "EDIT_VENDOR") {
      return (
        <React.Fragment>
          <CardText>{t(`ES_FSM_REGISTRY_SELECT_VENODOR`)}</CardText>
          <Dropdown t={t} option={vendors} value={selectedOption} selected={selectedOption} select={setSelectedOption} optionKey={"name"} />
        </React.Fragment>
      );
    }
  };

  if (isLoading) {
    return <Loader type="details" />;
  }

  return !isLoading ? (
    <React.Fragment>
      <div className="employee-form-content">
        <Card style={{ position: "relative", backgroundColor: "#fff" }}>
          {vehicleData?.[0]?.employeeResponse?.map((detail, index) => (
            <React.Fragment key={index}>
              {index > 0 && <CardSectionHeader style={{ marginBottom: "16px", marginTop: "32px" }}>{t(detail.title)}</CardSectionHeader>}
              <Card className="card-with-background" style={{ margin: "10px 16px", padding: "20px" }}>
                <div className="additional-grid">
                  {detail?.values?.map((value, index) => {
                    return value?.type === "custom" ? (
                      <React.Fragment key={index}>
                        <div className="additional-label">{t(value.title)}</div>
                        <div className="additional-value" style={{ color: "#a82227", display: "flex", gap: "20px", alignItems: "center" }}>
                          {t(value.value) || "N/A"}
                          {value.value === "ES_FSM_REGISTRY_DETAILS_ADD_VENDOR" && (
                            <span
                              className="add-details-link hover-button"
                              onClick={() => onActionSelect("ADD_VENDOR")}
                              style={{ cursor: "pointer" }}
                            >
                              <AddIcon className="" fill="#a82227" />
                            </span>
                          )}
                          {value.value !== "ES_FSM_REGISTRY_DETAILS_ADD_VENDOR" && (
                            <div
                              className="add-details-link hover-button"
                              onClick={() => onActionSelect("EDIT_VENDOR")}
                              style={{ cursor: "pointer" }}
                            >
                              <EditIcon />
                            </div>
                          )}
                          {value.value !== "ES_FSM_REGISTRY_DETAILS_ADD_VENDOR" && (
                            <div
                              className="add-details-link hover-button"
                              onClick={() => onActionSelect("DELETE_VENDOR")}
                              style={{ cursor: "pointer" }}
                            >
                              <DeleteIcon className="delete" fill="#a82227" />
                            </div>
                          )}
                        </div>
                      </React.Fragment>
                    ) : (
                      <React.Fragment key={index}>
                        <div className="additional-label">{t(value.title)}</div>
                        <div className="additional-value">{t(value.value) || "N/A"}</div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </Card>
            </React.Fragment>
          ))}
        </Card>
      </div>
      {showModal && (
        <Modal
          headerBarMain={<Heading label={t(modalHeading())} />}
          headerBarEnd={<CloseBtn onClick={closeModal} />}
          actionCancelLabel={t("CS_COMMON_CANCEL")}
          actionCancelOnSubmit={closeModal}
          actionSaveLabel={t(selectedAction === "DELETE" || selectedAction === "DELETE_VENDOR" ? "ES_EVENT_DELETE" : "CS_COMMON_SUBMIT")}
          actionSaveOnSubmit={handleModalAction}
          formId="modal-action"
        >
          {selectedAction === "DELETE" || selectedAction === "DELETE_VENDOR" ? (
            renderModalContent()
          ) : (
            <Card style={{ boxShadow: "none" }}>{renderModalContent()}</Card>
          )}
        </Modal>
      )}
      {showToast && (
        <Toast
          error={showToast.key === "error" ? true : false}
          label={t(showToast.key === "success" ? `ES_FSM_REGISTRY_${showToast.action}_SUCCESS` : showToast.action, { nsSeparator: false })}
          onClose={closeToast}
        />
      )}
      <ActionBar style={{ zIndex: "19" }}>
        {displayMenu ? <Menu localeKeyPrefix={"ES_FSM_REGISTRY_ACTION"} options={["EDIT", "DELETE"]} t={t} onSelect={onActionSelect} /> : null}
        <SubmitBar label={t("ES_COMMON_TAKE_ACTION")} onSubmit={() => setDisplayMenu(!displayMenu)} />
      </ActionBar>
    </React.Fragment>
  ) : (
    <Loader />
  );
};

export default VehicleDetails;
