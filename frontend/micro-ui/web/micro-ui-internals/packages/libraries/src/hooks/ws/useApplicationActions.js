import useMutation from "../useMutation";
import ApplicationUpdateActions from "../../services/molecules/WS/ApplicationUpdateActions";

const useApplicationActions = (businessService) => {
  return useMutation({ mutationFn: (applicationData) => ApplicationUpdateActions(applicationData, businessService) });
};

export default useApplicationActions;
