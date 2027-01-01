
All notable changes to this module will be documented in this file.

## 1.2.1 - 2027-01-01
- A record that cannot be saved is also sent to the topic `tracer.errorsTopic` (`egov-persister-deadletter`), with its topic, number, content and the reason. `tracer.errorsPublish=false` switches this off

## 1.2.0 - 2027-01-01
- Moved to Java 17 and Spring Boot 3.5.16
- A record that cannot be saved is logged once and the next one is saved, as before. The log names the topic and the number of the record and no longer prints its full content

## 1.1.5 - 2023-02-06
- Transition from 1.1.5-beta version to 1.1.5 version

## 1.1.5-beta - 2022-09-20
- Enhanced persister service for the implementation of audit service feature.
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.4 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.3 - 2021-05-11

-  Added finally block wherever required

## 1.1.2 - 2021-01-15

-  Add readme for persister versioning 

## 1.1.1 - 2020-10-09

- Persister: Adding Deserialization Error Handler in Persister

## 1.1.0 - 2020-06-17

- Added typescript definition generation plugin
- Upgraded to tracer:2.0.0-SNAPSHOT
- Upgraded to spring boot 2.2.6-RELEASE
- Upgraded to flyway-core 6.4.3 version
- Removed `start.sh` and `Dockerfile`
- Set autocreate.new.seq to true to enable auto creation of sequences
- Modified kafka listner containerProperty package.

## 1.0.0

- Base version
