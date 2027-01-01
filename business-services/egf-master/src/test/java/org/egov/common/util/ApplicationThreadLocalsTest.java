package org.egov.common.util;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

public class ApplicationThreadLocalsTest {

    @AfterEach
    public void clear() {
        ApplicationThreadLocals.clearValues();
    }

    @Test
    public void aRequestKeepsItsTenantWhenAnotherRequestComesIn() throws InterruptedException {
        ApplicationThreadLocals.setTenantId("dl.djb");

        Thread otherRequest = new Thread(() -> {
            ApplicationThreadLocals.setTenantId("dl");
            ApplicationThreadLocals.clearValues();
        });
        otherRequest.start();
        otherRequest.join();

        assertEquals("dl.djb", ApplicationThreadLocals.getTenantId().get());
    }
}
