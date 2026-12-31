package org.egov.user.domain.service.utils;

import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.proc.DefaultJOSEObjectTypeVerifier;
import org.egov.user.domain.service.TokenRevocationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class KeycloakTokenValidator {

    private static final String BACKCHANNEL_LOGOUT_EVENT = "http://schemas.openid.net/event/backchannel-logout";
    private static final JOSEObjectType LOGOUT_TOKEN_TYPE = new JOSEObjectType("logout+jwt");

    private final JwtDecoder decoder;
    private final JwtDecoder logoutTokenDecoder;
    private final TokenRevocationService tokenRevocationService;

    public KeycloakTokenValidator(
            @Value("${keycloak.jwks-url}") String jwksUrl,
            @Value("${keycloak.issuer}") String issuer,
            @Value("${keycloak.audience:}") String audience, // optional
            TokenRevocationService tokenRevocationService
    ) {
        this.tokenRevocationService = tokenRevocationService;
        NimbusJwtDecoder nimbus = NimbusJwtDecoder.withJwkSetUri(jwksUrl).build();

        OAuth2TokenValidator<Jwt> withIssuer = JwtValidators.createDefaultWithIssuer(issuer);

        if (audience != null && !audience.isBlank()) {
            OAuth2TokenValidator<Jwt> withAudience = new AudienceValidator(audience);
            nimbus.setJwtValidator(new DelegatingOAuth2TokenValidator<>(withIssuer, withAudience));
        } else {
            nimbus.setJwtValidator(withIssuer);
        }

        this.decoder = nimbus;

        // Logout tokens use client_id as aud rather than "account", so validate signature + issuer only
        // Keycloak marks them with the type "logout+jwt", which is refused unless it is allowed here
        NimbusJwtDecoder logoutNimbus = NimbusJwtDecoder.withJwkSetUri(jwksUrl)
                .jwtProcessorCustomizer(processor -> processor.setJWSTypeVerifier(
                        new DefaultJOSEObjectTypeVerifier<>(LOGOUT_TOKEN_TYPE, JOSEObjectType.JWT, null)))
                .build();
        logoutNimbus.setJwtValidator(withIssuer);
        this.logoutTokenDecoder = logoutNimbus;
    }

    public Jwt validate(String token) throws JwtException {
        Jwt jwt = decoder.decode(token);
        if (tokenRevocationService.isRevoked(jwt)) {
            throw new JwtException("Token has been revoked");
        }
        return jwt;
    }

    /**
     * Decodes a Keycloak JWT without checking revocation status (used during logout).
     */
    public Jwt decodeWithoutRevocationCheck(String token) throws JwtException {
        return decoder.decode(token);
    }

    /**
     * Validates a Keycloak backchannel logout_token JWT.
     */
    public Jwt validateLogoutToken(String logoutToken) throws JwtException {
        Jwt jwt = logoutTokenDecoder.decode(logoutToken);
        Map<String, Object> events = jwt.getClaim("events");
        if (events == null || !events.containsKey(BACKCHANNEL_LOGOUT_EVENT)) {
            throw new JwtException("Missing backchannel-logout event claim");
        }
        return jwt;
    }

    static class AudienceValidator implements OAuth2TokenValidator<Jwt> {
        private final String audience;
        AudienceValidator(String audience) { this.audience = audience; }

        @Override
        public OAuth2TokenValidatorResult validate(Jwt jwt) {
            List<String> aud = jwt.getAudience();
            if (aud != null && aud.contains(audience)) return OAuth2TokenValidatorResult.success();
            return OAuth2TokenValidatorResult.failure(new OAuth2Error(
                    "invalid_token", "Missing required audience: " + audience, null));
        }
    }
}
