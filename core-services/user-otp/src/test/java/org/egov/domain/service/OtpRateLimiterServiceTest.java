package org.egov.domain.service;

import org.egov.domain.exception.OtpFloodLimitExceededException;
import org.junit.Before;
import org.junit.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.Assert.assertEquals;

public class OtpRateLimiterServiceTest {

    private final OtpRateLimiterService limiter = new OtpRateLimiterService();

    @Before
    public void noPauseBetweenRequests() {
        ReflectionTestUtils.setField(limiter, "minIntervalSeconds", 0L);
    }

    @Test
    public void onePhoneHasOneLimitHoweverItIsWritten() {
        assertEquals(5, allowed("9222222222", "09222222222", "919222222222", "0919222222222", "9222222222", "0009222222222"));
    }

    @Test
    public void otherPhonesAndEmailsHaveTheirOwnLimit() {
        assertEquals(5, allowed("9222222222", "9222222222", "9222222222", "9222222222", "9222222222", "9222222222"));
        assertEquals(1, allowed("9222222223"));
        assertEquals(2, allowed("a9222222222", "9222222222@example.org"));
    }

    private int allowed(String... numbers) {
        int count = 0;
        for (String number : numbers) {
            try {
                limiter.validateRateLimit(number);
                count++;
            } catch (OtpFloodLimitExceededException e) {
                // refused
            }
        }
        return count;
    }
}
