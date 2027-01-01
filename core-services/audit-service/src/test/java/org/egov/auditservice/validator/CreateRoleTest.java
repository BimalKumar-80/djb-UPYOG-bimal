package org.egov.auditservice.validator;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Collections;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class CreateRoleTest {

    private final AuditServiceValidator validator = new AuditServiceValidator();

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(validator, "auditLogCreateRoles", Collections.singletonList("SUPERUSER"));
    }

    @Test
    void allowsTheConfiguredRoleOnly() {
        assertDoesNotThrow(() -> validator.validateCreateRole(requestOf("SUPERUSER")));
        assertThrows(CustomException.class, () -> validator.validateCreateRole(requestOf("CITIZEN")));
    }

    @Test
    void refusesARequestWithoutUser() {
        assertThrows(CustomException.class, () -> validator.validateCreateRole(null));
        assertThrows(CustomException.class, () -> validator.validateCreateRole(new RequestInfo()));
    }

    private RequestInfo requestOf(String roleCode) {
        User user = User.builder().roles(Collections.singletonList(Role.builder().code(roleCode).build())).build();
        return RequestInfo.builder().userInfo(user).build();
    }
}
