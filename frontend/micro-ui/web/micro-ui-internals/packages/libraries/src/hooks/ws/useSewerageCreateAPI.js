import { WSService } from "../../services/elements/WS";
import useMutation from "../useMutation";

const useSewerageCreateAPI = (businessService = "WATER") => {
    return useMutation({ mutationFn: (data) => WSService.create(data, businessService) });
};

export default useSewerageCreateAPI;