

# Changelog
All notable changes to this module will be documented in this file.

## 1.1.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- A message on `save-service-definition` that is not valid JSON is skipped; before, it stopped all messages after it
- The message texts are read from `http://egov-localization:8080`; before, from an outside server when `egov.localization.host` was not set
- The login token of the user is no longer written to the log
- An unknown address, or one ending with a slash, gives 400; error replies have the extra fields `id` and `parentId`

## 1.0.0_beta - 2020-04-13

- Base version