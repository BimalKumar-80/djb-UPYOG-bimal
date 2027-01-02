import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useCreateFixedPoint = (tenantId, type = true) => {
  return useMutation({ mutationFn: (data) => WTService.CreateFixedPoint(data, tenantId) });
};

export default useCreateFixedPoint;
