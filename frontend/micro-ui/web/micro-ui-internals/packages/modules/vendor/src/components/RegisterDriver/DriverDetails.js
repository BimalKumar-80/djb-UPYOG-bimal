import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Card,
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
  CloseSvg,
} from "@djb25/digit-ui-react-components";

import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import ConfirmationBox from "../../components/Confirmation";

const Heading = (props) => {
  return <h1 className="heading-m">{props.label}</h1>;
};

const CloseBtn = (props) => {
  return (
    <div onClick={props.onClick}>
      <CloseSvg />
    </div>
  );
};

const DriverDetails = () => {
  const tenantId = Digit.ULBService.getCurrentTenantId();

  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { id: dsoId } = useParams();

  const userInfo = Digit.UserService.getUser()?.info;
  const userType = userInfo?.type?.toLowerCase();

  const [displayMenu, setDisplayMenu] = useState(false);
  const [selectedAction, setSelectedAction] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showToast, setShowToast] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [selectedOption, setSelectedOption] = useState({});

  const { data: driverData, isLoading, refetch } = Digit.Hooks.fsm.useDriverDetails(tenantId, { ids: dsoId }, { staleTime: Infinity });

  const { data: vendorData } = Digit.Hooks.fsm.useDsoSearch(
    tenantId,
    {
      sortBy: "name",
      sortOrder: "ASC",
      status: "ACTIVE",
    },
    {},
  );

  const { mutate: mutateDriver } = Digit.Hooks.fsm.useDriverUpdate(tenantId);

  const { mutate: mutateVendor } = Digit.Hooks.fsm.useVendorUpdate(tenantId);

  function onActionSelect(action) {
    setSelectedAction(action);
    setDisplayMenu(false);
  }

  // Prepare vendor dropdown options
  useEffect(() => {
    if (vendorData) {
      const vendorList = vendorData.map((data) => data.dsoDetails);
      setVendors(vendorList);
    }
  }, [vendorData]);

  // Refetch driver details
  useEffect(() => {
    refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle selected actions
  useEffect(() => {
    switch (selectedAction) {
      case "DELETE":
      case "ADD_VENDOR":
      case "EDIT_VENDOR":
      case "DELETE_VENDOR":
        setShowModal(true);
        break;

      case "EDIT":
        navigate(`/digit-ui/${userType}/vendor/registry/modify-driver/${dsoId}`);
        break;

      case "HOME":
        if (userType === "citizen") {
          navigate("/digit-ui/citizen/vendor");
        } else {
          navigate(`/digit-ui/${userType}/vendor/search-vendor?selectedTabs=DRIVER`);
        }
        break;

      default:
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAction]);

  const closeToast = () => {
    setShowToast(null);
  };

  const closeModal = () => {
    setSelectedAction(null);
    setSelectedOption({});
    setShowModal(false);
  };

  // Handle modal action
  const handleModalAction = () => {
    switch (selectedAction) {
      case "DELETE":
        return handleDeleteDriver();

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

  // Delete driver
  const handleDeleteDriver = () => {
    const driverDetails = driverData?.[0]?.driverData;

    const formData = {
      driver: {
        ...driverDetails,
        status: "INACTIVE",
      },
    };

    mutateDriver(formData, {
      onError: (error) => {
        setShowToast({ key: "error", action: error?.message || error });
        setTimeout(closeToast, 5000);
      },

      onSuccess: () => {
        setShowToast({
          key: "success",
          action: "DELETE_DRIVER",
        });

        queryClient.invalidateQueries({
          queryKey: ["DSO_SEARCH"],
        });

        setTimeout(() => {
          closeToast();
          navigate("/digit-ui/employee/fsm/registry");
        }, 5000);
      },
    });

    setShowModal(false);
  };

  // Delete driver from vendor
  const handleDeleteVendor = () => {
    const dsoDetails = driverData?.[0]?.vendorDetails?.vendor?.[0];

    const getDriverVendorDetails = (dsoDetails?.drivers || []).map((data) =>
      data.id === dsoId ? { ...data, vendorDriverStatus: "INACTIVE" } : data,
    );

    const formData = {
      vendor: {
        ...dsoDetails,
        owner: {
          ...dsoDetails?.owner,
          gender: dsoDetails?.owner?.gender || "OTHERS",
        },
        drivers: getDriverVendorDetails,
      },
    };

    mutateVendor(formData, {
      onError: (error) => {
        setShowToast({ key: "error", action: error?.message || error });
        setTimeout(closeToast, 5000);
      },

      onSuccess: () => {
        setShowToast({
          key: "success",
          action: "DELETE_VENDOR",
        });

        queryClient.invalidateQueries({
          queryKey: ["FSM_VENDOR_SEARCH"],
        });

        refetch();
        setTimeout(closeToast, 5000);
      },
    });

    setShowModal(false);
  };

  // Add driver to vendor
  const handleAddVendor = () => {
    const dsoDetails = selectedOption;

    const driverDetails = {
      ...driverData?.[0]?.driverData,
      vendorDriverStatus: "ACTIVE",
    };

    const formData = {
      vendor: {
        ...dsoDetails,
        owner: {
          ...dsoDetails.owner,
          gender: dsoDetails.owner?.gender || "OTHERS",
        },
        drivers: dsoDetails.drivers ? [...dsoDetails.drivers, driverDetails] : [driverDetails],
      },
    };

    mutateVendor(formData, {
      onError: (error) => {
        setShowToast({ key: "error", action: error?.message || error });
        refetch();
        setTimeout(closeToast, 5000);
      },

      onSuccess: () => {
        setShowToast({
          key: "success",
          action: "ADD_VENDOR",
        });

        queryClient.invalidateQueries({
          queryKey: ["DSO_SEARCH"],
        });

        refetch();
        setTimeout(closeToast, 5000);
      },
    });

    setShowModal(false);
    setSelectedAction(null);
  };

  // Edit driver vendor
  const handleEditVendor = () => {
    const dsoDetails = selectedOption;

    const driverDetails = {
      ...driverData?.[0]?.driverData,
      vendorDriverStatus: "ACTIVE",
    };

    const formData = {
      vendor: {
        ...dsoDetails,
        owner: {
          ...dsoDetails.owner,
          gender: dsoDetails.owner?.gender || "OTHERS",
        },
        drivers: dsoDetails.drivers ? [...dsoDetails.drivers, driverDetails] : [driverDetails],
      },
    };

    mutateVendor(formData, {
      onError: (error) => {
        setShowToast({ key: "error", action: error?.message || error });
        setTimeout(closeToast, 5000);
      },

      onSuccess: () => {
        setShowToast({
          key: "success",
          action: "EDIT_VENDOR",
        });

        refetch();

        queryClient.invalidateQueries({
          queryKey: ["DSO_SEARCH"],
        });

        setTimeout(closeToast, 5000);
      },
    });

    setShowModal(false);
    setSelectedAction(null);
  };

  const modalHeading = () => {
    switch (selectedAction) {
      case "DELETE":
      case "DELETE_VENDOR":
        return "ES_FSM_REGISTRY_DELETE_POPUP_HEADER";

      case "ADD_VENDOR":
      case "EDIT_VENDOR":
        return "ES_FSM_REGISTRY_ADD_VENDOR_POPUP_HEADER";

      default:
        return "";
    }
  };

  const renderModalContent = () => {
    if (selectedAction === "DELETE" || selectedAction === "DELETE_VENDOR") {
      return <ConfirmationBox t={t} title="ES_FSM_REGISTRY_DELETE_TEXT" />;
    }

    if (selectedAction === "ADD_VENDOR" || selectedAction === "EDIT_VENDOR") {
      return (
        <React.Fragment>
          <CardText>{t("ES_FSM_REGISTRY_SELECT_VENODOR")}</CardText>

          <Dropdown t={t} option={vendors} value={selectedOption} selected={selectedOption} select={setSelectedOption} optionKey="name" />
        </React.Fragment>
      );
    }

    return null;
  };

  if (isLoading) {
    return <Loader type="details" />;
  }

  return (
    <React.Fragment>
      <div className="employee-form-content">
        <Card
          style={{
            position: "relative",
            backgroundColor: "#fff",
          }}
        >
          {driverData?.[0]?.employeeResponse?.map((detail, index) => (
            <React.Fragment key={index}>
              {index > 0 && (
                <CardSectionHeader
                  style={{
                    marginBottom: "16px",
                    marginTop: "32px",
                  }}
                >
                  {t(detail.title)}
                </CardSectionHeader>
              )}

              <Card className="card-with-background">
                <div className="additional-grid">
                  {detail?.values?.map((value, index) => {
                    return value?.type === "custom" ? (
                      <React.Fragment key={index}>
                        <div className="additional-label">{t(value.title)}</div>

                        <div
                          className="additional-value"
                          style={{
                            color: "#a82227",
                            display: "flex",
                            gap: "20px",
                            alignItems: "center",
                          }}
                        >
                          {t(value.value) || "N/A"}

                          {value.value === "ES_FSM_REGISTRY_DETAILS_ADD_VENDOR" && (
                            <span
                              className="add-details-link hover-button"
                              onClick={() => onActionSelect("ADD_VENDOR")}
                              style={{ cursor: "pointer" }}
                            >
                              <AddIcon fill="#a82227" />
                            </span>
                          )}

                          {value.value !== "ES_FSM_REGISTRY_DETAILS_ADD_VENDOR" && (
                            <React.Fragment>
                              <div
                                className="add-details-link hover-button"
                                onClick={() => onActionSelect("EDIT_VENDOR")}
                                style={{ cursor: "pointer" }}
                              >
                                <EditIcon />
                              </div>

                              <div
                                className="add-details-link hover-button"
                                onClick={() => onActionSelect("DELETE_VENDOR")}
                                style={{ cursor: "pointer" }}
                              >
                                <DeleteIcon className="delete" fill="#a82227" />
                              </div>
                            </React.Fragment>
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
          error={showToast.key === "error"}
          label={t(showToast.key === "success" ? `ES_FSM_REGISTRY_${showToast.action}_SUCCESS` : showToast.action, { nsSeparator: false })}
          onClose={closeToast}
        />
      )}

      <ActionBar style={{ zIndex: "19" }}>
        {displayMenu ? <Menu localeKeyPrefix="ES_FSM_REGISTRY_ACTION" options={["EDIT", "DELETE"]} t={t} onSelect={onActionSelect} /> : null}

        <SubmitBar label={t("ES_COMMON_TAKE_ACTION")} onSubmit={() => setDisplayMenu(!displayMenu)} />
      </ActionBar>
    </React.Fragment>
  );
};

export default DriverDetails;
