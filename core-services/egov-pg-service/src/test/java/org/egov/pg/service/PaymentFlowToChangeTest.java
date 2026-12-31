package org.egov.pg.service;

import static org.egov.pg.service.PaymentFlowFixture.bank;
import static org.egov.pg.service.PaymentFlowFixture.payment;
import static org.junit.jupiter.api.Assertions.assertEquals;

import org.egov.pg.models.Transaction;
import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.junit.jupiter.api.Test;

/** What the service does today but should not. Each test is turned around when its problem is fixed. */
class PaymentFlowToChangeTest {

    /** Should stay PENDING, so that the reconciliation jobs ask the bank again. */
    @Test
    void aPendingAnswerFromTheBankIsSavedAsFailure() {
        PaymentFlowFixture flow = new PaymentFlowFixture(false,
                bank("AXIS", "vpc_MerchTxnRef", TxnStatusEnum.PENDING, "100.00"));
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);

        assertEquals(TxnStatusEnum.FAILURE, flow.openSuccessPage().getTxnStatus());
    }

    /** Should ask for no receipt, because the payment is already complete. */
    @Test
    void refreshingAPaidPageAsksForAReceiptAgain() {
        PaymentFlowFixture flow = new PaymentFlowFixture(false,
                bank("AXIS", "vpc_MerchTxnRef", TxnStatusEnum.SUCCESS, "100.00"));
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.SUCCESS);

        flow.openSuccessPage();

        assertEquals(1, flow.receiptsRequested().size());
    }

    /** Should be refused: the pending check must use the bills being paid. */
    @Test
    void thePendingCheckLooksOnlyAtTheOuterBill() {
        PaymentFlowFixture flow = new PaymentFlowFixture(false,
                bank("AXIS", "vpc_MerchTxnRef", TxnStatusEnum.SUCCESS, "100.00"));
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);
        Transaction second = payment("AXIS", "bill-1", "100");
        second.setBillId("bill-2");

        assertEquals(TxnStatusEnum.PENDING, flow.start(second).getTxnStatus());
    }
}
