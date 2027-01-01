# Changelog
All notable changes to this module will be documented in this file.

## 1.0.0 - 2027-01-01
- Java 17, Spring Boot 3.5.16 and Kafka 3.9. The topics, the stream names and the results are the same as before
- New address `/telemetry/v1/telemetry` for the browser script, in place of the separate telemetry service of Sunbird
- The address of the caller is saved in `context.ip`
- The value of login codes, tokens and passwords is removed from page addresses
- Each event carries the page without its numbers in `edata.path` and a name for every form in `edata.formName`
- Each field of a form is also saved as an event of its own (`eid` FIELD)
- The length of passwords and OTPs is not kept
- Events older than 180 days are deleted from the search data every night
- A broken event is left out, before it stopped the stream
- Logs at INFO like the other services, before at DEBUG with all details
- `/telemetry/health` answers 200 as long as Kafka can be reached, otherwise 503
- Settings, all switched off: compression of the messages, events from other websites, a copy to a second server
- Device, channel and app id are also taken from the headers `x-device-id`, `x-channel-id` and `x-app-id`
- Built with the common `build/maven/Dockerfile`
