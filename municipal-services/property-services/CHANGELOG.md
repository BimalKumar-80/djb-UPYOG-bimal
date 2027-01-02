
All notable changes to this module will be documented in this file.

## 1.3.3 - 2027-01-03

- A property whose built-up area ends in zero (90, 110) can be verified and approved; before, the same area written in another form counted as a changed building

## 1.3.2 - 2027-01-02

- Field names follow the usual Java form, so a field is no longer written twice in the JSON; the JSON names are the same as before the upgrade

## 1.3.1 - 2027-01-01

- An assessment with documents can be saved: the foreign key of `eg_pt_asmt_document` points to the assessment, before to the unit usage. Needs the corrected `assessment-persister.yml` of egov-persister

## 1.3.0 - 2027-01-01

- Moved to Spring Boot 3.5.16 (Java 17 as before)
- A Kafka message that is not valid JSON is skipped; before, it stopped all messages after it
- The field checks of property and assessment requests work again; they were off since the move to Java 17 in May 2026. Areas with more than two decimals, an empty or masked Aadhaar number and a missing document type or owner name are still accepted
- An unknown address, or one ending with a slash, gives 400

## 1.2.2 - 2023-08-10

- Central Instance Library Integration

## 1.2.1-beta - 2023-04-11

- Added citizen feedback notifications for create, update and mutate flows

## 1.2.0 - 2023-01-31

- Improved encryptOldData api with resume functionality
- Disabled privacy

## 1.2.0-beta - 2022-08-02

- Added privacy changes for Property applications

## 1.1.8 - 2022-03-03

- Added channel based notification

## 1.1.7 - 2022-01-13

- Updated to log4j2 version 2.17.1

## 1.1.7 - 2021-09-24

- No workflow option enabled for update and mutation

## 1.1.6 - 2021-07-23

- Added fuzzy search functionality
- javers list compare as SET added

## 1.1.5 - 2021-05-11

- Fixed security issue of untrusted data pass as user input.
- Fixed issue of send back to citizen feature.

## 1.1.4 - 2021-02-26

- Updated domain name in applicaation.properties
- Fixed security issue for throwable statement

## 1.1.4

## 1.1.3 - 2021-01-22

- MobileNuber based user validation for update

## 1.1.3

## 1.1.2 - 2021-01-12

- Mutation & create duplicate owner issue fixed
- builtup/unit area validation added

## 1.1.2 

## 1.1.1 - 2020-10-15
- WATER_CHARGES source enum added.

## 1.1.1 

## 1.1.0 - 2020-10-01
- SendBack to CITIZEN added in the workflow.

## 1.0.1 - 2020-10-01

- Legacy entry separate workflow configured
- Upload workflow disabled by default

## 1.0.0 - 2020-06-25

- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Removed `start.sh` and `Dockerfile`
- Base version
