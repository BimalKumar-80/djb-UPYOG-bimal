import { Engagement } from "../../services/elements/Engagement";
import useMutation from "../useMutation";

const useDelteDocument = (filters, config) => {
  return useMutation({ mutationFn: (filters) => Engagement.delete(filters) });
};

export default useDelteDocument;
