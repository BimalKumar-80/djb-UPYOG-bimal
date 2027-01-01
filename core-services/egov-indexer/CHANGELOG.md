

# Changelog
All notable changes to this module will be documented in this file.

## 1.2.3 - 2027-01-01
- A sample in the template of a rule file (`"slaHours": "slaHours"`) is emptied when the record has no value for it

## 1.2.2 - 2027-01-01
- A field that is missing in a record no longer gets the value of the record before

## 1.2.1 - 2027-01-01
- When Elasticsearch is down the listeners wait and send the same record again every `elasticsearch.poll.interval.seconds`. Before, only the re-index listener stopped, the records of the others were lost, and the check for its return was made without login

## 1.2.0 - 2027-01-01
- Moved to Java 17 and Spring Boot 3.5.16
- The ids in the rule files may have a space after the comma (`$.id, $.tenantId`), as before; the new JSON path library refuses it
- `StoppingErrorHandler` and the listener factories that were never used are removed

## 1.1.9 - 2027-01-01
- The Elasticsearch login is no longer written to the log

## 1.1.8 - 2023-02-06
- Transition from 1.1.8-beta version to 1.1.8 version

## 1.1.8-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.7 - 2022-03-03
- Added BPA decorator

## 1.1.6 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.1.5 - 2021-07-23

- Added rb bot source in pgr model for supporting reap benfit integration


## 1.1.4 - 2021-05-11

- Updated error handling
- added finally blocks wherever missing 
- made timezone configurable 

## 1.1.3 - 2021-02-26

- Updated domain name in application.properties

## 1.1.2

- Added version handling and baselining.

## 1.1.1

- Changes in custom PT indexing to support property-registry

## 1.1.0 - 2020-06-04

- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Upgraded to flyway `6.4.3`
- Changes for handling pushing of records to elasticsearch through Kafka-Connect in legacyindex reindexing 

## 1.0.0

- Base version

