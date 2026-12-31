# Changelog
All notable changes to this module will be documented in this file.

## 1.3.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- The check for unsafe HTML is now part of this service, because the library removed it
- A message on `egov-hrms-update` that is not valid JSON is skipped; before, it stopped all messages after it
- When one request creates or reactivates several employees, each one gets the SMS with their own details
- Passwords and OTPs are no longer written to the log
- An unknown address, or one ending with a slash, gives 400; error replies have the extra fields `id` and `parentId`

## 1.2.5 - 2023-02-02

- Transition from 1.2.5-beta version to 1.2.5 version

## 1.2.5-beta - 2022-03-02
- Added security fix for restricting employee search from citizen role

## 1.2.4 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.2.3 - 2021-07-26
 - Fixed RAIN-3056: Able to re-activate employee by selecting the previous date

## 1.2.2 - 2021-05-11
 - VUL-WEB-L008
 - Added @SafeHtml annotaion on string fields
 - Updated POM to add safeHtml validator libraries

## 1.2.1 - 2021-02-26
- Updated domain name in application.properties

## 1.2.0 - 2021-01-12
- Added employee reactivation feature

## 1.1.0 - 2020-05-27

- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to `Spring boot 2.2.6`
- Renamed `ReferenceType` enum to `EmployeeDocumentReferenceType`
- Added typescript interface generation plugin

## 1.0.0

- Base version
