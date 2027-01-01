

# Changelog
All notable changes to this module will be documented in this file.

## 1.2.1 - 2027-01-02

- Field names follow the usual Java form, so a field is no longer written twice in the JSON; the JSON names are the same as before the upgrade

## 1.2.0 - 2027-01-01
- Moved to Java 17 and Spring Boot 3.5.16
- `ts` in replies is now a number, not a date text; without `ts` in the request it is null
- Boundary search also works when the request has a `ts`; before, the list was empty
- `ts` in a request must be a number (milliseconds); an unknown address gives 400 instead of 404; error replies have the extra fields `id` and `parentId`

## 1.1.5 - 2023-02-06
- Transition from 1.1.5-beta version to 1.1.5 version

## 1.1.5-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.4 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.3 - 2021-05-11

- Updated error handling
- removed instances of e.printStackTrace()
- added size validations

## 1.1.2 - 2021-02-26

- Updated domain name in application.properties

## 1.1.1 - 2021-01-12
- Added pincode field

## 1.1.0 - 2020-06-22
- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Upgraded to flyway-core `6.4.4`
- Deleted `Dockerfile` and `start.sh` as it is no longer in use

## 1.0.0

- Base version