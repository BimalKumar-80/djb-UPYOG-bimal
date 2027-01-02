import { useQuery, useQueryClient } from "@tanstack/react-query";
import useMutation from "./useMutation";
import { AddressService } from "../services/address";

const useAddress = (details, tenantId, config = {}) => {
  const queryClient = useQueryClient();

  // 🔹 GET Address
  const { isLoading, error, data } = useQuery({ queryKey: ["address", details], queryFn: () => AddressService.getAddress(details, tenantId),
    enabled: !!details, // prevents unnecessary API calls
    ...config }
  );

  // 🔹 CREATE Address
  const createAddress = useMutation({ mutationFn: (payload) => AddressService.create(payload, tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["address"] });
    } }
  );

  // 🔹 UPDATE Address
  const updateAddress = useMutation({ mutationFn: (payload) => AddressService.update(payload, tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["address"] });
    } }
  );

  return {
    isLoading,
    error,
    data,
    createAddress,
    updateAddress
  };
};

export default useAddress;
