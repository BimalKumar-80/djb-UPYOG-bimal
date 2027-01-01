package org.egov.user.domain.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class LoginTicketServiceTest {

    private final Set<String> stored = new HashSet<>();
    private LoginTicketService tickets;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> values = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(values);
        doAnswer(call -> stored.add(call.getArgument(0)))
                .when(values).set(anyString(), anyString(), eq(Duration.ofSeconds(60)));
        when(redis.delete(anyString())).thenAnswer(call -> stored.remove(call.<String>getArgument(0)));
        tickets = new LoginTicketService(redis);
    }

    @Test
    void ticketWorksOnlyOnce() {
        String ticket = tickets.issue("9000000001", "dl");
        assertTrue(tickets.redeem(ticket, "9000000001", "dl"));
        assertFalse(tickets.redeem(ticket, "9000000001", "dl"));
    }

    @Test
    void ticketWorksOnlyForItsUserAndTenant() {
        String ticket = tickets.issue("9000000001", "dl");
        assertFalse(tickets.redeem(ticket, "9000000002", "dl"));
        assertFalse(tickets.redeem(ticket, "9000000001", "pg"));
        assertTrue(tickets.redeem(ticket, "9000000001", "dl"));
    }

    @Test
    void missingOrGuessedTicketIsRefused() {
        tickets.issue("9000000001", "dl");
        assertFalse(tickets.redeem(null, "9000000001", "dl"));
        assertFalse(tickets.redeem(" ", "9000000001", "dl"));
        assertFalse(tickets.redeem("true", "9000000001", "dl"));
    }

    @Test
    void redisHoldsNeitherTicketNorMobileNumber() {
        String ticket = tickets.issue("9000000001", "dl");
        String key = stored.iterator().next();
        assertFalse(key.contains(ticket));
        assertFalse(key.contains("9000000001"));
    }
}
