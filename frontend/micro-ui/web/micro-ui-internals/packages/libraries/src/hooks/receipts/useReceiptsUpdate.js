import useMutation from "../useMutation";
import ReceiptsService from "../../services/elements/Receipts";

export const useReceiptsUpdate = (tenantId, businessService) => {
  return useMutation({ mutationFn: (data) => ReceiptsService.update(data, tenantId, businessService) });
};

export default useReceiptsUpdate;
