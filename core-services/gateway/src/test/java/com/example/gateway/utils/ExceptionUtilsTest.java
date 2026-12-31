package com.example.gateway.utils;

import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.support.TimeoutException;
import org.springframework.core.codec.DecodingException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.server.ServerWebInputException;

import java.net.ConnectException;
import java.net.UnknownHostException;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ExceptionUtilsTest {

    private static HttpStatus status(Throwable error) {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.post("/svc"));
        ExceptionUtils.raiseErrorFilterException(exchange, error).block();
        return (HttpStatus) exchange.getResponse().getStatusCode();
    }

    @Test
    void brokenJsonIsTheCallersMistake() {
        assertEquals(HttpStatus.BAD_REQUEST, status(new ServerWebInputException("body", null, new DecodingException("JSON"))));
    }

    @Test
    void aServiceThatIsSlowOrDownIsNotAnInternalError() {
        assertEquals(HttpStatus.GATEWAY_TIMEOUT, status(new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "slow", new TimeoutException())));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, status(new ConnectException("refused")));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, status(new UnknownHostException("egov-user.egov")));
    }

    @Test
    void anIncompleteRequestIsNotALoginProblem() {
        assertEquals(HttpStatus.BAD_REQUEST, status(new CustomException("INVALID_REQUEST", "Request body is missing")));
        assertEquals(HttpStatus.BAD_REQUEST, status(new CustomException("INVALID_TENANT_ID", "No tenantId in the request")));
        assertEquals(HttpStatus.UNAUTHORIZED, status(new CustomException("AUTHENTICATION_ERROR", "Invalid token")));
        assertEquals(HttpStatus.UNAUTHORIZED, status(new CustomException(HttpStatus.UNAUTHORIZED.toString(), "No login")));
        assertEquals(HttpStatus.FORBIDDEN, status(new CustomException(HttpStatus.FORBIDDEN.toString(), "Role")));
    }

    @Test
    void errorsAreMarkedAsJson() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.post("/svc"));
        ExceptionUtils.raiseErrorFilterException(exchange, new IllegalStateException()).block();
        assertEquals(MediaType.APPLICATION_JSON, exchange.getResponse().getHeaders().getContentType());
    }

    @Test
    void anythingElseStaysAnInternalError() {
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, status(new IllegalStateException()));
    }
}
