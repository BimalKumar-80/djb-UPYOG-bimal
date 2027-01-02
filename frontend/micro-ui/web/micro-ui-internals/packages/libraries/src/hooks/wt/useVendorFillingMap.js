import { useQueryClient } from "@tanstack/react-query";
import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

const useVendorFillingMap = (tenantId, config = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (details) =>
      WTService.VendorFillingMap(details, tenantId),

    ...config,

    onSuccess: (...args) => {
      queryClient.invalidateQueries({
        queryKey: ["FIXED_POINT_SEARCH", tenantId],
      });

      config.onSuccess?.(...args);
    },
  });
};

export default useVendorFillingMap;