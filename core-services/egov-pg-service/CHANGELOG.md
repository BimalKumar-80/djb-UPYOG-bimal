

# Changelog
All notable changes to this module will be documented in this file.

## 1.2.7 - 2026-12-31
- The check at 00:00 and 12:00 works: it asks the bank about payments pending for up to `pg.daily.reconcile.max.age.days` (7). Before, both timers started the 15 minute job
- The login token of the user is no longer sent to banks
- A message that cannot be read no longer stops the service and fills the log, it is skipped
- When one Kafka message fails, the messages after it are still processed

## 1.2.6 - 2026-12-31
- Moved to Java 17 and Spring Boot 3.5.16 (Spring 6.2.19), tracer and services-common 2.9.0, Quartz 2.5.2 and jsoup 1.21.2
- The check for unsafe HTML in payment fields is part of this service, because Hibernate Validator removed it
- An address that is not http or https is refused here, because Spring no longer refuses it
- Unknown paths answer 400 instead of 404, and an address with an extra slash is no longer accepted

## 1.2.5 - 2026-12-31
- The NPCI test payment page exists only when `npci.sandbox=true`, and text from the address is shown safely
- A payment the bank reports as pending stays pending for up to `pg.pending.max.age.hours`, so a later success gets its receipt
- Opening the success page of a paid payment again changes nothing
- The login token is no longer part of the payment page address, and is not logged
- A citizen sees only payments they started or are the payer for
- The pending check covers every bill being paid
- Return addresses are checked against `pg.redirect.allowed.hosts`; unknown sites are only logged until `pg.redirect.block.unknown=true`
- The NTTDATA password and keys are settings (`nttdata.merchant.password`, `hash.key`, `request.key`, `response.key`)
- With `pg.production=true` the service refuses to start in NPCI test mode or with the NTTDATA test keys
- One payment that cannot be updated no longer stops the reconciliation jobs

## 1.2.4 - 2023-02-06
- Transition from 1.2.4-beta version to 1.2.4 version

## 1.2.4-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE
- Added internal microservice role to support plain access user search

## 1.2.3 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.2.2 - 2021-05-11
- Added html validations on input
- Cleaned the code for any instance of printing stack trace

## 1.2.1 - 2021-02-26
- Updated domain name in application.properties

## 1.2.0 - 2020-10-20
- Added support to make payment by other than the owner/citizen.

## 1.1.0 - 2020-06-19
- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Upgraded to flyway-core `5.2.3`
- Deleted `Dockerfile` and `start.sh` as it is no longer in use
- Integration with new collection service

## 1.0.0

- Base version
