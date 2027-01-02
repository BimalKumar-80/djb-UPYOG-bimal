import { TLService } from "../../services/elements/TL";
import useMutation from "../useMutation";

const useTradeLicenseAPI = (tenantId, type = true) => {
  if(type){
  return useMutation({ mutationFn: (data) => TLService.create(data, tenantId) });
} else {
  return useMutation({ mutationFn: (data) => TLService.update(data, tenantId) });
}
};

export default useTradeLicenseAPI;
