package org.egov.user.web.controller;

import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.response.Error;
import org.egov.common.contract.response.ErrorResponse;
import org.egov.common.contract.response.ResponseInfo;
import org.egov.user.domain.model.TokenWrapper;
import org.egov.user.domain.service.TokenRevocationService;
import org.egov.user.domain.service.utils.KeycloakTokenValidator;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
public class LogoutController {

    private final OAuth2AuthorizationService authorizationService;
    private final KeycloakTokenValidator keycloakTokenValidator;
    private final TokenRevocationService tokenRevocationService;

    public LogoutController(OAuth2AuthorizationService authorizationService,
                            KeycloakTokenValidator keycloakTokenValidator,
                            TokenRevocationService tokenRevocationService) {
        this.authorizationService = authorizationService;
        this.keycloakTokenValidator = keycloakTokenValidator;
        this.tokenRevocationService = tokenRevocationService;
    }

    /**
     * End-point to logout the session.
     * Revokes Keycloak JWT tokens in shared Redis and removes legacy OAuth2 authorizations.
     *
     * @param tokenWrapper containing the access token
     * @return ResponseInfo indicating success or failure
     */
    @PostMapping("/_logout")
    public ResponseInfo deleteToken(@RequestBody TokenWrapper tokenWrapper) {
        String accessToken = tokenWrapper.getAccessToken();

        if (accessToken == null || accessToken.trim().isEmpty()) {
            throw new IllegalArgumentException("Access token is required");
        }

        String trimmedToken = accessToken.trim();

        // 1) Revoke Keycloak JWT token / session in shared Redis if it's a valid JWT
        try {
            Jwt jwt = keycloakTokenValidator.decodeWithoutRevocationCheck(trimmedToken);
            tokenRevocationService.revokeJwt(jwt);
            log.info("SECURITY_AUDIT event=LOGOUT_SUCCESS username={} sub={} sid={}",
                    jwt.getClaimAsString("preferred_username"), jwt.getSubject(), jwt.getClaimAsString("sid"));
            return new ResponseInfo("", "", System.currentTimeMillis(), "", "", "Logout successfully");
        } catch (JwtException ex) {
            log.debug("Token is not a valid active Keycloak JWT during logout: {}", ex.getMessage());
        }

        // 2) Legacy OAuth2AuthorizationService cleanup (for opaque/legacy tokens)
        OAuth2Authorization authorization = authorizationService.findByToken(trimmedToken, OAuth2TokenType.ACCESS_TOKEN);

        if (authorization != null) {
            authorizationService.remove(authorization);
            return new ResponseInfo("", "", System.currentTimeMillis(), "", "", "Logout successfully");
        } else {
            return new ResponseInfo("", "", System.currentTimeMillis(), "", "", "Token not found or already expired");
        }
    }

    /**
     * Keycloak Backchannel Logout endpoint (OIDC Back-Channel Logout 1.0).
     * Receives form-urlencoded logout_token from Keycloak and revokes the session in Redis.
     */
    @PostMapping(value = "/_keycloak-backchannel-logout", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    public ResponseEntity<Void> backchannelLogout(@RequestParam("logout_token") String logoutToken) {
        if (logoutToken == null || logoutToken.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        try {
            Jwt jwt = keycloakTokenValidator.validateLogoutToken(logoutToken.trim());
            String sid = jwt.getClaimAsString("sid");
            if (sid != null && !sid.isBlank()) {
                tokenRevocationService.revokeSession(sid);
            }
            return ResponseEntity.ok().build();
        } catch (JwtException ex) {
            log.warn("Invalid Keycloak backchannel logout_token: {}", ex.getMessage());
            return ResponseEntity.badRequest().build();
        }
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleError(Exception ex) {
        ex.printStackTrace();
        ErrorResponse response = new ErrorResponse();
        ResponseInfo responseInfo = new ResponseInfo("", "", System.currentTimeMillis(), "", "", "Logout failed");
        response.setResponseInfo(responseInfo);
        Error error = new Error();
        error.setCode(400);
        error.setDescription("Logout failed: " + ex.getMessage());
        response.setError(error);
        return new ResponseEntity<>(response, HttpStatus.BAD_REQUEST);
    }
}
