import { Surveys } from "../../services/elements/Surveys";
import useMutation from "../useMutation";

const useUpdateSurvey = (filters, config) => {
  console.log("updateSurvey")
  return useMutation({ mutationFn: (filters) => Surveys.updateSurvey(filters) });
};

export default useUpdateSurvey;
