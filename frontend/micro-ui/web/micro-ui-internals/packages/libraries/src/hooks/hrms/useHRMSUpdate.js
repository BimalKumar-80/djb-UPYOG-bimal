import useMutation from "../useMutation";
import HrmsService from "../../services/elements/HRMS";

export const useHRMSUpdate = (tenantId, config = {}) => {
  return useMutation({
    mutationFn: (data) => HrmsService.update(data, tenantId),
    ...config,
  });
};

export default useHRMSUpdate;