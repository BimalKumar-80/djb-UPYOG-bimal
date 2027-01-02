import { Surveys } from "../../services/elements/Surveys";
import useMutation from "../useMutation";

const useCreateSurveys = (filters, config) => {
  return useMutation({ mutationFn: (filters) => Surveys.create(filters) });
};

export default useCreateSurveys;
