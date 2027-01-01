/*
 * Takes the place of ajv in the library. The library only uses it when enableValidation is on, but prepares it always
 * and needs "unsafe-eval" for that. The events are checked by egov-telemetry.
 */
export default class NoValidation {
  getSchema() {
    return undefined;
  }
}
