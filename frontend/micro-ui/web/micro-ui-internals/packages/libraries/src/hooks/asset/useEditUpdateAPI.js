import { useQuery } from "@tanstack/react-query";
import useMutation from "../useMutation";

import { ASSETService } from "../../services/elements/ASSET"



export const useEditUpdateAPI = (tenantId, type = true) => {
  if (type) {
    return useMutation({ mutationFn: (data) => ASSETService.update(data, tenantId) });
  } 
  else {
    return useMutation({ mutationFn: (data) => ASSETService.create(data, tenantId) });
  }
};

export default useEditUpdateAPI;
