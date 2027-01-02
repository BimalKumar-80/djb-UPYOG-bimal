import { Surveys } from "../../services/elements/Surveys";
import useMutation from "../useMutation";

const useShowResults = (filters, config) => {
  return useMutation({ mutationFn: (filters) => Surveys.showResults(filters) });
};

export default useShowResults;
