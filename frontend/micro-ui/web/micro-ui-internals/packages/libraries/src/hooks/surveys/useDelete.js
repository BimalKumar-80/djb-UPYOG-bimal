import { Surveys } from "../../services/elements/Surveys";
import useMutation from "../useMutation";

const useDeleteSurveys = (filters, config) => {
  return useMutation({ mutationFn: (filters) => Surveys.delete(filters) });
};

export default useDeleteSurveys;
