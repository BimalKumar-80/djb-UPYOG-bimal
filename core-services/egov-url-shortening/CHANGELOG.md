

# Changelog
All notable changes to this module will be documented in this file.

## 1.2.2 - 2027-01-01

- The Redis address set as `SPRING_REDIS_HOST` and `SPRING_REDIS_PORT` is used again, so the health check passes

## 1.2.1 - 2027-01-01

- A link for SMS or WhatsApp without a `tag`, or with a parameter without a value, opens
- A link with curly brackets opens

## 1.2.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- An unknown address, or one ending with a slash, gives 400; error replies have the extra fields `id` and `parentId`

## 1.1.3 - 2023-02-06

- Transition from 1.1.3-beta version to 1.1.3 version

## 1.1.3-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.2 - 2022-03-03
-Added support for randomized short url generation

## 1.1.1 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.1 - 2021-12-15
- Added Support for link tracking

## 1.1.0 - 2021-02-26
- Updated domain name in application.properties

## 1.0.0 - 2020-06-12
- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`