All notable changes to this module will be documented in this file.

## 1.2.1 - 2027-01-02

- Field names follow the usual Java form, so a field is no longer written twice in the JSON; the JSON names are the same as before the upgrade

## 1.2.0 - 2026-12-31
- Upgraded to Java 17 and Spring Boot 3.5.16
- A wrong message on the Kafka topic no longer affects the messages after it
- HTML mails without an attachment are sent
- New setting `mail.sender.from`, by default the user name of the mail account
- Mobile numbers are no longer in the log

## 1.1.3 - 2023-02-06
- Transition from 1.1.3-beta version to 1.1.3 version
- 
## 1.1.3-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.2 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.1 - 2021-02-26

- Updated domain name in application.properties

## 1.1.0 - 2020-06-22

- Upgraded to tracer:2.0.0-SNAPSHOT
- Upgraded to spring boot 2.2.6-RELEASE
- Upgraded to flyway-core 6.4.3 version
- Removed `start.sh` and `Dockerfile`

## 1.0.0

- Base version