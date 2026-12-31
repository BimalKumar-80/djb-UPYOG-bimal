package org.egov.pt.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.egov.common.contract.request.RequestInfo;
import org.egov.pt.models.Address;
import org.egov.pt.models.Locality;
import org.egov.pt.models.Property;
import org.egov.pt.repository.ServiceRequestRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
public class BoundaryServiceUnauthorisedColonyTest {

    @Mock
    private ServiceRequestRepository serviceRequestRepository;

    @Mock
    private ObjectMapper mapper;

    @InjectMocks
    private BoundaryService boundaryService;

    @Test
    public void testGetAreaType_SkipsLocationCallForUcPrefixedLocalityCode() {
        Property property = Property.builder()
                .tenantId("dl.djb")
                .propertyId("PG-PT-DJB-0001")
                .address(Address.builder()
                        .locality(Locality.builder().code("UC_0007").build())
                        .build())
                .build();

        assertDoesNotThrow(() -> boundaryService.getAreaType(property, new RequestInfo(), "REVENUE"));
        verifyNoInteractions(serviceRequestRepository);
        assertEquals("UC_0007", property.getAddress().getLocality().getName());
    }

    @Test
    public void testGetAreaType_SkipsLocationCallAndPopulatesLocalityFromAdditionalDetails() {
        ObjectMapper om = new ObjectMapper();
        ObjectNode additionalDetails = om.createObjectNode();
        additionalDetails.put("colonyType", "UNAUTHORISED");
        ObjectNode uc = om.createObjectNode();
        uc.put("code", "UC_0008");
        uc.put("name", "Inder Prasth Colony Nathu Pura, Burari, Delhi-84");
        additionalDetails.set("unauthorisedColony", uc);

        Property property = Property.builder()
                .tenantId("dl.djb")
                .address(Address.builder().build())
                .additionalDetails(additionalDetails)
                .build();

        assertDoesNotThrow(() -> boundaryService.getAreaType(property, new RequestInfo(), "REVENUE"));
        verifyNoInteractions(serviceRequestRepository);
        assertNotNull(property.getAddress().getLocality());
        assertEquals("UC_0008", property.getAddress().getLocality().getCode());
        assertEquals("Inder Prasth Colony Nathu Pura, Burari, Delhi-84", property.getAddress().getLocality().getName());
    }

    @Test
    public void testIsUnauthorisedColony_FalseForAuthorisedProperty() {
        Property property = Property.builder()
                .tenantId("dl.djb")
                .address(Address.builder()
                        .locality(Locality.builder().code("W142L021").name("JANGPURA BLOCK G").build())
                        .build())
                .build();

        assertFalse(BoundaryService.isUnauthorisedColony(property));
    }
}
