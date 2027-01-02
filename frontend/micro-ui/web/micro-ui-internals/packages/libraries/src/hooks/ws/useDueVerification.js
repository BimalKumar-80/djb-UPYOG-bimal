import useMutation from "../useMutation";
import { WSService } from "../../services/elements/WS";

const useDueVerification = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => WSService.dueVerification(data, { tenantId }), ...config });
};

export default useDueVerification;
