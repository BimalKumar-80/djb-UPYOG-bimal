import { useMutation as useQueryMutation } from "@tanstack/react-query";

/** The reason the service gave. A workflow refusal arrives as text "[{id=null, ..., message=<reason>, description=null...}]". */
const getServiceMessage = (error) => {
  const message = error?.response?.data?.Errors?.[0]?.message;
  return message?.match?.(/message=(.*?), description=/)?.[1] || message;
};

/**
 * useMutation for all save hooks:
 * - a refused request comes back from Request as an Error object; it is thrown here,
 *   so that onError and isError work and no screen reports it as saved;
 *   its message is the reason given by the service, not "Request failed with status code 400"
 * - the query library calls "still being saved" isPending; the screens read it as isLoading
 */
const useMutation = ({ mutationFn, ...options }) => {
  const mutation = useQueryMutation({
    ...options,
    mutationFn: async (...args) => {
      const result = await mutationFn(...args);
      if (result instanceof Error) {
        result.message = getServiceMessage(result) || result.message;
        throw result;
      }
      return result;
    },
  });

  return { ...mutation, isLoading: mutation.isPending };
};

export default useMutation;
