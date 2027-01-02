import useMutation from "../useMutation";
import { FSMService } from "../../services/elements/FSM";
const useVehicleTripCreate = () => {
    return useMutation({ mutationFn: (details) => FSMService.vehicleTripCreate(details) });
};
export default useVehicleTripCreate;