/**
 * Connects TextInput, TextArea and MobileNumber to react-hook-form.
 * Those boxes take the element as "inputRef", and MobileNumber reports the typed text instead of an event.
 *
 *   <TextInput {...Digit.Utils.formField(register, "billNo", { required: true })} />
 */
const formField = (register, name, rules, onChange) => {
  const { ref, onChange: saveValue, ...field } = register(name, rules);
  return {
    ...field,
    inputRef: ref,
    onChange: (change) => {
      saveValue(change?.target ? change : { type: "change", target: { name, value: change } });
      onChange?.(change);
    },
  };
};

export default formField;
