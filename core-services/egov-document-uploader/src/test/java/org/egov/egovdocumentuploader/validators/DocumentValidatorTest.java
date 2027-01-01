package org.egov.egovdocumentuploader.validators;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Collections;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

class DocumentValidatorTest {

    private final DocumentValidator validator = new DocumentValidator();

    @Test
    void allowsTheOwnTenantAndTheTenantsBelow() {
        assertDoesNotThrow(() -> validator.validateUserTenant(requestOf("dl.djb", null), "dl.djb"));
        assertDoesNotThrow(() -> validator.validateUserTenant(requestOf("dl", null), "dl.djb"));
        assertDoesNotThrow(() -> validator.validateUserTenant(requestOf("dl.djb", "dl.two"), "dl.two"));
        assertDoesNotThrow(() -> validator.validateUserTenant(requestOf(null, "dl.djb"), "dl.djb"));
    }

    @Test
    void refusesOtherTenants() {
        assertThrows(CustomException.class, () -> validator.validateUserTenant(requestOf("dl.djb", "dl.djb"), "dl.two"));
        assertThrows(CustomException.class, () -> validator.validateUserTenant(requestOf("dl.djb", null), "dl"));
        assertThrows(CustomException.class, () -> validator.validateUserTenant(requestOf("dl.djb", null), "dl.djb2"));
        assertThrows(CustomException.class, () -> validator.validateUserTenant(requestOf(null, null), "dl.djb"));
    }

    private RequestInfo requestOf(String tenantId, String roleTenantId) {
        Role role = Role.builder().code("EMPLOYEE").tenantId(roleTenantId).build();
        return RequestInfo.builder().userInfo(User.builder().tenantId(tenantId).roles(Collections.singletonList(role)).build()).build();
    }
}
