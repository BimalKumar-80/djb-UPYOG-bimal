package org.egov.pg.service.jobs;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.concurrent.TimeUnit;

import org.egov.common.contract.request.RequestInfo;
import org.egov.pg.config.AppProperties;
import org.egov.pg.models.Transaction;
import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.egov.pg.repository.TransactionRepository;
import org.egov.pg.service.TransactionService;
import org.egov.pg.service.jobs.dailyReconciliation.DailyReconciliationJob;
import org.egov.pg.service.jobs.earlyReconciliation.EarlyReconciliationJob;
import org.egov.pg.web.models.TransactionCriteria;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.quartz.Job;
import org.springframework.test.util.ReflectionTestUtils;

/** The two jobs that ask the bank again about payments still pending. */
class ReconciliationJobsTest {

    private final AppProperties props = mock(AppProperties.class);
    private final TransactionService service = mock(TransactionService.class);
    private final TransactionRepository repository = mock(TransactionRepository.class);

    @BeforeEach
    void onePendingPayment() {
        when(props.getEarlyReconcileJobRunInterval()).thenReturn(15);
        when(props.getDailyReconcileMaxAgeDays()).thenReturn(7);
        when(props.getEgovPgReconciliationSystemUserUuid()).thenReturn("system-user");
        when(repository.fetchTransactionsByTimeRange(any(), any(), any())).thenReturn(
                Collections.singletonList(Transaction.builder().txnId("T1").build()));
        when(service.updateTransaction(any(), any())).thenReturn(Collections.emptyList());
    }

    @Test
    void theEarlyJobChecksPaymentsFifteenToThirtyMinutesOld() {
        EarlyReconciliationJob job = prepare(new EarlyReconciliationJob());
        job.init();
        long before = System.currentTimeMillis();
        job.execute(null);

        long[] range = checkedRange();
        assertMinutesBefore(before, 30, range[0]);
        assertMinutesBefore(before, 15, range[1]);
    }

    @Test
    void theDailyJobChecksOlderPaymentsUpToTheLimit() {
        DailyReconciliationJob job = prepare(new DailyReconciliationJob());
        job.init();
        long before = System.currentTimeMillis();
        job.execute(null);

        long[] range = checkedRange();
        assertMinutesBefore(before, 7 * 24 * 60, range[0]);
        assertMinutesBefore(before, 30, range[1]);
    }

    @Test
    void onePaymentThatFailsDoesNotStopTheOthers() {
        when(repository.fetchTransactionsByTimeRange(any(), any(), any())).thenReturn(Arrays.asList(
                Transaction.builder().txnId("BROKEN").build(), Transaction.builder().txnId("T1").build()));
        when(service.updateTransaction(any(), eq(Collections.singletonMap("eg_pg_txnid", "BROKEN"))))
                .thenThrow(new IllegalStateException("bank not reachable"));

        for (Job job : new Job[] {prepare(new EarlyReconciliationJob()), prepare(new DailyReconciliationJob())}) {
            clearInvocations(service);
            assertDoesNotThrow(() -> job.execute(null));
            verify(service).updateTransaction(any(), eq(Collections.singletonMap("eg_pg_txnid", "T1")));
        }
    }

    private <T> T prepare(T job) {
        ReflectionTestUtils.setField(job, "appProperties", props);
        ReflectionTestUtils.setField(job, "transactionService", service);
        ReflectionTestUtils.setField(job, "transactionRepository", repository);
        return job;
    }

    /** Checks who asked, and for which payment, then returns the time range used. */
    private long[] checkedRange() {
        ArgumentCaptor<RequestInfo> request = ArgumentCaptor.forClass(RequestInfo.class);
        verify(service).updateTransaction(request.capture(),
                eq(Collections.singletonMap("eg_pg_txnid", "T1")));
        assertEquals("system-user", request.getValue().getUserInfo().getUuid());
        assertEquals("SYSTEM", request.getValue().getUserInfo().getType());

        ArgumentCaptor<TransactionCriteria> criteria = ArgumentCaptor.forClass(TransactionCriteria.class);
        ArgumentCaptor<Long> from = ArgumentCaptor.forClass(Long.class);
        ArgumentCaptor<Long> to = ArgumentCaptor.forClass(Long.class);
        verify(repository).fetchTransactionsByTimeRange(criteria.capture(), from.capture(), to.capture());
        assertEquals(TxnStatusEnum.PENDING, criteria.getValue().getTxnStatus());
        return new long[] {from.getValue(), to.getValue()};
    }

    private static void assertMinutesBefore(long now, int minutes, long actual) {
        assertEquals(now - TimeUnit.MINUTES.toMillis(minutes), actual, TimeUnit.SECONDS.toMillis(30));
    }
}
