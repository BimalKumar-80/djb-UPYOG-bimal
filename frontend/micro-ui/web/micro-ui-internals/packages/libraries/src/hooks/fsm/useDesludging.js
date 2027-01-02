import { FileDesludging } from "../../services/molecules/FSM/FileDesludging";
import { useQuery } from "@tanstack/react-query";
import useMutation from "../useMutation";

const useDesludging = (tenantId, config = {}) => {
  return useMutation({ mutationFn: (data) => FileDesludging.create(tenantId, data) });
};

export default useDesludging;
