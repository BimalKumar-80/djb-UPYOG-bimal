package org.egov.user.domain.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;

/**
 * Manages revocation state for Keycloak JWT access tokens and sessions in Redis.
 * Keys use plain UTF-8 strings via StringRedisTemplate so gateway and egov-user
 * share the exact same revocation state.
 */
@Slf4j
@Service
public class TokenRevocationService {

    public static final String REVOKED_JTI_PREFIX = "keycloak:revoked:jti:";
    public static final String REVOKED_SID_PREFIX = "keycloak:revoked:sid:";

    private final StringRedisTemplate stringRedisTemplate;
    private final Duration sessionRevokeTtl;

    public TokenRevocationService(
            StringRedisTemplate stringRedisTemplate,
            @Value("${keycloak.revocation.session-ttl-minutes:60}") long sessionTtlMinutes) {
        this.stringRedisTemplate = stringRedisTemplate;
        this.sessionRevokeTtl = Duration.ofMinutes(Math.max(1, sessionTtlMinutes));
    }

    /**
     * Marks a validated Keycloak JWT (both its jti and its session id) as revoked in Redis.
     */
    public void revokeJwt(Jwt jwt) {
        if (jwt == null) {
            return;
        }
        Duration tokenTtl = computeRemainingTtl(jwt.getExpiresAt());
        String jti = jwt.getId();
        if (jti != null && !jti.isBlank()) {
            stringRedisTemplate.opsForValue().set(REVOKED_JTI_PREFIX + jti, "1", tokenTtl);
        }
        String sid = jwt.getClaimAsString("sid");
        if (sid != null && !sid.isBlank()) {
            Duration sidTtl = tokenTtl.compareTo(sessionRevokeTtl) > 0 ? tokenTtl : sessionRevokeTtl;
            stringRedisTemplate.opsForValue().set(REVOKED_SID_PREFIX + sid, "1", sidTtl);
        }
        log.info("Revoked Keycloak JWT jti={}, sid={}", jti, sid);
    }

    /**
     * Marks an entire Keycloak session (sid) as revoked in Redis (e.g. from backchannel logout).
     */
    public void revokeSession(String sid) {
        if (sid == null || sid.isBlank()) {
            return;
        }
        stringRedisTemplate.opsForValue().set(REVOKED_SID_PREFIX + sid, "1", sessionRevokeTtl);
        log.info("Revoked Keycloak session sid={}", sid);
    }

    /**
     * Returns true if either the token's jti or its session id (sid) has been revoked.
     */
    public boolean isRevoked(Jwt jwt) {
        if (jwt == null) {
            return false;
        }
        String jti = jwt.getId();
        if (jti != null && !jti.isBlank() && Boolean.TRUE.equals(stringRedisTemplate.hasKey(REVOKED_JTI_PREFIX + jti))) {
            return true;
        }
        String sid = jwt.getClaimAsString("sid");
        return sid != null && !sid.isBlank() && Boolean.TRUE.equals(stringRedisTemplate.hasKey(REVOKED_SID_PREFIX + sid));
    }

    private Duration computeRemainingTtl(Instant expiresAt) {
        if (expiresAt == null) {
            return sessionRevokeTtl;
        }
        Duration remaining = Duration.between(Instant.now(), expiresAt);
        return remaining.isNegative() || remaining.isZero() ? Duration.ofSeconds(1) : remaining;
    }
}
