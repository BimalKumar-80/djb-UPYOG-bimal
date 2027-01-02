import useMutation from "../useMutation";

const useUpdateEvent = () => {
  return useMutation({ mutationFn: eventData => Digit.EventsServices.Update(eventData) })
}

export default useUpdateEvent; 