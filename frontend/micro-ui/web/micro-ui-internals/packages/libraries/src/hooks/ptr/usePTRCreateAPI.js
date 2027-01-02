import { useQuery } from "@tanstack/react-query";
import useMutation from "../useMutation";
import { PTRService } from "../../services/elements/PTR";


export const usePTRCreateAPI = (tenantId, type = true) => {
 // return useMutation({ mutationFn: (data) => PTRService.create(data, tenantId) });
  if (type) {
    return useMutation({ mutationFn: (data) => PTRService.create(data, tenantId) });
  } 
  else {
    return useMutation({ mutationFn: (data) => PTRService.update(data, tenantId) });
  }
};

export default usePTRCreateAPI;
