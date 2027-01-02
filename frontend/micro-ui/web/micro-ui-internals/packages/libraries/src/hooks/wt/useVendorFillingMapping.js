import { useQueryClient } from "@tanstack/react-query";
import useMutation from "../useMutation";
import { WTService } from "../../services/elements/WT";

const useVendorFillingMapping = (tenantId, config = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (details) =>
      WTService.fixedFillingMapping(details, tenantId),

    ...config,

    onSuccess: (...args) => {
      queryClient.invalidateQueries({
        queryKey: ["FIXED_POINT_SEARCH", tenantId],
      });

      config.onSuccess?.(...args);
    },
  });
};

export default useVendorFillingMapping;