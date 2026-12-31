All notable changes to this module will be documented in this file.

## 1.2.0 - 2026-12-31
- Upgraded to Java 17 and Spring Boot 3.5.16
- A wrong message on the Kafka topic no longer affects the messages after it
- The certificates of the SMS and WhatsApp providers are checked (`sms.verify.certificate`)
- `GET /notification-sms/otp` is off unless `sms.test.endpoint.enabled=true`
- The user name and password of the provider come from the settings, not from the code
- An OTP is no longer kept on the error and expiry topics
- An SMS that the provider refuses is reported as failed, not as sent
- The log no longer has the text of a message, the OTP or the access key of the provider, also when `pinnacle.sms.debug` or detailed Kafka logs are switched on
- The log shows only the last 4 digits of the mobile number

## 1.1.4 - 2023-02-06
- Transition from 1.1.4-beta version to 1.1.4 version

## 1.1.4-beta - 2022-09-20

- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.3 - 15-12-2021

- Added flag for sms enable

## 1.1.2 - 11-05-2021

- added size validations

## 1.1.1 - 26-02-2021

- Updated hashing algorithm

## 1.1.0 - 26-06-2020

- Implemented generic interface
- Upgraded to Spring Boot `2.2.6-RELEASE`
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Added `category` to SMS class
- Added `expiryTime` to SMS class
- Add kafka topics for `backup`, `expiry`, `error`

## 1.0.0

- Base version  