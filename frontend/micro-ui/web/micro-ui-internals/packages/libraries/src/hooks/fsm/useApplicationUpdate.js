import useMutation from "../useMutation";
import { FSMService } from "../../services/elements/FSM";

const useApplicationUpdate = (tenantId) => {
  return useMutation({ mutationFn: (details) => FSMService.update(details, tenantId) });
};

export default useApplicationUpdate;
