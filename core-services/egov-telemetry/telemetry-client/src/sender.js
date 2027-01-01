import { $t, DeviceService } from "@project-sunbird/telemetry-sdk";

/*
 * The library looks up the device id at the first event and sends that event late. The id is therefore looked up
 * here first, and the events wait for it, so they always leave in the right order.
 */
let deviceId;
const waiting = [];

DeviceService.getFingerPrint().then(id => {
  deviceId = id;
  waiting.splice(0).forEach(run);
});

function run(action) {
  try {
    action();
  } catch (err) {
    console.warn("Telemetry: " + err.message);
  }
}

function whenReady(action) {
  if (deviceId) {
    run(action);
  } else {
    waiting.push(action);
  }
}

export function start(config, contentId, contentVersion, data, options) {
  whenReady(() =>
    $t.start(Object.assign({}, config, { did: deviceId }), contentId, contentVersion, data, options)
  );
}

export function summary(data, options) {
  whenReady(() => $t.summary(data, options));
}

export function end(data, options) {
  whenReady(() => $t.end(data, options));
}

/*
 * A normal request is cancelled when the page closes. The browser still delivers a beacon after that.
 */
export function sendWhileClosing(action) {
  const config = $t.config;
  if (!deviceId || !config || !navigator.sendBeacon) {
    action();
    return;
  }
  config.dispatcher = {
    dispatch: message =>
      navigator.sendBeacon(
        config.host + config.endpoint,
        new Blob([JSON.stringify(message)], { type: "application/json" })
      )
  };
  try {
    action();
    $t.syncEvents();
  } finally {
    config.dispatcher = undefined;
  }
}
