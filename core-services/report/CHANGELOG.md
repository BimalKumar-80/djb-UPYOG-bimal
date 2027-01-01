# Changelog
All notable changes to this module will be documented in this file.

## 1.4.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- Only the filters written in the report definition are used; other names in `searchParams` are ignored, so a request can change neither the query nor its tenant
- With the report name in the address, the same report must be named in the body (`INVALID_REPORT_NAME`)
- A query with `$_name` no longer changes the report definition for the next request
- An error no longer shows the query to the user; queries, report definitions and the login token are not logged
- Reports with a filter that has no `searchClause` of its own work again
- An unknown report gives `REPORT_CONFIG_ERROR`

## 1.3.6 - 2023-08-10

- Central Instance Library Integration

## 1.3.5 - 2023-02-06

- Transition from 1.3.5-beta version to 1.3.5 version

## 1.3.5-beta - 2022-06-22

- Enhanced report service for the implementation of privacy feature.
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.3.4 - 2022-01-13

- Updated to log4j2 version 2.17.1

## 1.3.3 - 2021-07-26

- Added support for localization

## 1.3.2 - 2021-05-11

- Made timezome configurable
- Corrections to error handling
- Removed print stack trace

## 1.3.1 - 2021-03-09

## 1.3.0 - 2020-07-02

- Added functionality for decryption of encrypted user PII data
- Upgraded services-common version to `1.0.1-SNAPSHOT`

## 1.2.0 - 2020-06-01

- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Upgraded jackson version to `2.10.3`

## 1.1.0

- Security fixes
- `404` error on config errors fixed

## 1.0.0

- Base version
