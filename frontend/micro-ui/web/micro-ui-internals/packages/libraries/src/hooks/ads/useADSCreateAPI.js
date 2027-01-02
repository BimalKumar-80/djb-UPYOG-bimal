import { useQuery } from "@tanstack/react-query";
import useMutation from "../useMutation";

import { ADSServices } from "../../services/elements/ADS"


// Custom hook for creating or updating ADS resources using react-query
export const useADSCreateAPI = (tenantId, type = true) => {
    // Return mutation for create or update based on the 'type' parameter
  if (type) {
   
    return useMutation({ mutationFn: (data) => 
      ADSServices.create(data, tenantId) });
    
  } 
  else {
    return useMutation({ mutationFn: (data) => ADSServices.update(data, tenantId) });
  }
};

export default useADSCreateAPI;
