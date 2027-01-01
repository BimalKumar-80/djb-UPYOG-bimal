package com.example.gateway.filters.pre.helpers;

import com.example.gateway.model.AuthorizationRequestWrapper;
import org.egov.common.contract.request.User;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpEntity;
import java.util.HashMap;
import java.util.Set;
import static com.example.gateway.constants.GatewayConstants.*;
import com.example.gateway.config.ApplicationProperties;
import com.example.gateway.utils.BlockingCalls;
import com.example.gateway.utils.CommonUtils;
import com.example.gateway.utils.ServiceUnavailableException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.mockito.stubbing.OngoingStubbing;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.function.UnaryOperator;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RbacFilterHelperTest {

    private static final Map<String, Object> BODY = Map.of("tenantId", "dl.djb", "RequestInfo", Map.of("userInfo",
            Map.of("id", 1, "uuid", "u-1", "tenantId", "dl.djb", "roles", List.of(Map.of("code", "EMPLOYEE")))));

    private static Map<?, ?> check(UnaryOperator<OngoingStubbing<ResponseEntity<Void>>> accessControl) {
        ApplicationProperties properties = mock(ApplicationProperties.class);
        when(properties.getAuthorizationUrl()).thenReturn("http://access-control");
        RestTemplate restTemplate = mock(RestTemplate.class);
        accessControl.apply(when(restTemplate.postForEntity(eq("http://access-control"), any(), eq(Void.class))));
        ObjectMapper mapper = new ObjectMapper();
        RbacFilterHelper helper = new RbacFilterHelper(mapper, mock(MultiStateInstanceUtil.class), new CommonUtils(mapper),
                properties, restTemplate, new BlockingCalls(1));
        return Mono.from(helper.apply(MockServerWebExchange.from(MockServerHttpRequest.post("/svc/any")
                .header("Content-Type", "application/json")), BODY)).block();
    }

    @Test
    void allowedRequestKeepsItsBody() {
        assertEquals(BODY, check(call -> call.thenReturn(ResponseEntity.ok().build())));
    }

    @Test
    void refusedRoleIsAnAuthorisationError() {
        assertThrows(CustomException.class, () -> check(call -> call.thenThrow(new HttpClientErrorException(HttpStatus.UNAUTHORIZED))));
    }

    @Test
    void silentAccessControlIsReportedAsUnavailableAndNotLetThrough() {
        assertThrows(ServiceUnavailableException.class,
                () -> check(call -> call.thenThrow(new ResourceAccessException("Read timed out"))));
    }

    private static Set<String> tenantsAsked(MockServerHttpRequest.BodyBuilder request, Map<String, Object> body, Map<String, Object> attributes) {
        ApplicationProperties properties = mock(ApplicationProperties.class);
        when(properties.getAuthorizationUrl()).thenReturn("http://access-control");
        RestTemplate restTemplate = mock(RestTemplate.class);
        ArgumentCaptor<HttpEntity<AuthorizationRequestWrapper>> asked = ArgumentCaptor.captor();
        when(restTemplate.postForEntity(eq("http://access-control"), asked.capture(), eq(Void.class))).thenReturn(ResponseEntity.ok().build());
        ObjectMapper mapper = new ObjectMapper();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);
        exchange.getAttributes().putAll(attributes);
        Mono.from(new RbacFilterHelper(mapper, mock(MultiStateInstanceUtil.class), new CommonUtils(mapper), properties,
                restTemplate, new BlockingCalls(1)).apply(exchange, body)).block();
        return asked.getValue().getBody().getAuthorizationRequest().getTenantIds();
    }

    private static MockServerHttpRequest.BodyBuilder json(String address) {
        return MockServerHttpRequest.post(address).header("Content-Type", "application/json");
    }

    private static Map<String, Object> bodyWithTenant(Object tenantId) {
        Map<String, Object> body = new HashMap<>(BODY);
        body.put("tenantId", tenantId);
        return body;
    }

    @Test
    void aRequestWithoutATenantIsCheckedForTheTenantOfTheUser() {
        for (Object missing : new Object[]{null, "", " ", "null"}) {
            assertEquals(Set.of("dl.djb"), tenantsAsked(json("/svc/any"), bodyWithTenant(missing), Map.of()));
        }
        assertEquals(Set.of("dl.djb"), tenantsAsked(json("/svc/any?tenantId="), bodyWithTenant(null), Map.of()));
    }

    @Test
    void aNamedTenantIsNeverReplaced() {
        assertEquals(Set.of("dl.other"), tenantsAsked(json("/svc/any"), bodyWithTenant("dl.other"), Map.of()));
        assertEquals(Set.of("dl.other"), tenantsAsked(json("/svc/any?tenantId=dl.other"), bodyWithTenant(null), Map.of()));
        assertEquals(Set.of("dl", "dl.other"), tenantsAsked(json("/svc/any?tenantIds=dl,dl.other"), bodyWithTenant(null), Map.of()));
    }

    @Test
    void theTenantOfAFormCountsAndNotTheOneOfTheUser() {
        User user = User.builder().tenantId("dl.djb").roles(List.of()).build();
        MockServerHttpRequest.BodyBuilder form = MockServerHttpRequest.post("/svc/any").header("Content-Type", "application/x-www-form-urlencoded");
        assertEquals(Set.of("dl.other"), tenantsAsked(form, null, Map.of(USER_INFO_KEY, user, FORM_TENANTS, Set.of("dl.other"))));
        assertEquals(Set.of("dl.djb"), tenantsAsked(form, null, Map.of(USER_INFO_KEY, user, FORM_TENANTS, Set.of())));
    }

    @Test
    void withoutALoginTheTenantWrittenByTheCallerIsNotUsed() {
        User anonymous = User.builder().tenantId("dl").roles(List.of()).build();
        assertEquals(Set.of("dl"), tenantsAsked(json("/svc/any"), bodyWithTenant(null),
                Map.of(AUTH_BOOLEAN_FLAG_NAME, false, USER_INFO_KEY, anonymous)));
    }
}
