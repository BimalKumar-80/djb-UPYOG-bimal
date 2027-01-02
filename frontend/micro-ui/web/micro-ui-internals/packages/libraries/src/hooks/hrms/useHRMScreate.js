import useMutation from "../useMutation";
import HrmsService from "../../services/elements/HRMS";

export const useHRMSCreate = (tenantId, config = {}) => {
  return useMutation({
    mutationFn: (data) => HrmsService.create(data, tenantId),
    ...config,
  });
};

export default useHRMSCreate;