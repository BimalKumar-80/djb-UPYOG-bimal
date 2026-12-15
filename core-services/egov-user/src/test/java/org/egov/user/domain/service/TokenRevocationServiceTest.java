package org.egov.user.domain.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TokenRevocationServiceTest {

    @Mock
    private StringRedisTemplate stringRedisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    private TokenRevocationService service;

    @BeforeEach
    void setUp() {
        service = new TokenRevocationService(stringRedisTemplate, 60);
    }

    @Test
    void revokeJwtStoresBothJtiAndSidInRedis() {
        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);
        Jwt jwt = new Jwt(
                "token-value",
                Instant.now(),
                Instant.now().plusSeconds(300),
                Map.of("alg", "RS256"),
                Map.of("jti", "jti-123", "sid", "sid-456", "sub", "user-1")
        );

        service.revokeJwt(jwt);

        verify(valueOperations).set(eq(TokenRevocationService.REVOKED_JTI_PREFIX + "jti-123"), eq("1"), any(Duration.class));
        verify(valueOperations).set(eq(TokenRevocationService.REVOKED_SID_PREFIX + "sid-456"), eq("1"), eq(Duration.ofMinutes(60)));
    }

    @Test
    void isRevokedReturnsTrueWhenJtiOrSidPresent() {
        Jwt jwt = new Jwt(
                "token-value",
                Instant.now(),
                Instant.now().plusSeconds(300),
                Map.of("alg", "RS256"),
                Map.of("jti", "jti-123", "sid", "sid-456")
        );

        when(stringRedisTemplate.hasKey(TokenRevocationService.REVOKED_JTI_PREFIX + "jti-123")).thenReturn(true);
        assertTrue(service.isRevoked(jwt));

        when(stringRedisTemplate.hasKey(TokenRevocationService.REVOKED_JTI_PREFIX + "jti-123")).thenReturn(false);
        when(stringRedisTemplate.hasKey(TokenRevocationService.REVOKED_SID_PREFIX + "sid-456")).thenReturn(true);
        assertTrue(service.isRevoked(jwt));

        when(stringRedisTemplate.hasKey(TokenRevocationService.REVOKED_SID_PREFIX + "sid-456")).thenReturn(false);
        assertFalse(service.isRevoked(jwt));
    }

    @Test
    void revokeSessionStoresSidWithConfiguredTtl() {
        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);

        service.revokeSession("sid-789");

        verify(valueOperations).set(eq(TokenRevocationService.REVOKED_SID_PREFIX + "sid-789"), eq("1"), eq(Duration.ofMinutes(60)));
    }
}
