import { useQuery, useMutation } from "@tanstack/react-query";
import { VendorService } from "../../services/elements/EmpVendor";



const useVendorAdditionaldetailsAPI = (tenantId) => {
  // return useQuery(["EMP_VENDOR_ADDITIONAL_DETAILS_CREATE", filters], () => VendorService.createVendorAdditionaldetails(tenantId, filters), config);

  return useMutation({ mutationFn: (data) => VendorService.createVendorAdditionaldetails(data, tenantId) });


};

export default useVendorAdditionaldetailsAPI;