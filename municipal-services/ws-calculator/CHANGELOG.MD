# Change log
All notable changes to this module will be documented in this file.

## 1.6.0 - 2027-01-01

- Night job that bills the DJB meter readings that were saved while their bill failed. Switched off by default, `scheduler.ws.pending.bill.enabled=true` switches it on. It runs at 1:00 AM India time, `scheduler.ws.pending.bill.cron`
- The night job takes over a demand that billing-service made while its answer was lost, and makes only the bill
- New table `shedlock`, so that only one running copy of the service does the job

## 1.5.0 - 2027-01-01

- Upgraded to Java 17 and Spring Boot 3.5.16, no change to any charge, bill or reading rule
- A message that cannot be read no longer stops the service and fills the log, it is skipped
- When one Kafka message fails, the messages after it are still processed

## 1.4.4 - 2023-08-10

- Central Instance Library Integration
- 
## 1.4.3 - 2023-02-01

- Transition from 1.4.3-beta version to 1.4.3 version

## 1.4.3-beta - 2022-11-03

- Enabled adding meter reading till pending for disconnection execution for disconnection flow

## 1.4.2 - 2022-11-03

- Added propertyId in additional details for demand creation

## 1.4.1 - 2022-11-03

- Changed disconnection calculations for water applications

## 1.4.0 - 2022-07-07

- Added disconnection flow calculations for water applications

## 1.3.3 - 2022-03-03

- Added demand and bill notification

## 1.3.2 - 2022-01-13

- Updated to log4j2 version 2.17.1

## 1.3.2 - 2021-12-15

- Enhance applyadhoc tax api to add time rebate/penalty to a application.

## 1.3.1 - 2021-05-11

- Fixed security issue of untrusted data pass as user input.

## 1.3.0 - 2021-02-26
- Updated domain name in application.properties
- Added road cutting info details for calculating fees
- Fixed security issue for throwable statement

## 1.2.0 - 2021-01-12
- Added support for public domain search

## 1.1.0 - 2020-10-1
- Added  validtion in meter reading for modify water connection feature.
- Added index to achieve performance benefits.

## 1.0.0
- Added typescript definition generation plug-in
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`