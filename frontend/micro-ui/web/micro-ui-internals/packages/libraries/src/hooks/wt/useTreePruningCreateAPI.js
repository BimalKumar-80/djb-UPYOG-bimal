import useMutation from "../useMutation";
import { TPService } from "../../services/elements/TP";
export const useTreePruningCreateAPI = (tenantId, type = true) => {
  return useMutation({
    mutationFn: (data) => (type ? TPService.create(data, tenantId) : TPService.update(data, tenantId)),
  });
};

export default useTreePruningCreateAPI;
