import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useUpdateEmergencyBooking = (tenantId) => {
  return useMutation({ mutationFn: (data) => WTService.updateEmergency(data, tenantId) });
};

export default useUpdateEmergencyBooking;
