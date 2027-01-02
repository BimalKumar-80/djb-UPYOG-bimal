import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useUpdateFillingPointLocality = (tenantId) => {
  return useMutation({ mutationFn: (data) => WTService.UpdateFillPointLocality(data, tenantId) });
};

export default useUpdateFillingPointLocality;
