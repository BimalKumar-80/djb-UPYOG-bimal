# Changelog
All notable changes to this module will be documented in this file.

## 1.2.1 - 2027-01-01

- Requests made at the same moment to the same search no longer get each other's result
- The page size and the offset must be whole numbers, other values give 400

## 1.2.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- An address that starts with two slashes still works, because the host settings end with a slash
- An unknown address, or one ending with a slash, gives 400; error replies have the extra fields `id` and `parentId`

## 1.1.6 - 2023-02-06
- Transition from 1.1.6-beta version to 1.1.6 version

## 1.1.6-beta - 2022-06-22
- Enhanced searcher service for the implementation of privacy feature.
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.5 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.4 - 23-07-2021

- Fixed the like operator issue

## 1.1.3 - 11-05-2021

- Added finally block wherever required
- Corrections to error handling

## 1.1.2 - 26-02-2021

- Minor bug fixes for new operators

## 1.1.1 - 13-01-2021

- added Touppercase, LIKE, ILIKE and TOLOWERCASE as operators

## 1.1.1

## 1.1.0

- Add support for Bill Genie search APIs
- Removed deprecated `Dockerfile` and `start.sh`
- Upgraded to `tracer:2.0.0`
- Upgraded to `spring:2.2.6`

## 1.0.0

- Base version
