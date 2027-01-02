import { useQuery } from "@tanstack/react-query";
import useMutation from "../useMutation";

import { ADSServices } from "../../services/elements/ADS"

// Custom hook for creating ADS resources using react-query
const useADSSlotSearch =  (tenantId, type = true) => {
   // Return mutation for create based on the 'type' parameter
  if (type) {
   
    return useMutation({ mutationFn: (data) => 
      ADSServices.slot_search(data, tenantId) });
    
  } 
  else {
    return useMutation({ mutationFn: (data) => ADSServices.update(data, tenantId) });
  }
};
export default useADSSlotSearch;
