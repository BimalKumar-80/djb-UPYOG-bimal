# egov-telemetry

### Parts

| Folder | State |
|---|---|
| `telemetry-client` | The browser script |
| `egov-telemetry-kafka-streams` | Receives and processes the events. This is the part to deploy |
| `telemetry`, `telemetry-service` | Image of the separate Sunbird service. Not needed any more |
| `egov-telemetry-batch-process` | Old Spark job for sessions on Java 8 and Elasticsearch 6. Not upgraded, does not work with Elasticsearch 8 |
