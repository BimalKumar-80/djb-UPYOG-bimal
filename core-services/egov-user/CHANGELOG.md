# Changelog
All notable changes to this module will be documented in this file.

## 2.9.6 - 2027-01-02

- Field names follow the usual Java form, so a field is no longer written twice in the JSON; the JSON names are the same as before the upgrade

## 2.9.5 - 2026-12-31
- Citizen login on `/user/oauth/token` accepts the right OTP again: the code is checked for the plain mobile number, not for the encrypted one

## 2.9.4 - 2026-12-31
- Login tokens, passwords, password hashes and OTPs are no longer written to the log

## 2.9.3 - 2026-12-31
- Forgot password (`/user/password/nologin/_update`) no longer needs user details from the caller; without them it failed. The change is recorded under the account itself
- Changing an account without a gender no longer fails; this also stopped forgot password for such accounts

## 2.9.2 - 2026-12-31
- A sign-out started in Keycloak is accepted: Keycloak 26 marks its logout token with the type `logout+jwt`, which was refused

## 2.9.1 - 2026-12-31
- `isInternal=true` sent by a caller no longer skips the OTP. Registration and DigiLocker sign the user in with a one-time ticket kept in Redis for 60 seconds
- The fixed OTP for citizens is off by default. A test server that needs it sets `citizen.login.password.otp.fixed.enabled=true`
- DigiLocker login no longer passes the caller's Content-Length on to requester-services, which made some logins fail
- Moved to Spring Boot 3.5.16 (Spring 6.2.19) on Java 17
- Removed two security rules that could never run; the newer version does not start with them

## 2.0.0 - 2025-04-20
- Added 3 Api endpoints V2 for new address fields to create, update and search users
- Added new address fields in address model and table - address2, houseNumber,houseName, streetName, landmark, locality
- Added new Address api endpoints to create, update and search address
- Added new status field in address table to handle update Address functionality
- During update old address will be made inactive and new address will be created 
- Unique address constraint was modified to include created date
- Duplicate 'Other' addresses can be made except 'permanent' and 'correspondence' address

## 1.3.0 - 2023-02-06

- Transition from 1.3.0-beta version to 1.3.0 version

## 1.3.0-beta - 2022-06-22

- Enhanced user service for the implementation of privacy feature.
- Added logback-classic version 1.2.0 and updated tracer to remove a critical vulnerabilities

## 1.2.7 - 2022-02-02
- Added security fixes for user enumerration issue.
- Added size validation on user models
- Added email and sms notification feature whenever user changes email.

## 1.2.6 - 2022-01-13
- Updated to log4j2 version 2.17.1

## 1.2.5 - 2021-07-26
- Added OTHERS as one of the gender option values
- Allowed names with apostrophe symbol

## 1.2.4 - 2021-05-11
- added permanentCity in oAuth response
- added html validations on input fields
- replaced OTHER with TRANSGENDER in gender enum
- corrections to error handling
- updated LOCALSETUP.md



## 1.2.3 - 2021-02-26
- Updated domain name in application.properties
- Added size validations

## 1.2.2 - 2020-01-12
- Added field relationShip with guardian and refactoration of code.

## 1.2.1 - 2020-07-14

- Upgraded to kafka 1.3.11.RELEASE

## 1.2.0 - 2020-07-02

- Added support for encrypting user PII data

## 1.1.0 - 2020-06-19

- Added password policy for additional security

## 1.0.0

- Base version
