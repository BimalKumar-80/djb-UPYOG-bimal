# egov-telemetry

### Parts

| Folder | State |
|---|---|
| `telemetry-client` | The browser script |
| `egov-telemetry-kafka-streams` | Receives and processes the events. This is the part to deploy |

The parts of UPYOG that are not needed here were removed: the image of the separate Sunbird server (the service receives the events itself) and the Spark job `egov-telemetry-batch-process` (Java 8, Elasticsearch 6). They are in the git history.

### Another tool

The UI loads the tool named in `TELEMETRY_PROVIDER` of `globalConfigs`: `egov` for this service or `matomo` for a Matomo server. Without it nothing is loaded.
