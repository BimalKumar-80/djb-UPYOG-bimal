
# Changelog
All notable changes to this module will be documented in this file.

## 1.4.2 - 2027-01-02

- Field names follow the usual Java form, so a field is no longer written twice in the JSON; the JSON names are the same as before the upgrade

## 1.4.1 - 2027-01-02

- The mobile number of a citizen and the search results are no longer written to the log by the inbox

## 1.4.0 - 2027-01-02

- Each module has its own class in `service/handler/impl`, as in UPYOG. `InboxService` holds only the steps that are the same for all modules
- A new module needs a new handler class, no change in `InboxService`
- Added challans, fire NOC, garbage collection and no dues certificates, as in UPYOG. They need their searcher files and an entry in `SERVICE_SEARCH_MAPPING`
- A request without `moduleSearchCriteria` is answered like one with an empty search, it failed before
- Water and sewerage no longer ask the workflow for records they do not use
- Citizens with building plans in several cities: each city is asked only for its own applications
- Removed the filter services of water, sewerage and FSM, they were not used

## 1.3.1 - 2027-01-02

- A module that hangs no longer stops the other inboxes. Calls to other services have a time limit (`service.call.connect.timeout.ms`, `service.call.read.timeout.ms`) and one module may use at most a quarter of the request threads (`inbox.module.max.running`)
- When HRMS cannot tell the zone of an officer, the water inbox shows a message and no longer the applications of all zones
- `employee.zone.required=true` refuses officers without a zone in HRMS. Off by default, they see all zones as before
- `egov.hrms.host` has the cluster address as default
- A water or sewerage record without application date or history no longer breaks the whole list
- The login token is no longer written to the log

## 1.3.0 - 2027-01-02

- Upgraded to Java 17 and Spring Boot 3.5.16, no change to any address, request or answer
- Removed the Elasticsearch 6.5.4 client libraries, they were not used. Elasticsearch is called over HTTP as before

## 1.2.2 - 2023-01-31

- Changed 1.2.2-beta version to 1.2.2

## 1.2.2-beta - 2022-09-10

- Added elastic search call for privacy audit report.

## 1.2.1 - 2022-08-29

- Added serviceSLA for W&S inbox objects

## 1.2.0 - 2022-08-18

- Support Inbox for  WnS service

## 1.1.0 - 2022-01-13

- Updated to log4j2 version 2.17.1

## 1.1.0

- Support new Inbox for for OBPS service, stakeholder registration service, and NOC service

## 1.0.0

- base version