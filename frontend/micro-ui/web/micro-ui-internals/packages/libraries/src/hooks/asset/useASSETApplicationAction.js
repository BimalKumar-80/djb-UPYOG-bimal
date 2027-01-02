import useMutation from "../useMutation";

import ApplicationUpdateActionsASSET from "../../services/molecules/ASSET/ApplicationUpdateActionsASSET";

const useASSETApplicationAction = (tenantId) => {
  
  return useMutation({ mutationFn: (applicationData) =>{
    console.log("applicationData in hook",applicationData);
    ApplicationUpdateActionsASSET(applicationData, tenantId)} } );
};



export default useASSETApplicationAction;
