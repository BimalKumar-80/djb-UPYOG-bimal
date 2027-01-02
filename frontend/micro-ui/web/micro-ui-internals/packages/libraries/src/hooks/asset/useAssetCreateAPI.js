import { useQuery } from "@tanstack/react-query";
import useMutation from "../useMutation";

import { ASSETService } from "../../services/elements/ASSET"



export const useAssetCreateAPI = (tenantId, type = true) => {
  if (type) {
    return useMutation({ mutationFn: (data) => ASSETService.create(data, tenantId) });
  } 
  else {
    return useMutation({ mutationFn: (data) => ASSETService.update(data, tenantId) });
  }
};

export default useAssetCreateAPI;
