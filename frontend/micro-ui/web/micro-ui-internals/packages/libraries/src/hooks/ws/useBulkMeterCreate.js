import { WSService } from "../../services/elements/WS";
import useMutation from "../useMutation";

const useBulkMeterReadingCreateAPI = (businessService = "WS") => {
    return useMutation({ mutationFn: (data) => WSService.bulkMeterConnectioncreate(data, businessService) });
};

export default useBulkMeterReadingCreateAPI; 