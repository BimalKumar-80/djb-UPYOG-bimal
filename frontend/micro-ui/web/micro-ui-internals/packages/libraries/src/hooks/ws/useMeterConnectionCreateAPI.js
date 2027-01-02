import { WSService } from "../../services/elements/WS";
import useMutation from "../useMutation";

const useMeterReadingCreateAPI = (businessService = "WS") => {
    return useMutation({ mutationFn: (data) => WSService.meterConnectioncreate(data, businessService) });
};

export default useMeterReadingCreateAPI; 