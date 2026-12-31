package org.egov.user.domain.service.utils;

import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import org.egov.user.domain.service.TokenRevocationService;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.JwtException;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;

class KeycloakTokenValidatorTest {

    private static final String ISSUER = "http://keycloak/realms/DL";
    private static final Map<String, Object> LOGOUT_EVENT =
            Map.of("http://schemas.openid.net/event/backchannel-logout", Map.of());

    private static RSAKey key;
    private static HttpServer keycloak;
    private static KeycloakTokenValidator validator;

    @BeforeAll
    static void startKeyServer() throws Exception {
        key = new RSAKeyGenerator(2048).keyID("k1").generate();
        byte[] keys = new JWKSet(key.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
        keycloak = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        keycloak.createContext("/certs", exchange -> {
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, keys.length);
            exchange.getResponseBody().write(keys);
            exchange.close();
        });
        keycloak.start();
        validator = new KeycloakTokenValidator("http://localhost:" + keycloak.getAddress().getPort() + "/certs",
                ISSUER, "account", mock(TokenRevocationService.class));
    }

    @AfterAll
    static void stopKeyServer() {
        keycloak.stop(0);
    }

    private static String token(String type, String issuer, String audience, Map<String, Object> events, RSAKey signer)
            throws Exception {
        JWTClaimsSet claims = new JWTClaimsSet.Builder().issuer(issuer).audience(audience).claim("sid", "s1")
                .claim("events", events).expirationTime(new Date(System.currentTimeMillis() + 60_000)).build();
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("k1")
                .type(type == null ? null : new JOSEObjectType(type)).build(), claims);
        jwt.sign(new RSASSASigner(signer));
        return jwt.serialize();
    }

    @Test
    void logoutTokenIsAcceptedWithTheTypeOfNewAndOldKeycloak() throws Exception {
        for (String type : new String[]{"logout+jwt", "JWT", null}) {
            assertEquals("s1", validator.validateLogoutToken(token(type, ISSUER, "upyog", LOGOUT_EVENT, key))
                    .getClaimAsString("sid"), "type " + type);
        }
    }

    @Test
    void wrongLogoutTokensAreRefused() throws Exception {
        RSAKey otherKey = new RSAKeyGenerator(2048).keyID("k1").generate();
        String[] wrong = {
                token("logout+jwt", ISSUER, "upyog", LOGOUT_EVENT, otherKey),
                token("logout+jwt", "http://other/realms/DL", "upyog", LOGOUT_EVENT, key),
                token("logout+jwt", ISSUER, "upyog", null, key),
                token("JWT", ISSUER, "account", null, key),
                token("at+jwt", ISSUER, "upyog", LOGOUT_EVENT, key)
        };
        for (String token : wrong) {
            assertThrows(JwtException.class, () -> validator.validateLogoutToken(token));
        }
    }

    @Test
    void logoutTokenCannotBeUsedToSignIn() throws Exception {
        String logoutToken = token("logout+jwt", ISSUER, "account", LOGOUT_EVENT, key);
        assertThrows(JwtException.class, () -> validator.validate(logoutToken));
        assertEquals("s1", validator.validate(token("JWT", ISSUER, "account", null, key)).getClaimAsString("sid"));
    }
}
