# Changelog
All notable changes to this module will be documented in this file.

## 1.2.1 - 2027-01-01

- A new document is refused as a duplicate only when the whole name is the same; before, a part of another name was enough
- Update and delete are allowed only for the documents of the employee's own tenants

## 1.2.0 - 2027-01-01

- Moved to Java 17 and Spring Boot 3.5.16
- A message on `save-du-document` that is not valid JSON is skipped; before, it stopped all messages after it
- The login token of the user is no longer written to the log
- An unknown address, or one ending with a slash, gives 400; error replies have the extra fields `id` and `parentId`

## 1.1.1 - 2023-02-06
- Transition from 1.1.1-beta version to 1.1.1 version

## 1.1.1-beta - 2022-09-20
- Upgraded spring-boot-starter-parent to 2.2.13 and spring beans to 5.2.20.RELEASE

## 1.1.0 - 2022-05-12
- Added date range based filtering capability to search API
- Added viewDeletedDocuments parameter to enable viewing deleted documents

## 1.0.0

- Base version
