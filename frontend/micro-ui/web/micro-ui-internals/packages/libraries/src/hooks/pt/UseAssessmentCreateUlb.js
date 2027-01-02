import { PTService } from "../../services/elements/PT";
import useMutation from "../useMutation";

const UseAssessmentCreateUlb = (tenantId, config = {}) => {
  console.log("Using AssessmentCreateUlb",tenantId)
  return useMutation({ mutationFn: (data) => PTService.assessmentCreateUlb(data, tenantId) });
};

export default UseAssessmentCreateUlb;
