import useMutation from "../useMutation";
import { FSMService } from "../../services/elements/FSM";

const useVehicleUpdate = () => {
  return useMutation({ mutationFn: (details) => FSMService.vehicleUpdate(details) });
};

export default useVehicleUpdate;
