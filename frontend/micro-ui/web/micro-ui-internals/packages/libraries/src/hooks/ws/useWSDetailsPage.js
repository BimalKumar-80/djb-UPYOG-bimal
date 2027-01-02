import { WSSearch } from "../../services/molecules/WS/Search";
import { useQuery } from "@tanstack/react-query";

const useWSDetailsPage = (t, tenantId, applicationNumber, serviceType, userInfo, config = {}) => {
  return useQuery(
    { queryKey: ["APPLICATION_WS_SEARCH", "WNS_SEARCH", applicationNumber, serviceType, userInfo, config], queryFn: () => WSSearch.applicationDetails(t, tenantId, applicationNumber, serviceType, userInfo), enabled: !!applicationNumber, ...config }
  );
};

export default useWSDetailsPage;
