package org.egov.user.domain.service;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;

/**
 * One-time tickets that let this service sign in a citizen it has just verified itself
 * (registration or DigiLocker), when the OTP is already used and cannot be checked again.
 * Kept in Redis because the login call can be answered by another instance of this service.
 */
@Service
public class LoginTicketService {

    public static final String TICKET_PARAMETER = "loginTicket";

    private static final String KEY_PREFIX = "user:login-ticket:";
    private static final Duration VALID_FOR = Duration.ofSeconds(60);
    private static final int TICKET_BYTES = 32;

    private final SecureRandom random = new SecureRandom();
    private final StringRedisTemplate redis;

    public LoginTicketService(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** Issues a ticket for this user only. The caller must have verified the user already. */
    public String issue(String username, String tenantId) {
        byte[] bytes = new byte[TICKET_BYTES];
        random.nextBytes(bytes);
        String ticket = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        redis.opsForValue().set(key(ticket, username, tenantId), "1", VALID_FOR);
        return ticket;
    }

    /** True once for a valid ticket. Deleting the key is the check, so two calls cannot both succeed. */
    public boolean redeem(String ticket, String username, String tenantId) {
        if (ticket == null || ticket.isBlank()) {
            return false;
        }
        return Boolean.TRUE.equals(redis.delete(key(ticket, username, tenantId)));
    }

    /** Hashed, so neither the ticket nor the mobile number can be read from Redis. */
    private static String key(String ticket, String username, String tenantId) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256")
                    .digest((ticket + '\n' + username + '\n' + tenantId).getBytes(StandardCharsets.UTF_8));
            return KEY_PREFIX + HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }
}
