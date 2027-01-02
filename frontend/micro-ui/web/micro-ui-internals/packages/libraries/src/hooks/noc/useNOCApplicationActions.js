import useMutation from "../useMutation";
import ApplicationUpdateActions from "../../services/molecules/NOC/ApplicationUpdateActions";

const useNOCApplicationActions = (tenantId) => {
  return useMutation({ mutationFn: (applicationData) => ApplicationUpdateActions(applicationData, tenantId) });
};

export default useNOCApplicationActions;