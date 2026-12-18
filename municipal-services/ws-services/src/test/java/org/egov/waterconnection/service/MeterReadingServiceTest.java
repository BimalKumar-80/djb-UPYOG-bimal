package org.egov.waterconnection.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.waterconnection.repository.ServiceRequestRepository;
import org.egov.waterconnection.util.WaterServicesUtil;
import org.egov.waterconnection.web.models.WaterConnection;
import org.egov.waterconnection.web.models.OwnerInfo;
import org.egov.waterconnection.web.models.WaterConnectionRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MeterReadingServiceTest {

    @Mock
    private ServiceRequestRepository serviceRequestRepository;

    @Mock
    private WaterServicesUtil waterServicesUtil;

    private MeterReadingService service;

    @BeforeEach
    void setUp() {
        when(waterServicesUtil.getMeterAccountRegisterURL()).thenReturn(new StringBuilder("/meterAccount/_register"));
        service = new MeterReadingService();
        org.springframework.test.util.ReflectionTestUtils.setField(service, "mapper", new ObjectMapper());
        org.springframework.test.util.ReflectionTestUtils.setField(service, "serviceRequestRepository",
                serviceRequestRepository);
        org.springframework.test.util.ReflectionTestUtils.setField(service, "waterServiceUtil", waterServicesUtil);
        org.springframework.test.util.ReflectionTestUtils.setField(service, "meterAccountCategoryMapper",
                new MeterAccountCategoryMapper());
    }

    @Test
    void processRegistersMeterAccountWithoutPropertyOrConnectionSearch() {
        Map<String, Object> response = new HashMap<String, Object>();
        response.put("meterAccounts", Collections.singletonList(Collections.singletonMap("connectionNo", "ACCT-1")));
        when(serviceRequestRepository.fetchResult(any(StringBuilder.class), any())).thenReturn(response);

        // WaterConnection extends Connection. Lombok @Builder on the subclass
        // does not expose inherited Connection fields, so use the no-args
        // constructor and generated setters for both inherited and local fields.
        WaterConnection connection = new WaterConnection();
        connection.setTenantId("dl.djb");
        connection.setConnectionNo("ACCT-1");
        connection.setOldConnectionNo("OLD-ACCT-1");
        // Actual DJB activation event shape: connectionCategory is null,
        // while additionalDetails.categoryType carries DOMESTIC.
        connection.setConnectionCategory(null);
        Map<String, Object> additionalDetails = new HashMap<String, Object>();
        additionalDetails.put("categoryType", "DOMESTIC");
        additionalDetails.put("completeAddress",
                "57/29, Street Name 24, near Moti Sweets, Rang Puri Pahari, Bijwasan, Delhi, 110070");
        connection.setAdditionalDetails(additionalDetails);
        connection.setMeterId("METER-001");
        connection.setWaterSource("BOREWELL");
        OwnerInfo owner = new OwnerInfo();
        owner.setUuid("consumer-uuid-001");
        owner.setName("DJB Test Consumer");
        owner.setEmailId("consumer@example.test");
        owner.setMobileNumber("9876543210");
        owner.setCorrespondenceAddress(null);
        owner.setPermanentAddress(null);
        connection.setConnectionHolders(Collections.singletonList(owner));
        connection.setMeterInstallationDate(1700000000000L);
        connection.setConnectionExecutionDate(1700000000L);
        WaterConnectionRequest request = WaterConnectionRequest.builder().waterConnection(connection).build();

        service.process(request, "create-meter-reading");

        ArgumentCaptor<Object> payloadCaptor = ArgumentCaptor.forClass(Object.class);
        verify(serviceRequestRepository).fetchResult(any(StringBuilder.class), payloadCaptor.capture());
        Map<?, ?> payload = (Map<?, ?>) payloadCaptor.getValue();
        Map<?, ?> meterAccount = (Map<?, ?>) payload.get("meterAccount");
        assertEquals("ACCT-1", meterAccount.get("connectionNo"));
        assertEquals("OLD-ACCT-1", meterAccount.get("oldConnectionNo"));
        assertEquals("CAT_I", meterAccount.get("categoryCode"));
        assertEquals("METER-001", meterAccount.get("meterNumber"));
        assertEquals(1700000000000L, meterAccount.get("accountActivationDate"));
        assertEquals(1700000000000L, meterAccount.get("meterInstallationDate"));
        assertEquals("ACTIVE", meterAccount.get("accountStatus"));
        assertEquals("consumer-uuid-001", meterAccount.get("consumerUuid"));
        assertEquals("DJB Test Consumer", meterAccount.get("consumerName"));
        assertEquals("consumer@example.test", meterAccount.get("consumerEmail"));
        assertEquals("9876543210", meterAccount.get("mobileNumber"));
        assertEquals("57/29, Street Name 24, near Moti Sweets, Rang Puri Pahari, Bijwasan, Delhi, 110070",
                meterAccount.get("consumerAddress"));
        Map<?, ?> billingProfile = (Map<?, ?>) meterAccount.get("billingProfile");
        assertEquals(Boolean.TRUE, billingProfile.get("additionalWaterSource"));
    }

    @Test
    void processFailsRegistrationWhenRegistryDoesNotConfirmAccount() {
        when(serviceRequestRepository.fetchResult(any(StringBuilder.class), any())).thenReturn(null);

        WaterConnection connection = new WaterConnection();
        connection.setTenantId("dl.djb");
        connection.setConnectionNo("ACCT-2");
        connection.setConnectionCategory("COMMERCIAL");
        connection.setMeterId("METER-002");
        connection.setMeterInstallationDate(1700000000000L);
        connection.setConnectionExecutionDate(1700000000000L);
        WaterConnectionRequest request = WaterConnectionRequest.builder().waterConnection(connection).build();

        assertThrows(MeterAccountRegistrationException.class,
                () -> service.process(request, "create-meter-reading"));
    }
}
