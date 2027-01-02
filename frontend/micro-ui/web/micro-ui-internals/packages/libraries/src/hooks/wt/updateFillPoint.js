import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useUpdateFillPoint = (tenantId) => {
  return useMutation({ mutationFn: (data) => WTService.updateFillPoint(data, tenantId) });
};

export default useUpdateFillPoint;
