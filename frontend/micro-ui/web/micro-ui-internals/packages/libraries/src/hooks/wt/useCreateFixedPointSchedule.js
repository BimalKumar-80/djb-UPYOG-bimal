import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useCreateFixedPointSchedule = (tenantId) => {
  return useMutation({ mutationFn: (data) => WTService.CreateFixedPointSchedule(data, tenantId) });
};

export default useCreateFixedPointSchedule;
