package com.example.gateway.utils;

import com.example.gateway.config.ApplicationProperties;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.client.RestTemplate;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(OutputCaptureExtension.class)
class UserUtilsTest {

    private static final String TOKEN = "header.payload.signature";

    private final RestTemplate restTemplate = mock(RestTemplate.class);
    private UserUtils userUtils;

    @BeforeEach
    void setUp() {
        ApplicationProperties properties = mock(ApplicationProperties.class);
        when(properties.getAuthServiceHost()).thenReturn("http://user");
        when(properties.getAuthUri()).thenReturn("/user/_details?access_token=");
        KeycloakTokenValidator validator = mock(KeycloakTokenValidator.class);
        when(validator.validate(TOKEN)).thenReturn(Jwt.withTokenValue(TOKEN).header("alg", "none").subject("sub-1").build());
        userUtils = new UserUtils(restTemplate, properties, validator);
    }

    @Test
    void neitherTokenNorUserDetailsAreLogged(CapturedOutput output) {
        User user = User.builder().uuid("u-1").mobileNumber("9812345678").build();
        when(restTemplate.postForObject(anyString(), isNull(), eq(User.class), any(Object[].class))).thenReturn(user);

        assertSame(user, userUtils.getUser(TOKEN));
        assertTrue(output.getAll().contains("AUTH_SUCCESS"));
        assertFalse(output.getAll().contains(TOKEN));
        assertFalse(output.getAll().contains("9812345678"));
    }

    @Test
    void requestIsRefusedWhenNoUserComesBack() {
        CustomException error = assertThrows(CustomException.class, () -> userUtils.getUser(TOKEN));
        assertEquals("AUTHENTICATION_ERROR", error.getCode());
    }
}
