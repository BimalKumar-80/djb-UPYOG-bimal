window.jQuery = window.jQuery || require("jquery");
import exec from "script-loader!../vendor/telemetryLibrary.js";
import TelemetryManager from "./telemetry-class";
import "./polyfill";

function findParent(element, elementType) {
  if (element === null) {
    return undefined;
  }
  if (element.nodeName === elementType) {
    return element;
  }
  return findParent(element.parentElement, elementType);
}

var telemetryManager = new TelemetryManager();

function urlChanged(URL, end = false) {
  safely(() => telemetryManager.resetTelemetries(URL, end));
}

// A problem in here must never stop the page or the navigation
function safely(action) {
  try {
    return action();
  } catch (err) {
    console.warn("Telemetry: " + err.message);
  }
}

function getFieldKey(inputElement) {
  let fieldKey = inputElement.id;
  if (inputElement.type === "radio") {
    fieldKey = inputElement.name + "-radio";
  }
  return fieldKey;
}

// The length of a password or OTP helps an attacker
function isSecret(inputElement) {
  return (
    inputElement.type === "password" ||
    inputElement.autocomplete === "one-time-code" ||
    inputElement.maxLength === 1 ||
    /passw|passcode|otp|mpin|cvv/i.test(inputElement.id + " " + inputElement.name)
  );
}

function getFormKey(inputElement) {
  let formElement = findParent(inputElement, "FORM");
  if (formElement) {
    let formKey = (formElement.id || "FormKeyNotSpecified") + "-form";
    return formKey;
  }
  return undefined;
}

function getFormTelemetryObject(formKey) {
  let formTelemetryObject = telemetryManager.getTelemetryObject(formKey);
  if (formTelemetryObject === undefined) {
    formTelemetryObject = telemetryManager.createFormTelemetry(
      formKey,
      window.location.href
    );
  }
  return formTelemetryObject;
}

// Field focus and blur events
window.document.addEventListener(
  "focus",
  event => safely(() => {
    telemetryManager.pauseBackgroundForms();
    let inputElement = findParent(event.target, "INPUT");
    if (inputElement) {
      let fieldKey = getFieldKey(inputElement);
      let formKey = getFormKey(inputElement);
      if (formKey) {
        let formTelemetryObject = getFormTelemetryObject(formKey);
        formTelemetryObject.fieldInteractionStart(fieldKey);
      }
    }
  }),
  true
);

window.document.addEventListener(
  "blur",
  event => safely(() => {
    let inputElement = findParent(event.target, "INPUT");
    if (inputElement) {
      let fieldKey = getFieldKey(inputElement);
      let formKey = getFormKey(inputElement);
      if (formKey) {
        let formTelemetryObject = telemetryManager.getTelemetryObject(formKey);
        if (formTelemetryObject) {
          formTelemetryObject.fieldInteractionEnded(
            fieldKey,
            isSecret(inputElement) ? -1 : inputElement.value.length
          );
        }
      }
    }
  }),
  true
);

window.addEventListener("submit", event => safely(() => {
  let formKey = getFormKey(event.target);
  let formTelemetryObject = telemetryManager.getTelemetryObject(formKey);
  if (formTelemetryObject) {
    formTelemetryObject.submit();
    telemetryManager.deleteTelemetry(formKey);
  }
}));

// Page load and unload events
if (document.readyState === "complete") {
  urlChanged(window.location.href);
} else {
  window.addEventListener("load", event => {
    urlChanged(window.location.href);
  });
}
window.addEventListener("beforeunload", event => {
  urlChanged(undefined, true);
});

// Window background and foreground event
window.addEventListener("focus", event => {
  safely(() => telemetryManager.resumeAll());
});
window.addEventListener("blur", event => {
  safely(() => telemetryManager.pauseAll());
});

//Updated url methods after removing '?.....' and 'hostname'

// handle URL change on pressing back and forward buttons
window.addEventListener("popstate", function(event) {
  let fullURL = event.currentTarget.location.href;
  urlChanged(fullURL);
});

// handle URL change on user clicks inside pages
(function(history) {
  const pushState = history.pushState;
  history.pushState = function(state) {
    if (typeof history.onpushstate === "function") {
      history.onpushstate({ state: state });
    }
    const before = window.location.href;
    const result = pushState.apply(history, arguments);
    if (window.location.href !== before) {
      urlChanged(window.location.href);
    }
    return result;
  };
})(window.history);
