import { Engagement } from "../../services/elements/Engagement";
import useMutation from "../useMutation";

const useCreateDocument = (filters, config) => {
  return useMutation({ mutationFn: (filters) => Engagement.create(filters) });
};

export default useCreateDocument;
