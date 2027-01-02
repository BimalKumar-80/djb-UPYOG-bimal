import { Engagement } from "../../services/elements/Engagement";
import { useQuery } from "@tanstack/react-query";
import useMutation from "../useMutation";

const useSearch = (filters, config) => {
  return useQuery({ queryKey: ["search_engagement", filters?.name, filters?.category, filters?.tenantIds, filters?.postedBy, filters?.offset, filters?.limit], queryFn: () => Engagement.search(filters), ...config });
};

export default useSearch;
