import { PTService } from "../../services/elements/PT";
import useMutation from "../useMutation";

const usePropertyAssessment = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => PTService.assessmentCreate(data, tenantId) });
};

export default usePropertyAssessment;
