import useMutation from "../useMutation";
import BPAREGApplicationUpdateActions from "../../services/molecules/OBPS/BPAREGApplicationUpdateActions";

const useBPAREGApplicationActions = (tenantId) => {
  return useMutation({ mutationFn: (applicationData) => BPAREGApplicationUpdateActions(applicationData, tenantId) });
};

export default useBPAREGApplicationActions;
