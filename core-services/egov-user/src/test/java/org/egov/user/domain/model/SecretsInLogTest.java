package org.egov.user.domain.model;

import org.egov.common.contract.request.RequestInfo;
import org.egov.user.web.contract.Otp;
import org.egov.user.web.contract.UserSearchRequest;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;

/** These objects are written to the log as a whole, so they must not print a secret. */
public class SecretsInLogTest {

    private static final String SECRET = "s3cret-value";

    @Test
    public void printsNoSecret() {
        UserSearchRequest search = new UserSearchRequest();
        search.setRequestInfo(RequestInfo.builder().authToken(SECRET).build());

        for (Object logged : new Object[]{
                User.builder().password(SECRET).otpReference(SECRET).access_token(SECRET).build(),
                NonLoggedInUserUpdatePasswordRequest.builder().newPassword(SECRET).otpReference(SECRET).build(),
                Otp.builder().otp(SECRET).build(), search}) {
            assertFalse(logged.toString().contains(SECRET), logged.getClass().getSimpleName());
        }
    }
}
