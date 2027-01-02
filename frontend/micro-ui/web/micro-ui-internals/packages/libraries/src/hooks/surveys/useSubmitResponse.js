import { Surveys } from "../../services/elements/Surveys";
import useMutation from "../useMutation";

const useSubmitResponse = (filters, config) => {
    return useMutation({ mutationFn: (filters) => Surveys.submitResponse(filters) });
};

export default useSubmitResponse;
