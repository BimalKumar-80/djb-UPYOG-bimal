# egov-telemetry-kafka-streams

Receives the events of the browser script (`telemetry-client`), checks them and hands them to egov-indexer.

### Flow

1. The browser sends events to `/telemetry/v1/telemetry` through the gateway. No login is needed.
2. The receiver adds the message id, the time and the address of the caller and writes to `telemetry-raw-input`.
3. The streams leave out broken and repeated messages and write to `telemetry-final-messages`.
4. egov-indexer writes each event to the index `telemetryindex-v1` (rule file `egov-telemetry-indexer.yml`).
5. Every night events older than `telemetry.retention.days` are deleted from that index.

### For reports

| Question | Events | Field |
|---|---|---|
| Most used pages | `eid` START, `edata.type` page | `edata.path`, numbers in the address are written as `:id` |
| Time on a form | `eid` SUMMARY, `edata.type` form | `edata.formName`, `edata.timeSpent` (milliseconds). A form without id has the path of its page as name |
| Slowest field | `eid` FIELD | `edata.formName`, `edata.fieldKey`, `edata.timeSpent` |

### Health

`GET /telemetry/health` answers 200 when the topic of the receiver can be reached and 503 otherwise. Use it as readiness probe, not as liveness probe: a restart does not repair Kafka.

### Settings

| Setting | Meaning |
|---|---|
| `KAFKA_CONFIG_BOOTSTRAP_SERVER_CONFIG` or `BOOTSTRAP_SERVER_CONFIG` | Kafka brokers |
| `REPLICATION_FACTOR`, `NUMBER_OF_PARTITIONS` | For the topics created at the first start |
| `TELEMETRY_TRUSTED_PROXIES` | Own proxies between the browser and this service, 2 for nginx and the gateway |
| `TELEMETRY_RETENTION_DAYS` | Days the events are kept, 180. 0 switches the deletion off |
| `TELEMETRY_ES_HOST`, `TELEMETRY_ES_USERNAME`, `TELEMETRY_ES_PASSWORD` | Elasticsearch, for the deletion. Take the login from a secret |
| `TELEMETRY_ES_TRUST_ANY_CERTIFICATE` | `true` for a cluster with a certificate of its own |
| `SPRING_KAFKA_PRODUCER_COMPRESSION_TYPE` | `gzip` to send smaller messages to Kafka. Default none |
| `TELEMETRY_ALLOWED_ORIGINS` | Other websites that may send events. Default none |
| `TELEMETRY_FORWARD_URL`, `TELEMETRY_FORWARD_AUTH_KEY` | Second server that gets a copy of each message. Default none. The copy holds personal data |
| `JAVA_OPTS` | At least `-Xmx256m` |

### Personal data

The events hold the id of the user, the full page address (it can contain names, connection and mobile numbers), a device id and the address of the caller. Limit who can read the index, and name this in the privacy policy before it is switched on.
