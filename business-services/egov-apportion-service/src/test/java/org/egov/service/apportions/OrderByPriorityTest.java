package org.egov.service.apportions;

import org.egov.config.ApportionConfig;
import org.egov.service.TaxHeadMasterService;
import org.egov.web.models.ApportionRequestV2;
import org.egov.web.models.Bucket;
import org.egov.web.models.TaxDetail;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

public class OrderByPriorityTest {

    private OrderByPriority apportion;

    @BeforeEach
    public void setUp() {
        ApportionConfig config = new ApportionConfig();
        config.setApportionByValueAndOrder(true);
        TaxHeadMasterService taxHeadMasterService = mock(TaxHeadMasterService.class);
        when(taxHeadMasterService.getAdvanceTaxHead(any(), any())).thenReturn("WS_ADVANCE_CARRYFORWARD");
        apportion = new OrderByPriority(taxHeadMasterService, config);
    }

    @Test
    public void partPaymentGoesToTheOldestPeriodFirst() {
        List<TaxDetail> result = apportion.apportionPaidAmount(request("150",
                period("new", 2L, bucket("n", "WS_CHARGE", "100")), period("old", 1L, bucket("o", "WS_CHARGE", "100"))), null);

        assertEquals("old", result.get(0).getEntityId());
        assertAmount("100", result.get(0).getBuckets().get(0).getAdjustedAmount());
        assertAmount("50", result.get(1).getBuckets().get(0).getAdjustedAmount());
        assertAmount("100", result.get(0).getAmountPaid());
        assertAmount("50", result.get(1).getAmountPaid());
    }

    @Test
    public void rebateIsUsedBeforeTheCharge() {
        List<TaxDetail> result = apportion.apportionPaidAmount(request("90",
                period("d", 1L, bucket("c", "WS_CHARGE", "100"), bucket("r", "WS_REBATE", "-10"))), null);

        assertAmount("-10", adjusted(result, "r"));
        assertAmount("100", adjusted(result, "c"));
        assertAmount("90", result.get(0).getAmountPaid());
    }

    @Test
    public void amountPaidOverTheBillBecomesAnAdvance() {
        List<TaxDetail> result = apportion.apportionPaidAmount(request("130",
                period("d", 1L, bucket("c", "WS_CHARGE", "100"))), null);

        Bucket advance = result.get(0).getBuckets().get(1);
        assertEquals("WS_ADVANCE_CARRYFORWARD", advance.getTaxHeadCode());
        assertAmount("-30", advance.getAmount());
        assertAmount("130", result.get(0).getAmountPaid());
    }

    private BigDecimal adjusted(List<TaxDetail> details, String id) {
        return details.get(0).getBuckets().stream().filter(bucket -> id.equals(bucket.getEntityId())).findFirst().get()
                .getAdjustedAmount();
    }

    private void assertAmount(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "expected " + expected + " but was " + actual);
    }

    private ApportionRequestV2 request(String paid, TaxDetail... periods) {
        ApportionRequestV2 request = ApportionRequestV2.builder().businessService("WS").amountPaid(new BigDecimal(paid))
                .isAdvanceAllowed(true).build();
        for (TaxDetail period : periods)
            request.addTaxDetail(period);
        return request;
    }

    private TaxDetail period(String id, Long from, Bucket... buckets) {
        TaxDetail detail = TaxDetail.builder().entityId(id).fromPeriod(from).amountPaid(BigDecimal.ZERO)
                .amountToBePaid(BigDecimal.ZERO).build();
        for (Bucket bucket : buckets) {
            detail.addBucket(bucket);
            detail.setAmountToBePaid(detail.getAmountToBePaid().add(bucket.getAmount()));
        }
        return detail;
    }

    private Bucket bucket(String id, String taxHead, String amount) {
        return Bucket.builder().entityId(id).taxHeadCode(taxHead).amount(new BigDecimal(amount))
                .adjustedAmount(BigDecimal.ZERO).priority(1).build();
    }
}
