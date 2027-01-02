import { WSService } from "../../services/elements/WS";
import useMutation from "../useMutation";

const useWaterCreateAPI = (businessService = "WATER") => {
    return useMutation({ mutationFn: (data) => WSService.create(data, businessService) });
};

export default useWaterCreateAPI;