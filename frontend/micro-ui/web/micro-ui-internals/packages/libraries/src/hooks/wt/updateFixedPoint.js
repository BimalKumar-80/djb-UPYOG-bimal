import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useUpdateFixedPoint = (tenantId) => {
  return useMutation({ mutationFn: (data) => WTService.UpdateFixedPoint(data, tenantId) });
};

export default useUpdateFixedPoint;
