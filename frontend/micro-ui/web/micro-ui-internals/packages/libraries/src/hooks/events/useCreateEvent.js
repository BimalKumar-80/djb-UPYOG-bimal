import useMutation from "../useMutation";

const useCreateEvent = () => {
  return useMutation({ mutationFn: eventData => Digit.EventsServices.Create(eventData) })
}

export default useCreateEvent; 