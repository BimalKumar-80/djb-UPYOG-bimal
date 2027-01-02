import useMutation from "../useMutation";
import { FSMService } from "../../services/elements/FSM";

const useVehicleCreate = (tenantId) => {
  return useMutation({ mutationFn: (vendorData) => VehicleCreateActions(vendorData, tenantId) });
};

const VehicleCreateActions = async (vendorData, tenantId) => {
  try {
    const response = await FSMService.createVehicle(vendorData, tenantId);
    return response;
  } catch (error) {
    throw new Error(error?.response?.data?.Errors[0].message);
  }
};

export default useVehicleCreate;
