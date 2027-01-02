import { Surveys } from "../../services/elements/Surveys";
import useMutation from "../useMutation";

const useCreateSurveysDef = (filters, config) => {
  console.log("useCreateSurveysDef");

  return useMutation({ mutationFn: (filters) => Surveys.createSurvey(filters) });
};

export default useCreateSurveysDef;
