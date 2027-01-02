import useMutation from "../useMutation";
import ApplicationUpdateActionsBillAmendUpdate from "../../services/molecules/WS/ApplicationUpdateActionsBillAmendUpdate";

const useApplicationActionsBillAmendUpdate = () => {
    return useMutation({ mutationFn: (applicationData) => ApplicationUpdateActionsBillAmendUpdate(applicationData) });
};

export default useApplicationActionsBillAmendUpdate;
