# Changelog

## 1.3.3 - 2027-01-01

- Copies of downloaded files are kept for 24 hours without use. With `download.keep.time.in.mins=0` they are never deleted and stay until the pod is replaced

## 1.3.2 - 2027-01-01

- The user and the time of an upload are saved in `createdby`, `createdtime`, `lastmodifiedby` and `lastmodifiedtime`. The user comes from the header `x-user-info` of the gateway. It stays empty for files of other services and uploads without a login
- A damaged picture gives the error `EG_FILESTORE_INVALID_INPUT` with a clear message

## 1.3.1 - 2027-01-01

- Downloaded files are kept in their own folder and deleted when nobody asked for them for `download.keep.time.in.mins`
- Requests for the same file at the same moment no longer get an error or a damaged file

## 1.3.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- The tables are made only by the migration scripts, Hibernate no longer changes them at the start
- The upload limits for the number of files and the length of file names stay as before
- An address that starts with two slashes still works, because the host settings end with a slash
- An unknown address, or one ending with a slash, gives 400; error replies have the extra fields `id` and `parentId`

## 1.2.5 - 2023-02-06
- Transition from 1.2.5-beta version to 1.2.5 version

## 1.2.5-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.2.4 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.2.3 - 2021-05-11

- Added validation on content type
- Cleaned the code for stack trace

## 1.2.2 - 2021-02-26

- File now saved with application generated name

## 1.2.1 - 2021-01-15

- Allowed file with capital extension to upload in filestore


## 1.2.0 - 2020-07-14

- Added support for `minio` `S3` compatible client
- Code cleanup
- Support for multiple file upload in Single API call


All notable changes to this module will be documented in this file.

## 1.1.0 - 2020-06-22

- Added typescript definition generation plugin
- Upgraded to `tracer:2.0.0-SNAPSHOT`
- Upgraded to spring boot `2.2.6-RELEASE`
- Upgraded to flyway-core `6.4.3` version
- Removed `start.sh` and `Dockerfile`


## 1.0.0

- Base version
