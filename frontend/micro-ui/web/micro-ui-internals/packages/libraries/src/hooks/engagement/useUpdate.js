import { Engagement } from "../../services/elements/Engagement";
import useMutation from "../useMutation";

const useUpdateDocument = (filters, config) => {
  return useMutation({ mutationFn: (filters) => Engagement.update(filters) });
};

export default useUpdateDocument;
