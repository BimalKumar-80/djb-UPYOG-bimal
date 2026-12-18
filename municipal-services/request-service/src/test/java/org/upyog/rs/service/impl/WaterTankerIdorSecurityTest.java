package org.upyog.rs.service.impl;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.upyog.rs.config.RequestServiceConfiguration;
import org.upyog.rs.repository.RequestServiceRepository;
import org.upyog.rs.service.EnrichmentService;
import org.upyog.rs.service.UserService;
import org.upyog.rs.util.VendorUtil;
import org.upyog.rs.web.models.waterTanker.WaterTankerBookingSearchCriteria;

import java.util.Collections;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WaterTankerIdorSecurityTest {

    @Mock
    private RequestServiceRepository requestServiceRepository;

    @Mock
    private EnrichmentService enrichmentService;

    @Mock
    private RequestServiceConfiguration config;

    @Mock
    private UserService userService;

    @Mock
    private VendorUtil vendorUtil;

    @InjectMocks
    private WaterTankerServiceImpl waterTankerService;

    @Test
    void driverSearchIsRestrictedToOwnDriverId() {
        Role driverRole = Role.builder().code("WT_DRIVER").build();
        User driver = User.builder()
                .uuid("driver-uuid-123")
                .type("CITIZEN")
                .roles(Collections.singletonList(driverRole))
                .build();
        RequestInfo requestInfo = RequestInfo.builder().userInfo(driver).build();

        WaterTankerBookingSearchCriteria criteria = WaterTankerBookingSearchCriteria.builder()
                .tenantId("dl.djb")
                .bookingNo("WT-DJB-001948")
                .build();

        when(requestServiceRepository.getWaterTankerBookingDetails(any())).thenReturn(Collections.emptyList());

        waterTankerService.getWaterTankerBookingDetails(requestInfo, criteria);

        assertEquals("driver-uuid-123", criteria.getDriverId());
        assertEquals(Collections.singletonList("driver-uuid-123"), criteria.getDriverIds());
        verify(requestServiceRepository, times(1)).getWaterTankerBookingDetails(criteria);
    }

    @Test
    void unauthenticatedSearchThrowsUnauthorized() {
        RequestInfo requestInfo = RequestInfo.builder().userInfo(null).build();
        WaterTankerBookingSearchCriteria criteria = WaterTankerBookingSearchCriteria.builder()
                .tenantId("dl.djb")
                .bookingNo("WT-DJB-001948")
                .build();

        CustomException ex = assertThrows(CustomException.class,
                () -> waterTankerService.getWaterTankerBookingDetails(requestInfo, criteria));
        assertEquals("UNAUTHORIZED", ex.getCode());
        verify(requestServiceRepository, never()).getWaterTankerBookingDetails(any());
    }

    @Test
    void employeeWithAdditionalOperationalRoleAndDriverRoleRetainsFullAccess() {
        User employee = User.builder()
                .uuid("emp-uuid-123")
                .type("EMPLOYEE")
                .roles(java.util.Arrays.asList(
                        Role.builder().code("EMPLOYEE").build(),
                        Role.builder().code("WT_APPROVER").build(),
                        Role.builder().code("WT_DRIVER").build()))
                .build();
        RequestInfo requestInfo = RequestInfo.builder().userInfo(employee).build();

        WaterTankerBookingSearchCriteria criteria = WaterTankerBookingSearchCriteria.builder()
                .tenantId("dl.djb")
                .bookingNo("WT-DJB-001948")
                .build();

        when(requestServiceRepository.getWaterTankerBookingDetails(any())).thenReturn(Collections.emptyList());

        waterTankerService.getWaterTankerBookingDetails(requestInfo, criteria);

        assertNull(criteria.getDriverId());
        assertNull(criteria.getCreatedBy());
        verify(requestServiceRepository, times(1)).getWaterTankerBookingDetails(criteria);
    }

    @Test
    void employeeWithNullUuidStillAllowedToSearch() {
        User employee = User.builder()
                .id(101L)
                .userName("emp101")
                .type("EMPLOYEE")
                .roles(Collections.singletonList(Role.builder().code("EMPLOYEE").build()))
                .build();
        RequestInfo requestInfo = RequestInfo.builder().userInfo(employee).build();

        WaterTankerBookingSearchCriteria criteria = WaterTankerBookingSearchCriteria.builder()
                .tenantId("dl.djb")
                .build();

        when(requestServiceRepository.getWaterTankerBookingDetails(any())).thenReturn(Collections.emptyList());

        waterTankerService.getWaterTankerBookingDetails(requestInfo, criteria);

        assertNull(criteria.getCreatedBy());
        verify(requestServiceRepository, times(1)).getWaterTankerBookingDetails(criteria);
    }
}
