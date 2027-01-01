package org.egov.test;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.egov.dataupload.model.JobSearchRequest;
import org.egov.dataupload.repository.DataUploadQueryBuilder;
import org.junit.jupiter.api.Test;

public class DataUploadQueryBuilderTest {

    @Test
    public void passesAllValuesAsParameters() {
        JobSearchRequest request = new JobSearchRequest();
        request.setTenantId("dl.djb");
        request.setCodes(Arrays.asList("J1", "x') OR ('1'='1"));
        request.setStatuses(Collections.singletonList("completed"));
        List<Object> values = new ArrayList<>();

        String query = new DataUploadQueryBuilder().getQuery(request, values);

        assertEquals("select * from egdu_uploadregistry WHERE TENANTID = ? AND code IN (?,?) AND status IN (?)", query);
        assertEquals(Arrays.asList("dl.djb", "J1", "x') OR ('1'='1", "completed"), values);
    }
}
