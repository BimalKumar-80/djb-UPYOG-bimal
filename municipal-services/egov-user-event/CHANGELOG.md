# Changelog
All notable changes to this module will be documented in this file.

## 1.3.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- The check for unsafe HTML in events is part of this service, because Hibernate Validator removed it
- A Kafka message that cannot be read is skipped, and the messages after it are still processed

## 1.2.0-beta - 2022-05-12

- Enhanced the search API to support date filter

## 1.1.4 - 2022-01-13

- Updated to log4j2 version 2.17.1

## 1.1.4 - 2021-12-15

- Enchance the search API to give filtered result for open search request.


## 1.1.3 - 2021-05-11

- Fixed security issue of untrusted data pass as user input.

## 1.1.2 - 2021-02-26

- Updated domain name in application.properties
- Fixed security issue for throwable statement.

## 1.1.1 - 2020-10-1

- Added Index to achieve performance benefits.

## 1.1.0 - 2020-06-17
   
- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Upgraded to flyway-core `6.4.3 version`

## 1.0.0

- Base version
