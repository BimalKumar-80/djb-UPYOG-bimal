package com.example.gateway.filters.pre.helpers;

import com.example.gateway.config.ApplicationProperties;
import com.example.gateway.utils.CommonUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CorrIdFormDataFilterHelperTest {

    private static final String KEYCLOAK_LOGOUT = "/user/_keycloak-backchannel-logout";
    private static final String LOGIN = "/user/oauth/token";
    private static final String OTHER_OPEN_ADDRESS = "/svc/open";

    private static MultiValueMap<String, String> send(String path, Map<String, String> form) {
        ApplicationProperties properties = mock(ApplicationProperties.class);
        when(properties.getOpenEndpointsWhitelist()).thenReturn(List.of(KEYCLOAK_LOGOUT, LOGIN, OTHER_OPEN_ADDRESS));
        when(properties.getMixedModeEndpointsWhitelist()).thenReturn(List.of());
        MultiStateInstanceUtil instance = mock(MultiStateInstanceUtil.class);
        when(instance.getIsEnvironmentCentralInstance()).thenReturn(true);
        ObjectMapper mapper = new ObjectMapper();
        MultiValueMap<String, String> body = form == null ? null : new LinkedMultiValueMap<>();
        if (form != null) {
            body.setAll(form);
        }
        return Mono.from(new CorrIdFormDataFilterHelper(properties, instance, mapper, new CommonUtils(mapper))
                .apply(MockServerWebExchange.from(MockServerHttpRequest.post(path)
                        .header("Content-Type", "application/x-www-form-urlencoded")), body)).block();
    }

    @Test
    void keycloakLogoutAndLoginNeedNoTenant() {
        assertEquals("t", send(KEYCLOAK_LOGOUT, Map.of("logout_token", "t")).getFirst("logout_token"));
        assertEquals("u", send(LOGIN, Map.of("username", "u")).getFirst("username"));
    }

    @Test
    void aFormWithoutFieldsIsPassedOn() {
        assertTrue(send("/svc/protected", null).isEmpty());
    }

    @Test
    void otherOpenAddressesStillNeedATenant() {
        assertThrows(CustomException.class, () -> send(OTHER_OPEN_ADDRESS, Map.of("a", "1")));
        assertEquals("1", send(OTHER_OPEN_ADDRESS, Map.of("a", "1", "tenantId", "dl")).getFirst("a"));
    }
}
