import { useQuery, useQueryClient } from "react-query";
import { WSService } from "../../services/elements/WS";

const useWSMeterAccountSearch = ({ tenantId, filters = {}, config = {} }) => {
  const queryClient = useQueryClient();
  const queryKey = ["WS_METER_ACCOUNT_SEARCH", tenantId, filters];

  const { isLoading, data, isError, isFetching } = useQuery(
    queryKey,
    () => WSService.searchMeterAccount({ tenantId, ...filters }),
    {
      ...config,
      select: (res) => {
        if (config.select) return config.select(res);
        const list =
          res?.meterAccounts ||
          res?.MeterAccounts ||
          res?.meterAccount ||
          res?.accounts ||
          res?.cases ||
          res?.data ||
          (Array.isArray(res) ? res : []);
        return {
          rows: Array.isArray(list) ? list : [],
          totalCount: res?.totalCount ?? (Array.isArray(list) ? list.length : 0),
        };
      },
    }
  );

  return {
    isLoading,
    isFetching,
    data,
    isError,
    revalidate: () => queryClient.invalidateQueries(queryKey),
  };
};

export default useWSMeterAccountSearch;
