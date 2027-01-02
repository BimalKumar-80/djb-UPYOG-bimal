import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useCreateFillPoint = (tenantId, type = true) => {
  return useMutation({ mutationFn: (data) => WTService.CreateFillPoint(data, tenantId) });
};

export default useCreateFillPoint;
