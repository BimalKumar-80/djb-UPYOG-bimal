# Changelog
All notable changes to this module will be documented in this file.

## 1.2.0 - 2027-01-02

- Moved to Java 17 and Spring Boot 3.5.16
- The classes of the egf-master 0.0.1 library, built for old Java, are now part of the service
- Deposit and dishonour send the tenant to egf-master, as in UPYOG
- A new instrument type gets its id and is saved, as in UPYOG
- A wrong Kafka message is skipped and the next ones are read

## 1.1.4 - 2023-02-02

- Transition from 1.1.4-beta version to 1.1.4 version

## 1.1.4-beta - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.2 - 2021-02-26
- Updated domain name in application.properties

## 1.1.1 - 2020-10-09
- Ignore and start server even Kafka topic is missing 

## 1.1.0 - 2020-06-22
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to `Spring boot 2.2.6`

## 1.0.0

- Base version
