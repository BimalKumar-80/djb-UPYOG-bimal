import { useMutation as useQueryMutation } from "@tanstack/react-query";

/**
 * useMutation for all save hooks:
 * - a refused request comes back from Request as an Error object; it is thrown here,
 *   so that onError and isError work and no screen reports it as saved
 * - the query library calls "still being saved" isPending; the screens read it as isLoading
 */
const useMutation = ({ mutationFn, ...options }) => {
  const mutation = useQueryMutation({
    ...options,
    mutationFn: async (...args) => {
      const result = await mutationFn(...args);
      if (result instanceof Error) throw result;
      return result;
    },
  });

  return { ...mutation, isLoading: mutation.isPending };
};

export default useMutation;
