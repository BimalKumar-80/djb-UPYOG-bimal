# Change log

All notable changes to this module will be documented in this file.

## 0.1.1 - 2027-01-01

- The id, localization and MDMS services are called at their address in the cluster when the deployment gives none
- The link in the notice of a new survey uses the address of the site (`HOST_NAME`)

## 0.1.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- A message on `save-ss-survey` that is not valid JSON is skipped; before, it stopped all messages after it
- The login token of the user is no longer written to the log
- An unknown address, or one ending with a slash, gives 400; error replies have the extra fields `id` and `parentId`

## 0.0.1 - 2023-02-13
- Base version
