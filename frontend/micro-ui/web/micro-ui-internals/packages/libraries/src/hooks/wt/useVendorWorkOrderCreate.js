import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

export const useVendorWorkOrderCreate = (tenantId) => {
  return useMutation({ mutationFn: (data) => WTService.createWorkOrder(data, tenantId) });
};

export default useVendorWorkOrderCreate;
