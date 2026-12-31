package org.egov.pg.service;

import static org.egov.pg.service.PaymentFlowFixture.TXN_ID;
import static org.egov.pg.service.PaymentFlowFixture.VALIDATE_PAYMENT;
import static org.egov.pg.service.PaymentFlowFixture.bank;
import static org.egov.pg.service.PaymentFlowFixture.payment;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.math.BigDecimal;
import java.util.Collections;

import org.egov.pg.models.CollectionPayment;
import org.egov.pg.models.Transaction;
import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.egov.pg.models.enums.CollectionPaymentModeEnum;
import org.egov.pg.service.gateways.nttdata.NttdataGateway;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/** How a payment works from start to receipt. These must stay the same in every change to this service. */
class PaymentFlowTest {

    private final Gateway successBank = bank("AXIS", "vpc_MerchTxnRef", TxnStatusEnum.SUCCESS, "100.00");
    private final PaymentFlowFixture flow = new PaymentFlowFixture(false, successBank);

    @Test
    void startingAPaymentSavesItAsPendingAndReturnsTheBankPage() {
        Transaction started = flow.start(payment("AXIS", "bill-1", "100"));

        assertEquals(TXN_ID, started.getTxnId());
        assertEquals("https://bank.example/pay", started.getRedirectUrl());
        assertEquals("https://djb.example/digit-ui/citizen/payment/success/WS/1?propertyId=1&eg_pg_txnid=" + TXN_ID,
                started.getCallbackUrl());
        assertEquals("starter", started.getAuditDetails().getCreatedBy());
        assertEquals("payer", started.getUser().getUuid());
        JsonNode details = flow.mapper.valueToTree(started.getAdditionalDetails());
        assertEquals("bill-1", details.at("/taxAndPayments/0/billId").asText());
        assertEquals(Collections.singletonList(TxnStatusEnum.PENDING), flow.saved("save"));
        verify(flow.collection).fetchResult(eq(VALIDATE_PAYMENT), any());
        assertTrue(flow.receiptsRequested().isEmpty());
    }

    @Test
    void aBillOfZeroGetsItsReceiptWithoutTheBank() {
        Transaction started = flow.start(payment("AXIS", "bill-1", "0"));

        assertEquals(TxnStatusEnum.SUCCESS, started.getTxnStatus());
        assertEquals(1, flow.receiptsRequested().size());
        verify(successBank, never()).generateRedirectURI(any());
    }

    @Test
    void theAmountMustMatchTheBills() {
        Transaction txn = payment("AXIS", "bill-1", "100");
        txn.setTxnAmount("1");

        assertEquals("TXN_CREATE_INVALID_TXN_AMT", refusal(txn));
    }

    @Test
    void anUnknownGatewayIsRefused() {
        assertEquals("INVALID_PAYMENT_GATEWAY", refusal(payment("OTHER", "bill-1", "100")));
    }

    @Test
    void aBillAlreadyPaidCannotBePaidAgain() {
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.SUCCESS);

        assertEquals("TXN_CREATE_BILL_ALREADY_PAID", refusal(payment("AXIS", "bill-1", "100")));
    }

    @Test
    void aBillWithAPendingPaymentCannotBePaidYet() {
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);

        assertEquals("TXN_ABRUPTLY_DISCARDED", refusal(payment("AXIS", "bill-1", "100")));
    }

    @Test
    void aBillWithAFailedPaymentCanBePaidAgain() {
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.FAILURE);

        assertEquals(TxnStatusEnum.PENDING, flow.start(payment("AXIS", "bill-1", "100")).getTxnStatus());
    }

    @Test
    void aPaidPaymentGetsOneReceiptWithTheRightDetails() {
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);

        Transaction updated = flow.openSuccessPage();

        assertEquals(TxnStatusEnum.SUCCESS, updated.getTxnStatus());
        assertEquals("starter", updated.getAuditDetails().getCreatedBy());
        assertEquals(Collections.singletonList(TxnStatusEnum.SUCCESS), flow.saved("update"));
        assertEquals(1, flow.receiptsRequested().size());
        CollectionPayment receipt = flow.receiptsRequested().get(0);
        assertEquals(TXN_ID, receipt.getTransactionNumber());
        assertEquals(CollectionPaymentModeEnum.ONLINE, receipt.getPaymentMode());
        assertEquals(0, new BigDecimal("100").compareTo(receipt.getTotalAmountPaid()));
        assertEquals("bill-1", receipt.getPaymentDetails().get(0).getBillId());
        assertEquals("Test Payer", receipt.getPaidBy());
        assertEquals("9000000000", receipt.getMobileNumber());
    }

    @Test
    void aPaymentWithAReceiptIsNotReceiptedAgain() {
        Transaction paid = payment("AXIS", "bill-1", "100");
        paid.setReceipt("receipt-1");
        flow.store(paid, TxnStatusEnum.SUCCESS);

        assertEquals(TxnStatusEnum.SUCCESS, flow.openSuccessPage().getTxnStatus());
        assertTrue(flow.receiptsRequested().isEmpty());
    }

    @Test
    void aDifferentAmountFromTheBankGivesNoReceipt() {
        PaymentFlowFixture other = new PaymentFlowFixture(false,
                bank("AXIS", "vpc_MerchTxnRef", TxnStatusEnum.SUCCESS, "1.00"));
        other.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);

        assertEquals(TxnStatusEnum.FAILURE, other.openSuccessPage().getTxnStatus());
        assertTrue(other.receiptsRequested().isEmpty());
    }

    @Test
    void aFailedPaymentGivesNoReceipt() {
        PaymentFlowFixture other = new PaymentFlowFixture(false,
                bank("AXIS", "vpc_MerchTxnRef", TxnStatusEnum.FAILURE, "100.00"));
        other.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);

        assertEquals(TxnStatusEnum.FAILURE, other.openSuccessPage().getTxnStatus());
        assertTrue(other.receiptsRequested().isEmpty());
    }

    @Test
    void theStatusIsNotSavedWhenTheReceiptCannotBeMade() {
        flow.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);
        org.mockito.Mockito.when(flow.collection.fetchResult(any(), any())).thenReturn(java.util.Optional.empty());

        assertThrows(CustomException.class, flow::openSuccessPage);
        assertTrue(flow.saved("update").isEmpty());
    }

    /** The success page sends "transactionId", which is known only because NTTDATA uses that name. */
    @Test
    void theSuccessPageCanUseTheNttdataNameForAnyGateway() {
        PaymentFlowFixture both = new PaymentFlowFixture(false, successBank, nttdata());
        both.store(payment("AXIS", "bill-1", "100"), TxnStatusEnum.PENDING);

        assertEquals(TxnStatusEnum.SUCCESS, both.update(Collections.singletonMap("transactionId", TXN_ID)).getTxnStatus());
        assertEquals(TxnStatusEnum.SUCCESS, both.update(Collections.singletonMap("VPC_MERCHTXNREF", TXN_ID)).getTxnStatus());
    }

    @Test
    void anUpdateNeedsAKnownTransaction() {
        assertEquals("MISSING_UPDATE_TXN_ID", assertThrows(CustomException.class,
                () -> flow.update(Collections.singletonMap("other", TXN_ID))).getCode());
        assertEquals("TXN_UPDATE_NOT_FOUND", assertThrows(CustomException.class, flow::openSuccessPage).getCode());
    }

    private static Gateway nttdata() {
        MockEnvironment settings = new MockEnvironment().withProperty("nttdata.active", "true");
        for (String name : new String[] {"merchant.id", "merchant.checkout.host", "gateway.url.atom", "gateway.url.status",
                "redirect.url", "original.return.url.key"})
            settings.setProperty("nttdata." + name, "x");
        return new NttdataGateway(new RestTemplate(), new ObjectMapper(), settings);
    }

    private String refusal(Transaction txn) {
        CustomException refused = assertThrows(CustomException.class, () -> flow.start(txn));
        assertTrue(flow.saved("save").isEmpty());
        return refused.getErrors().keySet().iterator().next();
    }
}
