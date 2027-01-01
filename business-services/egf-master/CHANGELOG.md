# Changelog
All notable changes to this module will be documented in this file.

## 1.2.0 - 2027-01-02

- Moved to Java 17 and Spring Boot 3.5.16
- Requests that arrive together keep their own tenant; earlier valid ones were refused
- Creating or changing a financial year no longer hangs the service
- Delete uses bound values, and sortBy accepts only a field name with asc or desc
- A wrong Kafka message is skipped and the next ones are read
- The login token is no longer written to the log

## 1.1.3 - 2023-02-02

- Transition from 1.1.3-beta version to 1.1.3 version

## 1.1.3-beta - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.1 - 2021-02-26

- Removed unused code throwing exception

## 1.1.0 - 2020-06-22

- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to `Spring boot 2.2.6`

## 1.0.0

- Base version
