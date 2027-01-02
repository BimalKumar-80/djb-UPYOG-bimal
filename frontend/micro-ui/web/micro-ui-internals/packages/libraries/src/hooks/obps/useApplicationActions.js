import useMutation from "../useMutation";
import ApplicationUpdateActions from "../../services/molecules/OBPS/ApplicationUpdateActions";

const useApplicationActions = (tenantId) => {
  return useMutation({ mutationFn: (applicationData) => ApplicationUpdateActions(applicationData, tenantId) });
};

export default useApplicationActions;
