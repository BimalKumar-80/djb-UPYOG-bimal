# Changelog
All notable changes to this module will be documented in this file.

## 2.9.4 - 2026-12-31
- A sign-out started in Keycloak reaches the user service: `/user/_keycloak-backchannel-logout` no longer needs a tenant. The address must be in `egov.open-endpoints-whitelist`

## 2.9.3 - 2026-12-31
- Login tokens, request bodies and user details are no longer written to the log; addresses are logged without their query

## 2.9.2 - 2026-12-31
- User details sent by the caller but not confirmed by a token are now written to the log (`event=UNVERIFIED_USER`)
- `egov.unverified-user.mode` decides what happens: `log` (default, request unchanged), `block` or `off`

## 2.9.1 - 2025-05-21
- Upgraded tracer version from 2.9.0 to 2.9.1
- added variables in application.properties required for opentelemetry

## 2.9.1-HOTFIX - 2024-05-28
- Fixed support for form data

