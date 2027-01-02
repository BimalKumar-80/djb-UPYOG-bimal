import { Surveys } from "../../services/elements/Surveys";
import useMutation from "../useMutation";

const useSubmitSurveyResponse = (filters, config) => {
    return useMutation({ mutationFn: (filters) => Surveys.submitSurveyResponse(filters) });
};

export default useSubmitSurveyResponse;
