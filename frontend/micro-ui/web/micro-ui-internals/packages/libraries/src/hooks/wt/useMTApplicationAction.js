import useMutation from "../useMutation";
import ApplicationUpdateActionsMT from "../../services/molecules/WT/ApplicationUpdateActionMT";

/* Hook for Mobile Toilet (MT) application updates.  
 * Uses `ApplicationUpdateActionsMT` to handle updates based on tenantId.  
 * Returns a object for triggering and managing the update process.  
 */
const useMTApplicationAction = (tenantId) => {
  return useMutation({ mutationFn: (applicationData) => ApplicationUpdateActionsMT(applicationData, tenantId) });
};

export default useMTApplicationAction;
