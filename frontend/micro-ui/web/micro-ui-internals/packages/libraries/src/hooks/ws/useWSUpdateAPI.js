import { WSService } from "../../services/elements/WS";
import useMutation from "../useMutation";

const useWSUpdateAPI = (businessService = "WATER") => {
    return useMutation({ mutationFn: (data) =>  WSService.update(data, businessService) });
};

export default useWSUpdateAPI;