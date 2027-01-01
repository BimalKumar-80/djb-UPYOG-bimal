package org.egov.auditservice.service.implementations;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.bouncycastle.crypto.digests.SHA256Digest;
import org.bouncycastle.crypto.macs.HMac;
import org.bouncycastle.crypto.params.KeyParameter;
import org.egov.auditservice.repository.AuditServiceRepository;
import org.egov.auditservice.web.models.AuditLog;
import org.egov.auditservice.web.models.ObjectIdWrapper;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

class HmacVerifyTest {

    private final HmacImplementation signer = new HmacImplementation();

    private final AuditServiceRepository repository = mock(AuditServiceRepository.class);

    @BeforeEach
    void setUp() {
        HMac hMac = new HMac(new SHA256Digest());
        hMac.init(new KeyParameter("test-key".getBytes()));
        ReflectionTestUtils.setField(signer, "hMac", hMac);
        ReflectionTestUtils.setField(signer, "objectMapper", new ObjectMapper());
        ReflectionTestUtils.setField(signer, "repository", repository);
    }

    @Test
    void acceptsTheLatestEntryOfAnyTable() {
        when(repository.getLatestAuditLogs("1")).thenReturn(Arrays.asList(entry("{\"a\":1}"), entry("{\"b\":2}")));

        assertTrue(signer.verify(record(Map.of("b", 2))));
        assertThrows(CustomException.class, () -> signer.verify(record(Map.of("b", 3))));
    }

    @Test
    void signsTheSameWhenCalledInParallel() {
        List<String> data = IntStream.range(0, 20000).mapToObj(i -> "record " + i).collect(Collectors.toList());
        List<String> oneByOne = data.stream().map(signer::hashData).collect(Collectors.toList());

        assertEquals(oneByOne, data.parallelStream().map(signer::hashData).collect(Collectors.toList()));
    }

    private AuditLog entry(String data) {
        return AuditLog.builder().integrityHash(signer.hashData(data)).build();
    }

    private ObjectIdWrapper record(Map<String, Object> keyValuePairs) {
        return ObjectIdWrapper.builder().objectId("1").keyValuePairs(keyValuePairs).build();
    }
}
