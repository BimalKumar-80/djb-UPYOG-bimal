package org.egov.pt.validator;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.egov.common.contract.request.RequestInfo;
import org.egov.pt.models.Address;
import org.egov.pt.models.Locality;
import org.egov.pt.models.Property;
import org.egov.pt.service.BoundaryService;
import org.egov.pt.util.PTConstants;
import org.egov.pt.util.PropertyUtil;
import org.egov.pt.web.contracts.PropertyRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class PropertyValidatorUnauthorisedColonyTest {

    @Mock
    private PropertyUtil propertyUtil;

    @InjectMocks
    private PropertyValidator propertyValidator;

    private ObjectMapper mapper;
    private RequestInfo requestInfo;

    @BeforeEach
    public void setUp() {
        mapper = new ObjectMapper();
        requestInfo = new RequestInfo();
    }

    private PropertyRequest buildUnauthorisedRequest(String ucCode, String ucName, String localityCode, String colonyCategory) {
        ObjectNode additionalDetails = mapper.createObjectNode();
        additionalDetails.put("colonyType", "UNAUTHORISED");
        additionalDetails.put("isUnauthorisedColony", true);
        if (ucCode != null || ucName != null) {
            ObjectNode ucNode = mapper.createObjectNode();
            if (ucCode != null) ucNode.put("code", ucCode);
            if (ucName != null) ucNode.put("name", ucName);
            additionalDetails.set("unauthorisedColony", ucNode);
        }

        Address address = Address.builder()
                .city("dl.djb")
                .colonyMcdCategory(colonyCategory)
                .locality(localityCode != null ? Locality.builder().code(localityCode).build() : null)
                .build();

        Property property = Property.builder()
                .tenantId("dl.djb")
                .address(address)
                .additionalDetails(additionalDetails)
                .build();

        return PropertyRequest.builder()
                .requestInfo(requestInfo)
                .property(property)
                .build();
    }

    @Test
    public void testAuthorisedProperty_SkipsUnauthorisedValidation() {
        Property property = Property.builder()
                .tenantId("dl.djb")
                .address(Address.builder()
                        .locality(Locality.builder().code("W142L021").name("JANGPURA BLOCK G").build())
                        .colonyMcdCategory("D")
                        .build())
                .build();
        PropertyRequest request = PropertyRequest.builder().requestInfo(requestInfo).property(property).build();

        Map<String, String> errorMap = new HashMap<>();
        assertFalse(BoundaryService.isUnauthorisedColony(property));
        propertyValidator.validateUnauthorisedColony(request, errorMap);

        assertTrue(errorMap.isEmpty());
        verifyNoInteractions(propertyUtil);
    }

    @Test
    public void testValidUnauthorisedColony_PassesAndSyncsLocality() {
        String ucName = "Inder Prasth Colony Nathu Pura, Burari, Delhi-84";
        PropertyRequest request = buildUnauthorisedRequest("UC_0007", ucName, null, "H");

        Map<String, List<String>> mdmsResponse = new HashMap<>();
        mdmsResponse.put(PTConstants.MDMS_PT_UNAUTHORISED_COLONIES, Arrays.asList("UC_0001", "UC_0007"));
        when(propertyUtil.getAttributeValues(
                eq("dl.djb"),
                eq(PTConstants.MDMS_PT_MOD_NAME),
                eq(Collections.singletonList(PTConstants.MDMS_PT_UNAUTHORISED_COLONIES)),
                eq("$.*.code"),
                eq(PTConstants.JSONPATH_CODES),
                any(RequestInfo.class)))
                .thenReturn(mdmsResponse);

        Map<String, String> errorMap = new HashMap<>();
        propertyValidator.validateUnauthorisedColony(request, errorMap);

        assertTrue(errorMap.isEmpty());
        assertNotNull(request.getProperty().getAddress().getLocality());
        assertEquals("UC_0007", request.getProperty().getAddress().getLocality().getCode());
        assertEquals(ucName, request.getProperty().getAddress().getLocality().getName());
    }

    @Test
    public void testUnauthorisedColony_MissingColonyCategory_AddsError() {
        PropertyRequest request = buildUnauthorisedRequest("UC_0007", "Test UC", "UC_0007", "");

        Map<String, List<String>> mdmsResponse = new HashMap<>();
        mdmsResponse.put(PTConstants.MDMS_PT_UNAUTHORISED_COLONIES, Collections.singletonList("UC_0007"));
        when(propertyUtil.getAttributeValues(any(), any(), any(), any(), any(), any()))
                .thenReturn(mdmsResponse);

        Map<String, String> errorMap = new HashMap<>();
        propertyValidator.validateUnauthorisedColony(request, errorMap);

        assertTrue(errorMap.containsKey("EG_PT_COLONY_CATEGORY_REQUIRED"));
    }

    @Test
    public void testUnauthorisedColony_InvalidCode_AddsError() {
        PropertyRequest request = buildUnauthorisedRequest("UC_9999", "Unknown", "UC_9999", "D");

        Map<String, List<String>> mdmsResponse = new HashMap<>();
        mdmsResponse.put(PTConstants.MDMS_PT_UNAUTHORISED_COLONIES, Collections.singletonList("UC_0007"));
        when(propertyUtil.getAttributeValues(any(), any(), any(), any(), any(), any()))
                .thenReturn(mdmsResponse);

        Map<String, String> errorMap = new HashMap<>();
        propertyValidator.validateUnauthorisedColony(request, errorMap);

        assertTrue(errorMap.containsKey("EG_PT_INVALID_UNAUTHORISED_COLONY"));
    }

    @Test
    public void testUnauthorisedColony_MissingCode_AddsError() {
        PropertyRequest request = buildUnauthorisedRequest(null, null, null, "D");

        Map<String, String> errorMap = new HashMap<>();
        propertyValidator.validateUnauthorisedColony(request, errorMap);

        assertTrue(errorMap.containsKey("EG_PT_UNAUTHORISED_COLONY_REQUIRED"));
        verifyNoInteractions(propertyUtil);
    }

    @Test
    public void testUnauthorisedColony_MismatchedLocalityAndUcCode_AddsError() {
        PropertyRequest request = buildUnauthorisedRequest("UC_0007", "Test UC", "W142L021", "D");

        Map<String, String> errorMap = new HashMap<>();
        propertyValidator.validateUnauthorisedColony(request, errorMap);

        assertTrue(errorMap.containsKey("EG_PT_UNAUTHORISED_COLONY_MISMATCH"));
        verifyNoInteractions(propertyUtil);
    }
}
