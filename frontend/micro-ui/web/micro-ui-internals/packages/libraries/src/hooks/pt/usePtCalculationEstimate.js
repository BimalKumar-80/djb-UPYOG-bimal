import { PTService } from "../../services/elements/PT";
import useMutation from "../useMutation";

const usePtCalculationEstimate = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => PTService.ptCalculationEstimate(data, tenantId) });
};

export default usePtCalculationEstimate;
