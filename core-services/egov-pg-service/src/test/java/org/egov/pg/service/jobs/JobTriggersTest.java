package org.egov.pg.service.jobs;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.egov.pg.config.AppProperties;
import org.egov.pg.service.jobs.dailyReconciliation.DailyReconciliationJob;
import org.egov.pg.service.jobs.dailyReconciliation.DailyReconciliationJobConfig;
import org.egov.pg.service.jobs.earlyReconciliation.EarlyReconciliationJob;
import org.egov.pg.service.jobs.earlyReconciliation.EarlyReconciliationJobConfig;
import org.junit.jupiter.api.Test;
import org.quartz.CronTrigger;
import org.quartz.JobDetail;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;

class JobTriggersTest {

    @Test
    void eachTriggerStartsItsOwnJob() {
        AppProperties props = mock(AppProperties.class);
        when(props.getEarlyReconcileJobRunInterval()).thenReturn(15);
        try (AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext()) {
            context.registerBean(AppProperties.class, () -> props);
            context.register(EarlyReconciliationJobConfig.class, DailyReconciliationJobConfig.class);
            context.refresh();

            assertStarts(context, "earlyReconciliationTrigger", "0 0/15 * * * ?", EarlyReconciliationJob.class);
            assertStarts(context, "dailyReconciliationTrigger", "0 0 0,12 * * ?", DailyReconciliationJob.class);
        }
    }

    private void assertStarts(AnnotationConfigApplicationContext context, String name, String times, Class<?> job) {
        CronTrigger trigger = context.getBean(name, CronTrigger.class);
        assertEquals(times, trigger.getCronExpression());
        JobDetail started = context.getBeansOfType(JobDetail.class).values().stream()
                .filter(detail -> detail.getKey().equals(trigger.getJobKey())).findFirst().orElseThrow();
        assertEquals(job, started.getJobClass());
    }
}
