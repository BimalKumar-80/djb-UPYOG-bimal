import { PTService } from "../../services/elements/PT";
import useMutation from "../useMutation";

const usePropertyAPI = (tenantId, type = true) => {
  return useMutation({
    mutationFn: (data) => (type ? PTService.create(data, tenantId) : PTService.update(data, tenantId)),
  });
};

export default usePropertyAPI;
