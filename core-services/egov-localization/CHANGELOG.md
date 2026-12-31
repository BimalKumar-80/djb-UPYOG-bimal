
All notable changes to this module will be documented in this file.

## 1.2.0 - 2027-01-01
- Moved to Java 17 and Spring Boot 3.5.16
- The settings `SPRING_REDIS_HOST` and `SPRING_REDIS_PORT` stay as they are
- The check for unsafe HTML in messages is now part of this service, because the library removed it
- An address that starts with two slashes still works; pdf-service calls the service that way
- `ts` in a request must be a number (milliseconds); an unknown address gives 400 instead of 404; error replies have the extra fields `id` and `parentId`

## 1.1.4 - 2023-02-06
- Transition from 1.1.4-beta version to 1.1.4 version

## 1.1.4-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.3 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.2 - 2021-05-11

- Added html and size valiations on input

## 1.1.1 - 2021-03-17

- Enabled localisation message search across all module based on localisation codes.

## 1.1.0 - 2020-06-22

- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Removed `start.sh` and `Dockerfile`
- Localisation based on code provided in the body in V2 API

## 1.0.0

- Base version
