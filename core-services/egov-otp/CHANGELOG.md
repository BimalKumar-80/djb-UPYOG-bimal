# Changelog
All notable changes to this module will be documented in this file.

## 1.3.0 - 2026-12-31
- Java 17 and Spring Boot 3.5.16
- OTPs come from a secure random source
- An address that does not exist gives 400 instead of 404, and an address with a slash at the end is no longer accepted
- `RequestInfo.ts` must be a number, as in the other services; a date text is refused

## 1.2.4 - 2026-12-31
- A new code cancels the older codes of the same mobile number and tenant
- A code works once, also when it is sent several times at the same moment
- The log no longer has the hash of the code, and shows only the last 4 characters of the mobile number or email

## 1.2.3 - 2023-02-06
- Transition from 1.2.3-beta version to 1.2.3 version

## 1.2.3-beta - 2022-09-20

- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.2.2 - 2022-01-13

- Updated to log4j2 version 2.17.1

## 1.2.1 - 2021-05-11

- Added size validation.

## 1.2.0 - 2020-06-16

- Added typescript definition generation plugin
- Upgraded to tracer `2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Upgraded to flyway-core `6.4.3 version`

## 1.1.0

- Added encryption of generated OTP
- `egov.otp.encrypt` can be used to disable encryption. Default and recommended value is `true`
- OTP validation will validate any valid OTP

## 1.0.0

- Base version
