# Changelog
All notable changes to this module will be documented in this file.

## 2.9.14 - 2027-01-01
- Route and open address `/telemetry/v1/telemetry` for egov-telemetry

## 2.9.13 - 2027-01-01
- A file upload carries the id of the user with the login in the header `x-user-info`, so that egov-filestore can save who uploaded the file. The addresses are in `egov.service-headers.user-paths`

## 2.9.12 - 2026-12-31
- Error answers of the gateway carry the content type `application/json`
- An incomplete request (no body, no tenant on an open address) gives 400, before 401
- A form without any field is passed on, before 500
- A request that names no tenant is checked for the tenant of the user, as in Zuul, before 401. The log says `event=TENANT_FROM_USER`
- A JSON request without `RequestInfo` works with a login in the header, as in Zuul, before 401

## 2.9.11 - 2026-12-31
- Spring Boot 3.5.16 and Spring Cloud Gateway 4.3.5, before 3.2.4 and 4.1.2. Java stays 17
- Routes are still accepted under their old names (`spring.cloud.gateway.routes`), so the discovery container needs no change. New name: `spring.cloud.gateway.server.webflux.routes`
- Services still get the `X-Forwarded` headers: `spring.cloud.gateway.server.webflux.trusted-proxies`

## 2.9.10 - 2026-12-31
- Time limits for the services: 20 seconds to connect, 60 seconds until the answer starts (`GATEWAY_HOST_CONNECT_TIMEOUT_MILLIS`, `GATEWAY_HOST_SOCKET_TIMEOUT_MILLIS`). Before, the gateway waited without a limit
- A service that does not answer in time gives 504, one that cannot be reached 503, before 500
- A request that is not valid JSON gets 400, before 500

## 2.9.9 - 2026-12-31
- User details written by the caller and not confirmed by a token are no longer passed on: `egov.unverified-user.mode` is now `block`. `log` brings the old behaviour back without a new build
- Needs egov-user 2.9.3, otherwise forgot password fails for a screen that sends user details

## 2.9.8 - 2026-12-31
- Uploads and forms can go to addresses that need a login; the tenant must be in the address
- The token is also read from the `auth-token` header, as the upload screens send it
- JSON requests may be up to 10 MB (`spring.codec.max-in-memory-size`), before 256 KB; a larger one gets 413
- A request without a login to a mixed-mode address gets the user ANONYMOUS, and the role check decides with that role. Before, error 500
- A logged-in user whose role is not allowed gets 403, before 401. Without a login it stays 401

## 2.9.7 - 2026-12-31
- The request number (`x-correlation-id`) and the tenant now reach the services, also for uploads and requests without a body. `egov.service-headers.trace=false` switches this off
- The services can be told that a request came from outside (`x-pass-through-gateway`). Off by default: `egov.service-headers.outside-mark=true` switches it on
- A caller who sends one of these headers no longer gets error 500

## 2.9.6 - 2026-12-31
- A request limit counts per caller address and no longer per proxy (`egov.rate-limit.trusted-proxies`, default 1). The proxy must know the address of the caller

## 2.9.5 - 2026-12-31
- A slow user service or access-control no longer stops other requests: these calls run on their own threads (`egov.internal-call.threads`)
- Time limits for these calls (`egov.internal-call.connect-timeout-ms`, `egov.internal-call.read-timeout-ms`) and for Redis (`spring.data.redis.timeout`)
- When one of them does not answer, the caller gets 503 instead of 401 or no answer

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

