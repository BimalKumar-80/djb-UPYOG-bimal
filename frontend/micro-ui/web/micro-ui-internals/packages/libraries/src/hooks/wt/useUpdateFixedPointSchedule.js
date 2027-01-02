import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useUpdateFixedPointSchedule = (tenantId) => {
  return useMutation({ mutationFn: (data) => WTService.UpdateFixedPointSchedule(data, tenantId) });
};

export default useUpdateFixedPointSchedule;
