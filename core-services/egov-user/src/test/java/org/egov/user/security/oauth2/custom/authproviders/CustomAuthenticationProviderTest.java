package org.egov.user.security.oauth2.custom.authproviders;

import org.egov.user.domain.model.User;
import org.egov.user.domain.model.enums.UserType;
import org.egov.user.domain.service.UserService;
import org.egov.user.domain.service.utils.EncryptionDecryptionUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

public class CustomAuthenticationProviderTest {

    private static final String MOBILE = "9876512345";
    private static final String STORED = "7|encrypted";

    private final UserService userService = mock(UserService.class);
    private final EncryptionDecryptionUtil encryption = mock(EncryptionDecryptionUtil.class);
    private final PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
    private final CustomAuthenticationProvider provider = new CustomAuthenticationProvider(userService);

    @BeforeEach
    public void before() {
        ReflectionTestUtils.setField(provider, "passwordEncoder", passwordEncoder);
        ReflectionTestUtils.setField(provider, "encryptionDecryptionUtil", encryption);
        ReflectionTestUtils.setField(provider, "citizenLoginPasswordOtpEnabled", true);
        when(userService.validateOtp(argThat(user -> user != null && MOBILE.equals(user.getMobileNumber())
                && "482913".equals(user.getOtpReference())))).thenReturn(true);
    }

    @Test
    public void theCodeIsCheckedForThePlainMobileNumber() {
        stored(UserType.CITIZEN);

        assertTrue(login("482913", "CITIZEN").isAuthenticated());
    }

    @Test
    public void aWrongCodeIsRefused() {
        stored(UserType.CITIZEN);

        assertThrows(BadCredentialsException.class, () -> login("000000", "CITIZEN"));
    }

    @Test
    public void theCodeIsRefusedWhenTheUserCannotBeDecrypted() {
        stored(UserType.CITIZEN);
        doThrow(new RuntimeException("no key")).when(encryption).decryptObject(anyList(), anyString(), any(), any());

        assertThrows(BadCredentialsException.class, () -> login("482913", "CITIZEN"));
    }

    @Test
    public void employeesStillUseTheirPassword() {
        stored(UserType.EMPLOYEE);
        when(passwordEncoder.matches("secret", "hash")).thenReturn(true);

        assertTrue(login("secret", "EMPLOYEE").isAuthenticated());
        verify(userService, never()).validateOtp(any());
    }

    private void stored(UserType type) {
        when(userService.getUniqueUser(any(), any(), any(), any())).thenReturn(user(STORED, type));
        List<User> plain = Collections.singletonList(user(MOBILE, type));
        doReturn(plain).when(encryption).decryptObject(anyList(), anyString(), any(), any());
    }

    private static User user(String mobile, UserType type) {
        return User.builder().id(1L).uuid("u").username(mobile).mobileNumber(mobile).password("hash").type(type)
                .tenantId("dl").active(true).accountLocked(false).roles(Collections.emptySet()).build();
    }

    private org.springframework.security.core.Authentication login(String password, String type) {
        Map<String, String> details = new HashMap<>();
        details.put("tenantId", "dl");
        details.put("userType", type);
        UsernamePasswordAuthenticationToken token = new UsernamePasswordAuthenticationToken(MOBILE, password);
        token.setDetails(details);
        return provider.authenticate(token);
    }
}
